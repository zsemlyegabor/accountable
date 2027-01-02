import os
from datetime import date
from pathlib import Path

from sqlalchemy import create_engine, event, inspect, select
from sqlalchemy.engine import URL

from .schema import metadata, version
from .seed import reset_connection

SCHEMA_VERSION = 1


class UnsupportedDatabase(RuntimeError):
    pass


def engine_for(path: Path):
    engine = create_engine(URL.create("sqlite", database=str(path)))

    @event.listens_for(engine, "connect")
    def foreign_keys(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    return engine


def check_version(engine):
    if "schema_version" not in inspect(engine).get_table_names():
        raise UnsupportedDatabase(
            "Database has no supported schema version; no data was changed"
        )
    try:
        with engine.connect() as connection:
            versions = connection.execute(select(version.c.version)).scalars().all()
    except Exception as exc:
        raise UnsupportedDatabase("Cannot read database schema version") from exc
    inspector = inspect(engine)
    if versions != [SCHEMA_VERSION] or set(inspector.get_table_names()) != set(
        metadata.tables
    ):
        raise UnsupportedDatabase("Unsupported database schema; no data was changed")
    for table in metadata.sorted_tables:
        if {column["name"] for column in inspector.get_columns(table.name)} != set(
            table.columns.keys()
        ):
            raise UnsupportedDatabase(
                "Unsupported database schema; no data was changed"
            )


def initialize(path: Path, today: date | None = None):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    try:
        descriptor = os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    except FileExistsError:
        engine = engine_for(path)
        try:
            check_version(engine)
        except Exception:
            engine.dispose()
            raise
        return engine
    os.close(descriptor)
    engine = engine_for(path)
    try:
        with engine.begin() as connection:
            metadata.create_all(connection)
            connection.execute(version.insert().values(version=SCHEMA_VERSION))
            reset_connection(connection, today or date.today())
    except BaseException:
        engine.dispose()
        path.unlink(missing_ok=True)
        raise
    return engine


def reset(path: Path, today: date | None = None):
    path = Path(path)
    if not path.exists():
        engine = initialize(path, today)
        engine.dispose()
        return
    engine = engine_for(path)
    try:
        check_version(engine)
        with engine.begin() as connection:
            reset_connection(connection, today or date.today())
    finally:
        engine.dispose()
