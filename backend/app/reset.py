from .config import database_path
from .db import reset


def main():
    path = database_path()
    reset(path)
    print(f"Sample data restored in {path}")


if __name__ == "__main__":
    main()
