from tests.test_api import env, pytestmark, token  # noqa: F401
from tests.test_orders import setup


def test_board_and_roles(env):
    client, users = env
    body = setup(client, users)
    client.post("/api/v1/orders", headers=token(users["customer"]), json=body)
    board = client.get("/api/v1/admin/orders", headers=token(users["staff"])).json()
    assert any(o["items"][0]["size_name"] == "Large" for o in board)
    assert client.get("/api/v1/admin/orders", headers=token(users["customer"])).status_code == 403
    assert client.get("/api/v1/admin/people", headers=token(users["staff"])).status_code == 403

    admin = token(users["admin"])
    people = client.get("/api/v1/admin/people?q=ali", headers=admin).json()
    assert any(p["id"] == str(users["customer"]) and p["orders"] == 1 for p in people)
    url = f"/api/v1/admin/people/{users['other']}/role"
    assert client.patch(url, headers=token(users["staff"]), json={"role": "admin"}).status_code == 403
    assert client.patch(url, headers=admin, json={"role": "staff"}).status_code == 204
    own = f"/api/v1/admin/people/{users['admin']}/role"
    assert client.patch(own, headers=admin, json={"role": "customer"}).status_code == 409
