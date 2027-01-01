from datetime import datetime, timezone
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, HTTPException
from sqlalchemy import select

from app import models as m
from app import schemas as s
from app.auth import Db, User, require
from app.ordering import bank_reference, change_status, expire_unpaid, place_order
from app.services import get_or_404
from app.tracking import advance, timing

router = APIRouter(tags=["orders"])


def order_out(db: Db, orders) -> list[s.OrderOut]:
    result = {o.id: s.OrderOut.model_validate(o) for o in orders}
    if not result:
        return []
    items = db.scalars(select(m.OrderItem).where(m.OrderItem.order_id.in_(result)).order_by(m.OrderItem.id)).all()
    add_ons: dict[int, list[str]] = {}
    for extra in db.scalars(select(m.OrderItemAddOn).where(m.OrderItemAddOn.order_item_id.in_([i.id for i in items]))):
        add_ons.setdefault(extra.order_item_id, []).append(extra.name)
    for item in items:
        line = s.OrderItemOut(product_name=item.product_name, size_name=item.size_name,
                              quantity=item.quantity, add_ons=add_ons.get(item.id, []))
        result[item.order_id].items.append(line)
    for source in orders:
        for key, value in timing(db, source).items():
            setattr(result[source.id], key, value)
    for order in result.values():
        if order.payment_method == "bank":
            order.payment_reference = bank_reference(db, order.id)
    return list(result.values())


@router.get("/orders", response_model=list[s.OrderOut])
def my_orders(user: User, db: Db):
    advance(db)
    return order_out(db, db.scalars(select(m.Order).where(m.Order.customer_id == user.id)
                                    .order_by(m.Order.created_at.desc()).limit(50)).all())


@router.post("/orders", response_model=s.OrderOut, status_code=201)
def create_order(body: s.OrderIn, user: User, db: Db):
    return order_out(db, [place_order(db, user, body)])[0]


@router.get("/orders/{order_id}", response_model=s.OrderOut)
def my_order(order_id: UUID, user: User, db: Db):
    advance(db)
    order = db.get(m.Order, order_id)
    if not order or order.customer_id != user.id:
        raise HTTPException(404, "Order not found.")
    return order_out(db, [order])[0]


@router.patch("/admin/orders/{order_id}/status", response_model=s.OrderOut)
def set_status(order_id: UUID, body: s.StatusIn, db: Db, user: m.Profile = require("admin", "staff")):
    order = get_or_404(db, m.Order, order_id)
    db.refresh(order, with_for_update=True)
    order.auto_minutes = None  # a manual change takes over from the timer
    change_status(db, order, body.status, user.id)
    return order_out(db, [order])[0]


@router.patch("/admin/orders/{order_id}/auto", response_model=s.OrderOut)
def start_timer(order_id: UUID, body: s.AutoIn, db: Db, user: m.Profile = require("admin", "staff")):
    order = get_or_404(db, m.Order, order_id)
    db.refresh(order, with_for_update=True)
    if order.status not in ("placed", "accepted", "preparing"):
        raise HTTPException(409, "The timer can only start before the order is sent out.")
    order.auto_minutes, order.auto_started_at = body.minutes, datetime.now(timezone.utc)
    db.commit()
    advance(db)
    return order_out(db, [order])[0]


@router.patch("/admin/orders/{order_id}/cash", response_model=s.OrderOut)
def cash_received(order_id: UUID, db: Db, user: m.Profile = require("admin", "staff")):
    order = get_or_404(db, m.Order, order_id)
    if (order.status, order.payment_method, order.payment_status) != ("delivered", "cod", "unpaid"):
        raise HTTPException(409, "There is no cash to confirm for this order.")
    order.payment_status = "paid"
    db.commit()
    return order_out(db, [order])[0]


@router.get("/admin/orders", response_model=list[s.OrderOut], dependencies=[require("admin", "staff")])
def all_orders(db: Db, scope: Literal["active", "finished"] = "active"):
    expire_unpaid(db)
    advance(db)
    finished = m.Order.status.in_(["delivered", "cancelled"])
    query = select(m.Order).where(finished if scope == "finished" else ~finished)
    query = query.order_by(m.Order.created_at.desc() if scope == "finished" else m.Order.created_at)
    return order_out(db, db.scalars(query.limit(100)).all())
