"""API tests with real signed tokens (a throwaway key). All database changes are rolled back."""
import os
import time
import uuid

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session

from app import auth
from app.config import settings, sqlalchemy_url
from app.db import get_db
from app.main import app

URL = os.environ.get("TEST_DATABASE_URL")
pytestmark = pytest.mark.skipif(not URL, reason="set TEST_DATABASE_URL")
KEY = ec.generate_private_key(ec.SECP256R1())


class Keys:
    def get_signing_key_from_jwt(self, token):
        return type("K", (), {"key": KEY.public_key()})


def token(user, key=KEY, **changes):
    claims = {"sub": str(user), "aud": "authenticated", "iss": auth.issuer(), "exp": time.time() + 600, **changes}
    return {"Authorization": "Bearer " + jwt.encode(claims, key, algorithm="ES256")}


@pytest.fixture
def env(monkeypatch):
    monkeypatch.setattr(settings, "supabase_url", "https://test.supabase.co")
    monkeypatch.setattr(auth, "jwks_client", Keys)
    monkeypatch.setattr(settings, "payment_mock", False)
    monkeypatch.setattr(settings, "bank_iban", "")
    with create_engine(sqlalchemy_url(URL)).connect() as conn:
        tx = conn.begin()
        session = Session(conn, join_transaction_mode="create_savepoint", expire_on_commit=False)
        app.dependency_overrides[get_db] = lambda: session
        users = {name: uuid.uuid4() for name in ("customer", "other", "staff", "admin")}
        for name, user in users.items():
            conn.execute(text("insert into auth.users (id, email) values (:i, :e)"),
                         {"i": user, "e": f"{user}@test.invalid"})
            if name in ("staff", "admin"):
                conn.execute(text("update profiles set role = :r where id = :i"), {"r": name, "i": user})
        yield TestClient(app), users
        app.dependency_overrides.clear()
        session.close()
        tx.rollback()


def make_product(client, users):
    head, tag = token(users["admin"]), uuid.uuid4().hex[:8]
    category = client.post("/api/v1/admin/categories", headers=head, json={"name": f"cat-{tag}"}).json()
    body = {"category_id": category["id"], "name": f"Item {tag}", "slug": f"item-{tag}", "base_price": 500,
            "sizes": [{"name": "Large", "extra_price": 100}]}
    response = client.post("/api/v1/admin/products", headers=head, json=body)
    assert response.status_code == 201, response.text
    return response.json(), body


def test_health(env):
    assert env[0].get("/health").json() == {"status": "ok"}


@pytest.mark.parametrize("who,status", [("customer", 403), ("staff", 403), ("admin", 200)])
def test_admin_roles(env, who, status):
    client, users = env
    assert client.get("/api/v1/admin/categories", headers=token(users[who])).status_code == status


def test_bad_tokens_are_refused(env):
    client, users = env
    user = users["admin"]
    other_key = ec.generate_private_key(ec.SECP256R1())
    for head in ({}, token(user, key=other_key), token(user, exp=time.time() - 90),
                 token(user, aud="anon"), token(user, iss="https://evil.example")):
        assert client.get("/api/v1/me", headers=head).status_code == 401


def test_menu_and_sold_out(env):
    client, users = env
    product, body = make_product(client, users)
    assert client.get(f"/api/v1/products/{product['slug']}").json()["sizes"][0]["extra_price"] == 100
    assert client.post("/api/v1/admin/products", headers=token(users["admin"]), json=body).status_code == 409
    url = f"/api/v1/admin/products/{product['id']}/availability"
    assert client.patch(url, headers=token(users["customer"]), json={"is_available": False}).status_code == 403
    assert client.patch(url, headers=token(users["staff"]), json={"is_available": False}).json()["is_available"] is False
    hidden = {**body, "is_active": False}
    client.put(f"/api/v1/admin/products/{product['id']}", headers=token(users["admin"]), json=hidden)
    assert client.get(f"/api/v1/products/{product['slug']}").status_code == 404


def test_addresses_are_private(env):
    client, users = env
    area = client.post("/api/v1/admin/delivery-areas", headers=token(users["admin"]),
                       json={"name": f"area-{uuid.uuid4().hex[:8]}", "fee": 100}).json()
    body = {"line": "House 1, Street 2", "delivery_area_id": area["id"]}
    mine = client.post("/api/v1/addresses", headers=token(users["customer"]), json=body).json()
    url = f"/api/v1/addresses/{mine['id']}"
    other = token(users["other"])
    assert client.get("/api/v1/addresses", headers=other).json() == []
    assert client.put(url, headers=other, json=body).status_code == 404
    assert client.delete(url, headers=other).status_code == 404
    assert client.delete(url, headers=token(users["customer"])).status_code == 204


def test_validation(env):
    client, users = env
    head = token(users["customer"])
    assert client.patch("/api/v1/me", headers=head, json={"full_name": "Ali", "phone": "12"}).status_code == 422
    sneaky = {"full_name": "Ali", "phone": "03001234567", "role": "admin"}
    assert client.patch("/api/v1/me", headers=head, json=sneaky).status_code == 422
    assert client.get("/api/v1/products?page_size=999").status_code == 422


def test_order_history_is_private(env):
    client, users = env
    assert client.get("/api/v1/orders").status_code == 401
    assert client.get("/api/v1/orders", headers=token(users["customer"])).json() == []
