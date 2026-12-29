"""Order rules. Every price comes from the database, never from the browser."""
from datetime import datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import models as m
from app import schemas as s
from app.config import settings
from app.payments import available_methods, new_payment

COD_MAX_TOTAL = 15_000
MAX_OPEN_COD_ORDERS = 3
NEXT = {
    "awaiting_payment": {"placed", "cancelled"},
    "placed": {"accepted", "cancelled"},
    "accepted": {"preparing", "cancelled"},
    "preparing": {"out_for_delivery", "cancelled"},
    "out_for_delivery": {"delivered", "cancelled"},
}


def within_hours(now: time, opens: time, closes: time) -> bool:
    if opens == closes:
        return True  # 24 hours
    if opens < closes:
        return opens <= now < closes
    return now >= opens or now < closes  # crosses midnight


def fail(message: str, code: int = 422):
    raise HTTPException(code, message)


def price_line(db: Session, line: s.LineIn):
    product = db.get(m.Product, line.product_id)
    category = db.get(m.Category, product.category_id) if product else None
    if not product or not product.is_active or not category.is_active or not product.is_available:
        fail("An item in your cart is no longer available. Remove it and try again.")
    sizes = {x.id: x for x in db.scalars(select(m.ProductSize).where(m.ProductSize.product_id == product.id))}
    size = sizes.get(line.size_id)
    if (sizes and not size) or (not sizes and line.size_id is not None):
        fail(f"Choose the size again for {product.name}.")
    wanted = set(line.add_on_ids)
    add_ons = db.scalars(select(m.AddOn).join(m.ProductAddOn).where(
        m.ProductAddOn.product_id == product.id, m.AddOn.id.in_(wanted), m.AddOn.is_available)).all()
    if len(add_ons) != len(wanted):
        fail(f"An extra for {product.name} is not available.")
    unit = product.base_price + (size.extra_price if size else 0) + sum(a.price for a in add_ons)
    item = m.OrderItem(product_id=product.id, product_name=product.name, category_name=category.name,
                       size_name=size.name if size else None, unit_price=unit, quantity=line.quantity,
                       line_total=unit * line.quantity)
    return item, add_ons


def existing(db: Session, user: m.Profile, key):
    return db.scalar(select(m.Order).where(m.Order.customer_id == user.id, m.Order.idempotency_key == key))


def place_order(db: Session, user: m.Profile, body: s.OrderIn) -> m.Order:
    expire_unpaid(db)
    # Lock the customer so simultaneous requests are handled one at a time.
    db.execute(select(m.Profile.id).where(m.Profile.id == user.id).with_for_update())
    if found := existing(db, user, body.idempotency_key):
        return found
    store = db.get(m.StoreSettings, 1)
    now = datetime.now(ZoneInfo("Asia/Karachi")).time()
    if not store or not store.is_open or not within_hours(now, store.opens_at, store.closes_at):
        fail("The restaurant is closed right now.", 409)
    if body.payment_method not in available_methods():
        fail("That payment method is not available yet.")
    area = db.get(m.DeliveryArea, body.delivery_area_id)
    if not area or not area.is_active:
        fail("We do not deliver to that area.")
    priced = [price_line(db, line) for line in body.lines]
    subtotal = sum(item.line_total for item, _ in priced)
    total = subtotal + area.fee
    if subtotal < area.min_order:
        fail(f"The minimum order for {area.name} is Rs {area.min_order}.")
    if body.payment_method == "cod" and total > COD_MAX_TOTAL:
        fail(f"Cash on Delivery is limited to Rs {COD_MAX_TOTAL}. Please call us for larger orders.")
    if total != body.expected_total:
        fail("Prices have changed. Remove your items, add them again and check the total.", 409)
    open_orders = db.scalar(select(func.count()).select_from(m.Order).where(
        m.Order.customer_id == user.id, m.Order.status.not_in(["delivered", "cancelled"])))
    if open_orders >= MAX_OPEN_COD_ORDERS:
        fail("You already have orders on the way. Please wait for them to arrive.", 429)

    order = m.Order(customer_id=user.id, status="placed" if body.payment_method == "cod" else "awaiting_payment",
                    payment_method=body.payment_method,
                    payment_status="unpaid" if body.payment_method == "cod" else "pending",
                    customer_name=body.name, phone=body.phone, address_text=body.address,
                    delivery_area_id=area.id, area_name=area.name, notes=body.notes, subtotal=subtotal,
                    delivery_fee=area.fee, total=total, idempotency_key=body.idempotency_key)
    try:
        db.add(order)
        db.flush()
        for item, add_ons in priced:
            item.order_id = order.id
            db.add(item)
            db.flush()
            db.add_all([m.OrderItemAddOn(order_item_id=item.id, name=a.name, price=a.price) for a in add_ons])
        db.add(m.OrderStatusHistory(order_id=order.id, status=order.status, changed_by=user.id))
        if order.payment_method != "cod":
            db.add(new_payment(order))
        user.full_name, user.phone = body.name, body.phone
        db.commit()
    except IntegrityError:
        db.rollback()
        if found := existing(db, user, body.idempotency_key):
            return found
        raise
    return order


def change_status(db: Session, order: m.Order, status: str, by=None) -> None:
    if status not in NEXT.get(order.status, set()):
        fail(f"An order that is {order.status} cannot become {status}.", 409)
    order.status = status
    if status == "delivered" and order.payment_method == "cod":
        order.payment_status = "paid"
    db.add(m.OrderStatusHistory(order_id=order.id, status=status, changed_by=by))
    db.commit()


def expire_unpaid(db: Session) -> None:
    """Cancels unpaid orders: online after 30 minutes, bank after 2 hours without a reference."""
    now = datetime.now(timezone.utc)
    waiting = db.scalars(select(m.Order).where(
        m.Order.status == "awaiting_payment", m.Order.created_at < now - timedelta(minutes=30))
        .with_for_update(skip_locked=True)).all()
    for order in waiting:
        if order.payment_method == "bank":
            if order.created_at > now - timedelta(hours=2) or bank_reference(db, order.id):
                continue
        order.status = "cancelled"
        db.add(m.OrderStatusHistory(order_id=order.id, status="cancelled"))
    db.commit()


def bank_reference(db: Session, order_id) -> str | None:
    payload = db.scalar(select(m.PaymentEvent.payload).join(m.Payment).where(
        m.Payment.order_id == order_id, m.PaymentEvent.event_type == "bank_reference")
        .order_by(m.PaymentEvent.id.desc()).limit(1))
    return payload["reference"] if payload else None
