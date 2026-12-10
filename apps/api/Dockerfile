FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 PYTHONPATH=/app
WORKDIR /app
COPY pyproject.toml ./
RUN mkdir app && touch app/__init__.py && pip install . \
    && pip uninstall -y hisaab-guard-api && rm -rf app build *.egg-info
COPY app ./app
COPY scripts ./scripts
COPY alembic.ini ./
# Deterministic (seed 42) synthetic training at build time, never during a request.
RUN python scripts/train_anomaly_model.py
RUN useradd --create-home appuser
USER appuser
EXPOSE 8000
# Migrations are idempotent (alembic tracks the applied revision).
CMD ["sh", "-c", "alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers --forwarded-allow-ips='*'"]
