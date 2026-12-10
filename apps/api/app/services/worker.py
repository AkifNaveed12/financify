"""In-process background worker over a Postgres-backed queue (analysis_runs rows).

Durable by construction: job state lives in the database and files in private storage, so
a restart loses nothing. A run whose heartbeat goes stale (process died mid-run) is claimed
again, up to MAX_ATTEMPTS; after that it is marked failed with a report saying so.
"""
import logging
import threading
import uuid

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.db.session import get_engine
from app.services.pipeline import fail_run, process_run

log = logging.getLogger("app.worker")
MAX_ATTEMPTS = 3
STALE = "5 minutes"
POLL_SECONDS = 5

_wake = threading.Event()
_started = False

CLAIM = f"""
update app.analysis_runs set status = 'running', stage = 'extracting',
       attempts = attempts + 1, heartbeat_at = now(), started_at = coalesce(started_at, now())
where id = (
    select id from app.analysis_runs
    where (status = 'queued'
           or (status = 'running' and heartbeat_at < now() - interval '{STALE}'
               and attempts < {MAX_ATTEMPTS}))
      {{scope}}
    order by created_at
    for update skip locked
    limit 1)
returning id"""

EXHAUSTED = f"""
select id from app.analysis_runs
where status = 'running' and heartbeat_at < now() - interval '{STALE}'
  and attempts >= {MAX_ATTEMPTS} {{scope}}"""


def notify() -> None:
    """Wake the worker now instead of at the next poll."""
    _wake.set()


def _scoped(sql: str, firms: list | None) -> tuple:
    return (text(sql.format(scope="and firm_id = any(:firms)" if firms else "")),
            {"firms": firms} if firms else {})


def _claim(firms: list | None) -> uuid.UUID | None:
    with get_engine().begin() as c:
        return c.execute(*_scoped(CLAIM, firms)).scalar()


def run_one(firms: list | None = None) -> bool:
    """Process at most one queued run (optionally only for these firms). False when empty."""
    with Session(get_engine()) as db:
        for (rid,) in db.execute(*_scoped(EXHAUSTED, firms)).all():
            fail_run(db, rid, "Processing stopped repeatedly and was abandoned. "
                              "Please upload the files again.")
    rid = _claim(firms)
    if rid is None:
        return False
    process_claimed(rid)
    return True


def process_claimed(rid: uuid.UUID) -> None:
    """Run one already-claimed job; any error ends it as failed with a report."""
    with Session(get_engine()) as db:
        try:
            process_run(db, rid)
        except Exception:
            log.exception("run_failed run=%s", rid)
            fail_run(db, rid, "Processing failed because of an internal error. "
                              "Please try again; if it repeats, contact support.")


def drain(firms: list) -> int:
    """Process the queued runs of these firms synchronously (tests and one-off scripts).
    Scoped on purpose: never process other tenants' jobs from a test or a laptop."""
    n = 0
    while run_one(firms):
        n += 1
    return n


def _loop() -> None:
    while True:
        try:
            while run_one():
                pass
        except Exception:  # never let the worker thread die (e.g. database briefly down)
            log.exception("worker_loop_error")
        _wake.wait(POLL_SECONDS)
        _wake.clear()


def start() -> None:
    global _started
    if _started:
        return
    _started = True
    threading.Thread(target=_loop, name="analysis-worker", daemon=True).start()
    log.info("worker_started")
