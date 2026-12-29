import json
import uuid
from urllib.parse import parse_qsl
from uuid import UUID

from fastapi import APIRouter, HTTPException, Request
from sqlalchemy import select

from app import models as m
from app import schemas as s
from app.auth import Db, User, require
from app.config import settings
from app.payments import available_methods
from app.payments.providers import PROVIDERS, BadSignature, Result
from app.payments.results import apply_result, settle
from app.routes.orders import order_out
from app.services import get_or_404

router = APIRouter(tags=["payments"])


@router.get("/payment-methods")
def methods():
    bank = {"name": settings.bank_name, "title": settings.bank_account_title, "iban": settings.bank_iban}
    return {"methods": available_methods(), "bank": bank if settings.bank_iban else None,
            "test_mode": settings.payment_mock}


def waiting_payment(db: Db, user: m.Profile, order_id: UUID):
    order = db.get(m.Order, order_id, with_for_update=True)
    if not order or order.customer_id != user.id:
        raise HTTPException(404, "Order not found.")
    if order.status != "awaiting_payment":
        raise HTTPException(409, "This order is not waiting for payment.")
    return order, db.scalar(select(m.Payment).where(m.Payment.order_id == order.id))


@router.post("/orders/{order_id}/bank-reference", response_model=s.OrderOut)
def bank_ref(order_id: UUID, body: s.BankRefIn, user: User, db: Db):
    order, payment = waiting_payment(db, user, order_id)
    if order.payment_method != "bank":
        raise HTTPException(409, "This is not a bank transfer order.")
    key = f"bank:{order.id}:{body.reference}"[:160]
    if not db.scalar(select(m.PaymentEvent.id).where(m.PaymentEvent.dedupe_key == key)):
        db.add(m.PaymentEvent(payment_id=payment.id, event_type="bank_reference",
                              dedupe_key=key, payload={"reference": body.reference}))
    order.updated_at = m.func.now()  # tells the live board something changed
    db.commit()
    return order_out(db, [order])[0]


@router.patch("/admin/orders/{order_id}/bank", response_model=s.OrderOut, dependencies=[require("admin")])
def bank_decision(order_id: UUID, body: s.BankDecision, db: Db):
    order = db.get(m.Order, order_id, with_for_update=True)
    if not order or order.payment_method != "bank" or order.status != "awaiting_payment":
        raise HTTPException(409, "No bank payment is waiting on this order.")
    payment = db.scalar(select(m.Payment).where(m.Payment.order_id == order.id))
    settle(db, order, payment, body.received)
    db.commit()
    return order_out(db, [order])[0]


@router.patch("/admin/orders/{order_id}/refunded", status_code=204, dependencies=[require("admin")])
def refunded(order_id: UUID, db: Db):
    order = get_or_404(db, m.Order, order_id)
    if order.status != "cancelled" or order.payment_status != "paid":
        raise HTTPException(409, "Only a cancelled, paid order can be refunded.")
    order.payment_status = "refunded"
    for payment in db.scalars(select(m.Payment).where(m.Payment.order_id == order.id)):
        payment.status = "refunded"
    db.commit()


@router.post("/orders/{order_id}/pay")
def pay(order_id: UUID, user: User, db: Db):
    _, payment = waiting_payment(db, user, order_id)
    provider = PROVIDERS.get(payment.provider)
    if not provider or not provider.ready:
        raise HTTPException(409, "This payment method is not available.")
    return provider.start(payment.provider_ref, payment.amount)


@router.post("/orders/{order_id}/mock-pay", response_model=s.OrderOut)
def mock_pay(order_id: UUID, body: s.MockIn, user: User, db: Db):
    if not settings.payment_mock:
        raise HTTPException(404, "Not found.")
    order, payment = waiting_payment(db, user, order_id)
    if payment.provider != "mock":
        raise HTTPException(409, "This is not a test payment.")
    result = Result(payment.provider_ref, payment.amount, body.success, uuid.uuid4().hex)
    apply_result(db, "mock", result)
    return order_out(db, [order])[0]


@router.post("/payments/callback/{name}")
async def callback(name: str, request: Request, db: Db):
    """Gateways call this. No login: the signature is the proof."""
    provider = PROVIDERS.get(name)
    if not provider or not provider.ready or (name == "mock" and not settings.payment_mock):
        raise HTTPException(404, "Not found.")
    raw = await request.body()
    if len(raw) > 20_000:
        raise HTTPException(413, "Too large.")
    try:
        if "json" in request.headers.get("content-type", ""):
            data = json.loads(raw)
        else:
            data = dict(parse_qsl(raw.decode()))
        result = provider.verify(data)
    except (BadSignature, ValueError):
        raise HTTPException(400, "Invalid payment message.")
    return {"result": apply_result(db, name, result)}
