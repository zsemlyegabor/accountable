import os
from pathlib import Path


def database_path() -> Path:
    value = os.environ.get("ACCOUNTABLE_DB")
    if os.environ.get("ACCOUNTABLE_TESTING") == "1" and not value:
        raise RuntimeError("ACCOUNTABLE_DB must be set explicitly in test mode")
    return (
        Path(value).expanduser().resolve()
        if value
        else Path.home() / ".accountable" / "accountable.sqlite3"
    )
