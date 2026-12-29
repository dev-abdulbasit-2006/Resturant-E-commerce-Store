"""Deletes ALL orders and payments (to clear test data before launch). Cannot be undone."""
from sqlalchemy import text

from app.db import engine

if input("Type DELETE ALL ORDERS to continue: ") != "DELETE ALL ORDERS":
    raise SystemExit("Nothing changed.")
with engine.begin() as c:
    for table in ("payment_events", "payments", "order_items", "order_status_history", "orders"):
        c.execute(text(f"delete from {table}"))
print("All orders deleted.")
