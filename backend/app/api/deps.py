from typing import Annotated

from fastapi import Depends
from psycopg import Connection
from psycopg.rows import DictRow

from app.config import get_settings
from app.db import get_conn

Conn = Annotated[Connection[DictRow], Depends(get_conn)]


def current_user_id() -> int:
    """Stand-in for auth: the app is single-user (see ASSUMPTIONS.md)."""
    return get_settings().demo_user_id


UserId = Annotated[int, Depends(current_user_id)]
