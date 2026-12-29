from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import models as m
from app.payments.providers import Result


def settle(db: Session, order: m.Order, payment: m.Payment, success: bool) -> None:
    payment.status = order.payment_status = "paid" if success else "failed"
    # A late payment on a cancelled order stays cancelled and shows as "refund needed".
    if success and order.status == "awaiting_payment":
        order.status = "placed"
        db.add(m.OrderStatusHistory(order_id=order.id, status="placed"))


def apply_result(db: Session, provider: str, result: Result) -> str:
    payment = db.scalar(select(m.Payment).where(
        m.Payment.provider == provider, m.Payment.provider_ref == result.ref).with_for_update())
    if not payment:
        raise HTTPException(404, "Unknown payment.")
    key = f"{provider}:{result.event_id}"[:160]
    if db.scalar(select(m.PaymentEvent.id).where(m.PaymentEvent.dedupe_key == key)):
        return "duplicate"
    db.add(m.PaymentEvent(payment_id=payment.id, event_type="callback", dedupe_key=key,
                          payload={"amount": result.amount, "success": result.success}))
    outcome = "ok"
    if result.amount != payment.amount:
        outcome = "amount_mismatch"
    elif payment.status not in ("paid", "refunded"):
        order = db.get(m.Order, payment.order_id, with_for_update=True)
        settle(db, order, payment, result.success)
    db.commit()
    return outcome
