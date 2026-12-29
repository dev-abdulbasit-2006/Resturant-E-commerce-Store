from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.ratelimit import rate_limiter


def test_limit():
    app = FastAPI()
    app.middleware("http")(rate_limiter(2))
    client = TestClient(app)
    assert [client.get("/x").status_code for _ in range(3)] == [404, 404, 429]
