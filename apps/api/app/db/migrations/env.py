from alembic import context
from sqlalchemy import create_engine, pool

from app.core.config import get_settings

url = get_settings().sqlalchemy_url
if context.is_offline_mode():
    context.configure(url=url or "postgresql+psycopg://offline", literal_binds=True,
                      version_table_schema="public")
    with context.begin_transaction():
        context.run_migrations()
else:
    engine = create_engine(url, poolclass=pool.NullPool)
    with engine.connect() as conn:
        context.configure(connection=conn, version_table_schema="public")
        with context.begin_transaction():
            context.run_migrations()
