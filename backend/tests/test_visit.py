from datetime import date, timedelta

from tests.test_api import env, make_product, pytestmark, token  # noqa: F401


def test_location_reservations_and_ingredients(env):
    client, users = env
    admin, staff = token(users["admin"]), token(users["staff"])
    site = {"address": "Main Road", "map_url": "https://maps.example.com"}
    assert client.put("/api/v1/admin/site", headers=staff, json=site).status_code == 403
    assert client.put("/api/v1/admin/site", headers=admin, json=site).status_code == 200
    assert client.get("/api/v1/site").json()["address"] == "Main Road"
    assert client.put("/api/v1/admin/site", headers=admin, json={"map_url": "javascript:x"}).status_code == 422

    body = {"name": "Ali", "phone": "03119876543", "guests": 4, "at": "20:00",
            "day": (date.today() + timedelta(days=2)).isoformat()}
    assert [client.post("/api/v1/reservations", json=body).status_code for _ in range(4)] == [201, 201, 201, 429]
    assert client.post("/api/v1/reservations", json={**body, "day": "2000-01-01"}).status_code == 422
    assert client.get("/api/v1/admin/reservations", headers=token(users["customer"])).status_code == 403
    mine = next(r for r in client.get("/api/v1/admin/reservations", headers=staff).json() if r["phone"] == body["phone"])
    url = f"/api/v1/admin/reservations/{mine['id']}"
    assert client.patch(url, headers=staff, json={"status": "confirmed"}).json()["status"] == "confirmed"

    product, body = make_product(client, users)
    edited = client.put(f"/api/v1/admin/products/{product['id']}", headers=admin,
                        json={**body, "ingredients": "Beef, Cheese", "base_price": 999}).json()
    assert (edited["ingredients"], edited["base_price"]) == ("Beef, Cheese", 999)
