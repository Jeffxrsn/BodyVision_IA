from alembic import context
from sqlalchemy import inspect, text

from app.db.session import engine
from app.db.base import Base
from app.models import entities  # register table metadata


def adopt_existing_schema(connection):
    """Recognize the pre-Alembic Render schema without recreating its tables."""
    inspector = inspect(connection)
    tables = set(inspector.get_table_names())
    baseline = {"audit_events", "profiles", "consents", "measurements"}

    if "alembic_version" in tables or not baseline.issubset(tables):
        return

    profile_columns = {column["name"] for column in inspector.get_columns("profiles")}
    if "owner_id" in profile_columns:
        profile_indexes = {index["name"] for index in inspector.get_indexes("profiles")}
        if "ix_profiles_owner_id" not in profile_indexes:
            raise RuntimeError(
                "El esquema existente contiene profiles.owner_id pero falta "
                "ix_profiles_owner_id; revisa la base antes de migrar."
            )
        revision = "0002"
    else:
        revision = "0001"

    connection.execute(text(
        "CREATE TABLE alembic_version ("
        "version_num VARCHAR(32) NOT NULL, "
        "CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num))"
    ))
    connection.execute(
        text("INSERT INTO alembic_version (version_num) VALUES (:revision)"),
        {"revision": revision},
    )
    connection.commit()


with engine.connect() as connection:
    adopt_existing_schema(connection)
    context.configure(connection=connection, target_metadata=Base.metadata)
    with context.begin_transaction():
        context.run_migrations()
