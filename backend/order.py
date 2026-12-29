"""Test tool until the admin dashboard exists.
python order.py 1001 accepted   (then preparing, out_for_delivery, delivered; or cancelled)"""
import sys

from fastapi import HTTPException
from sqlalchemy import select

from app import models as m
from app.db import SessionLocal
from app.ordering import change_status

if len(sys.argv) != 3 or not sys.argv[1].isdigit():
    raise SystemExit(__doc__)
with SessionLocal() as db:
    order = db.scalar(select(m.Order).where(m.Order.order_number == int(sys.argv[1])))
    if not order:
        raise SystemExit("No order with that number.")
    try:
        change_status(db, order, sys.argv[2])
    except HTTPException as error:
        raise SystemExit(error.detail)
print("Order", sys.argv[1], "is now", sys.argv[2])
