import uuid
from datetime import time

from app.ordering import within_hours
from tests.test_api import env, make_product, pytestmark, token  # noqa: F401


def test_hours_cross_midnight():
    assert within_hours(time(1), time(17), time(2))
    assert not within_hours(time(3), time(17), time(2))
    assert within_hours(time(12), time(0), time(0))


def setup(client, users, is_open=True):
    head = token(users["admin"])
    client.put("/api/v1/admin/store", headers=head, json={"is_open": is_open, "opens_at": "00:00", "closes_at": "00:00"})
    product, _ = make_product(client, users)
    area = client.post("/api/v1/admin/delivery-areas", headers=head,
                       json={"name": f"a-{uuid.uuid4().hex[:8]}", "fee": 100, "min_order": 500}).json()
    return {"idempotency_key": str(uuid.uuid4()), "name": "Ali", "phone": "03001234567",
            "address": "House 1, Street 2", "delivery_area_id": area["id"], "payment_method": "cod",
            "expected_total": 1300,
            "lines": [{"product_id": product["id"], "size_id": product["sizes"][0]["id"], "quantity": 2}]}


def test_full_cod_order(env):
    client, users = env
    body, head = setup(client, users), token(users["customer"])
    first = client.post("/api/v1/orders", headers=head, json=body)
    assert first.status_code == 201, first.text
    order = first.json()
    assert order["total"] == 1300 and order["status"] == "placed"
    assert client.post("/api/v1/orders", headers=head, json=body).json()["id"] == order["id"]  # double tap
    assert len(client.get("/api/v1/orders", headers=head).json()) == 1
    assert client.get(f"/api/v1/orders/{order['id']}", headers=token(users["other"])).status_code == 404

    url, staff = f"/api/v1/admin/orders/{order['id']}/status", token(users["staff"])
    assert client.patch(url, headers=head, json={"status": "accepted"}).status_code == 403
    assert client.patch(url, headers=staff, json={"status": "delivered"}).status_code == 409
    for status in ("accepted", "preparing", "out_for_delivery", "delivered"):
        response = client.patch(url, headers=staff, json={"status": status})
        assert response.status_code == 200, response.text
    assert response.json()["payment_status"] == "paid"


def test_refusals(env):
    client, users = env
    body, head = setup(client, users), token(users["customer"])

    def post(**changes):
        return client.post("/api/v1/orders", headers=head,
                           json={**body, "idempotency_key": str(uuid.uuid4()), **changes})

    assert post(expected_total=1).status_code == 409
    assert post(lines=[{**body["lines"][0], "quantity": 0}]).status_code == 422
    assert post(lines=[{**body["lines"][0], "size_id": None}]).status_code == 422
    assert post(payment_method="card").status_code == 422
    assert [post().status_code for _ in range(4)] == [201, 201, 201, 429]


def test_closed_store(env):
    client, users = env
    body = setup(client, users, is_open=False)
    assert client.post("/api/v1/orders", headers=token(users["customer"]), json=body).status_code == 409
