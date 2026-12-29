import uuid

from app import models as m
from app.config import settings
from app.payments.providers import PROVIDERS, MockProvider


def provider_for(method: str):
    if settings.payment_mock:
        return PROVIDERS["mock"]
    return PROVIDERS["easypaisa" if method == "easypaisa" else "jazzcash"]


def available_methods() -> list[str]:
    online = [x for x in ("jazzcash", "easypaisa", "card") if provider_for(x).ready]
    return ["cod", *(["bank"] if settings.bank_iban else []), *online]


def new_payment(order: m.Order) -> m.Payment:
    bank = order.payment_method == "bank"
    return m.Payment(order_id=order.id, amount=order.total, status="pending",
                     provider="bank" if bank else provider_for(order.payment_method).name,
                     provider_ref=str(order.id) if bank else uuid.uuid4().hex[:20])
