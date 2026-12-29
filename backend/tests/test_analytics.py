from datetime import datetime
from zoneinfo import ZoneInfo

from tests.test_api import env, pytestmark, token  # noqa: F401
from tests.test_orders import setup


def test_only_received_money_counts(env):
    client, users = env
    body, admin = setup(client, users), token(users["admin"])
    day = datetime.now(ZoneInfo("Asia/Karachi")).date().isoformat()
    url = f"/api/v1/admin/analytics?start={day}&end={day}"
    before = client.get(url, headers=admin).json()
    order = client.post("/api/v1/orders", headers=token(users["customer"]), json=body).json()
    assert client.get(url, headers=admin).json()["revenue"] == before["revenue"]  # not delivered yet
    for status in ("accepted", "preparing", "out_for_delivery", "delivered"):
        client.patch(f"/api/v1/admin/orders/{order['id']}/status", headers=admin, json={"status": status})
    after = client.get(url, headers=admin).json()
    assert after["revenue"] - before["revenue"] == 1300
    assert after["paid_orders"] - before["paid_orders"] == 1
    assert client.get(url, headers=token(users["staff"])).status_code == 403
    assert client.get(url.replace("analytics?", "analytics/export?"), headers=admin).status_code == 200
