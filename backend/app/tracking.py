"""Moves an order along by itself. It is worked out whenever somebody looks, so no background job is needed."""
from datetime import datetime, timezone

from sqlalchemy import select

from app import models as m

FLOW = ["placed", "accepted", "preparing", "out_for_delivery", "delivered"]
MANUAL_RIDE = 15 * 60  # rider animation when staff press "Send out" themselves


def plan(minutes: int) -> dict[str, int]:
    """Seconds after the start when each stage begins. 15 minutes gives a 3 minute ride."""
    total = minutes * 60
    ride = max(1, round(minutes * 0.2)) * 60
    return {"accepted": 0, "preparing": total // 10, "packing": total * 6 // 10,
            "out_for_delivery": total - ride, "delivered": total}


def due_status(minutes: int, elapsed: float) -> str:
    times = plan(minutes)
    return [x for x in FLOW[1:] if elapsed >= times[x]][-1]


def advance(db) -> None:
    now = datetime.now(timezone.utc)
    running = db.scalars(select(m.Order).where(
        m.Order.auto_minutes.is_not(None), m.Order.status.in_(FLOW[:-1])).with_for_update(skip_locked=True)).all()
    for order in running:
        target = due_status(order.auto_minutes, (now - order.auto_started_at).total_seconds())
        # Record every stage passed. Cash is NOT marked as received: staff confirm that.
        for status in FLOW[FLOW.index(order.status) + 1:FLOW.index(target) + 1]:
            order.status = status
            db.add(m.OrderStatusHistory(order_id=order.id, status=status, changed_by=None))
    db.commit()


def timing(db, order) -> dict:
    if order.status in ("delivered", "cancelled"):
        return {}
    now = datetime.now(timezone.utc)
    if order.auto_minutes:
        times = plan(order.auto_minutes)
        elapsed = max(0, (now - order.auto_started_at).total_seconds())
        left = max(0, int(times["delivered"] - elapsed))
        riding = order.status == "out_for_delivery"
        return {"seconds_left": left, "packing": order.status == "preparing" and elapsed >= times["packing"],
                "ride_seconds": times["delivered"] - times["out_for_delivery"], "ride_left": left if riding else None}
    if order.status != "out_for_delivery":
        return {}
    sent = db.scalar(select(m.OrderStatusHistory.created_at).where(
        m.OrderStatusHistory.order_id == order.id, m.OrderStatusHistory.status == "out_for_delivery")
        .order_by(m.OrderStatusHistory.id.desc()).limit(1))
    left = max(0, int(MANUAL_RIDE - (now - sent).total_seconds())) if sent else MANUAL_RIDE
    return {"seconds_left": left, "ride_seconds": MANUAL_RIDE, "ride_left": left}
