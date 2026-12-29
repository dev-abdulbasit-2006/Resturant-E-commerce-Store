import uuid

from sqlalchemy import select

from app import models as m
from app.config import settings
from app.db import get_db
from app.main import app
from app.payments.providers import PROVIDERS
from tests.test_api import env, pytestmark, token  # noqa: F401
from tests.test_orders import setup


def order_with(client, users, body, method):
    response = client.post("/api/v1/orders", headers=token(users["customer"]),
                           json={**body, "idempotency_key": str(uuid.uuid4()), "payment_method": method})
    assert response.status_code == 201, response.text
    return response.json()


def test_bank_transfer_and_refund(env, monkeypatch):
    client, users = env
    body = setup(client, users)
    monkeypatch.setattr(settings, "bank_iban", "PK00TEST")
    order = order_with(client, users, body, "bank")
    assert order["status"] == "awaiting_payment"
    head, admin = token(users["customer"]), token(users["admin"])
    sent = client.post(f"/api/v1/orders/{order['id']}/bank-reference", headers=head, json={"reference": "TX12345"})
    assert sent.json()["payment_reference"] == "TX12345"
    url = f"/api/v1/admin/orders/{order['id']}"
    for who in ("customer", "staff"):
        assert client.patch(url + "/bank", headers=token(users[who]), json={"received": True}).status_code == 403
    paid = client.patch(url + "/bank", headers=admin, json={"received": True}).json()
    assert (paid["status"], paid["payment_status"]) == ("placed", "paid")
    client.patch(url + "/status", headers=admin, json={"status": "cancelled"})
    assert client.patch(url + "/refunded", headers=admin).status_code == 204


def test_gateway_callbacks(env, monkeypatch):
    client, users = env
    body = setup(client, users)
    monkeypatch.setattr(settings, "payment_mock", True)
    order = order_with(client, users, body, "jazzcash")
    db = app.dependency_overrides[get_db]()
    ref = db.scalar(select(m.Payment.provider_ref).where(m.Payment.order_id == uuid.UUID(order["id"])))
    mock = PROVIDERS["mock"]

    def send(amount=1300, success=True, event="e1", signature=None):
        data = {"ref": ref, "amount": amount, "success": success, "event_id": event}
        data["signature"] = signature or mock.sign(data)
        return client.post("/api/v1/payments/callback/mock", json=data)

    def state():
        found = client.get(f"/api/v1/orders/{order['id']}", headers=token(users["customer"])).json()
        return found["status"], found["payment_status"]

    assert send(signature="forged").status_code == 400
    assert send(amount=1, event="low").json()["result"] == "amount_mismatch"
    assert state() == ("awaiting_payment", "pending")
    send(success=False, event="fail")
    assert state() == ("awaiting_payment", "failed")
    assert send().json()["result"] == "ok"
    assert send().json()["result"] == "duplicate"
    assert state() == ("placed", "paid")
    send(success=False, event="late-fail")
    assert state() == ("placed", "paid")
