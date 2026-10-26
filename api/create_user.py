#!/usr/bin/env python3
"""
CLI script to create a new user in the Nutridex SQLite database.

Usage:
    # Interactive mode (prompts for username, password, and admin role):
    python create_user.py

    # Non-interactive CLI arguments:
    python create_user.py --username alice --password mysecretpassword --admin

    # Inside Docker on VPS:
    docker compose exec backend python create_user.py
"""

import argparse
import getpass
import sys
from pathlib import Path

# Ensure api directory is in python module search path
CURRENT_DIR = Path(__file__).resolve().parent
if str(CURRENT_DIR) not in sys.path:
    sys.path.insert(0, str(CURRENT_DIR))

from db.db import DB_PATH, get_db, init_and_seed_db
from services.user_service import create_user, get_user_by_username
from contextlib import contextmanager


@contextmanager
def get_connection():
    for conn in get_db():
        yield conn


def prompt_password() -> str:
    while True:
        pw1 = getpass.getpass("Enter password: ")
        if not pw1:
            print("Password cannot be empty. Please try again.", file=sys.stderr)
            continue
        pw2 = getpass.getpass("Confirm password: ")
        if pw1 != pw2:
            print("Passwords do not match. Please try again.", file=sys.stderr)
            continue
        return pw1


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Create a new Nutridex user in the SQLite database."
    )
    parser.add_argument(
        "-u", "--username", help="Username for the new account", default=None
    )
    parser.add_argument(
        "-p",
        "--password",
        help="Password for the new account (optional: prompts securely if omitted)",
        default=None,
    )
    parser.add_argument(
        "--admin",
        action="store_true",
        help="Grant administrator privileges to this user",
    )

    args = parser.parse_args()

    # Ensure database and tables exist
    init_and_seed_db()

    # Get username
    username = args.username
    if not username:
        try:
            username = input("Enter username: ").strip()
        except (KeyboardInterrupt, EOFError):
            print("\nOperation cancelled.", file=sys.stderr)
            sys.exit(1)

    username = username.strip()
    if not username:
        print("Error: Username cannot be empty.", file=sys.stderr)
        sys.exit(1)

    # Check for existing user
    with get_connection() as conn:
        existing = get_user_by_username(conn, username)
        if existing:
            print(
                f"Error: User '{username}' already exists in the database.",
                file=sys.stderr,
            )
            sys.exit(1)

    # Get password
    password = args.password
    if not password:
        try:
            password = prompt_password()
        except (KeyboardInterrupt, EOFError):
            print("\nOperation cancelled.", file=sys.stderr)
            sys.exit(1)

    if not password:
        print("Error: Password cannot be empty.", file=sys.stderr)
        sys.exit(1)

    # Determine admin status
    is_admin = 1 if args.admin else 0
    if not args.admin and not args.username:
        try:
            admin_choice = (
                input("Grant administrator privileges? [y/N]: ").strip().lower()
            )
            if admin_choice in ("y", "yes"):
                is_admin = 1
        except (KeyboardInterrupt, EOFError):
            print("\nOperation cancelled.", file=sys.stderr)
            sys.exit(1)

    # Create the user
    with get_connection() as conn:
        user = create_user(conn, username=username, password=password, is_admin=is_admin)

    role_str = "Administrator" if user["is_admin"] else "Standard User"
    print(f"\n[✓] User '{user['username']}' created successfully!")
    print(f"    - ID:       {user['id']}")
    print(f"    - Role:     {role_str}")
    print(f"    - Database: {DB_PATH}")


if __name__ == "__main__":
    main()
