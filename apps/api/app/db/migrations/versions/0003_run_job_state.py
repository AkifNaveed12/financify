"""Job state on analysis_runs for background processing (Postgres-backed queue).

Revision ID: 0003
Revises: 0002
"""
from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
    alter table app.analysis_runs
        add column stage text,
        add column progress_done integer not null default 0,
        add column progress_total integer not null default 0,
        add column heartbeat_at timestamptz,
        add column attempts integer not null default 0,
        add column rejected_files jsonb not null default '[]'::jsonb;
    create index idx_analysis_runs_queue on app.analysis_runs(status, created_at)
        where status in ('queued', 'running');
    """)


def downgrade() -> None:
    op.execute("""
    drop index if exists app.idx_analysis_runs_queue;
    alter table app.analysis_runs
        drop column stage, drop column progress_done, drop column progress_total,
        drop column heartbeat_at, drop column attempts, drop column rejected_files;
    """)
