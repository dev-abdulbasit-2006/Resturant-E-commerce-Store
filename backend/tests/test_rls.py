"""Proves one customer cannot read another's data. Everything is rolled back."""
import os
import uuid

import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.exc import DBAPIError

from app.config import sqlalchemy_url

URL = os.environ.get("TEST_DATABASE_URL")
pytestmark = pytest.mark.skipif(not URL, reason="set TEST_DATABASE_URL")
A, B = uuid.uuid4(), uuid.uuid4()


@pytest.fixture
def db():
    with create_engine(sqlalchemy_url(URL)).connect() as c:
        tx = c.begin()
        area = c.execute(text("insert into delivery_areas (name, fee) values (:n, 100) returning id"),
                         {"n": f"t-{A}"}).scalar_one()
        for user in (A, B):
            c.execute(text("insert into auth.users (id, email) values (:i, :e)"),
                      {"i": user, "e": f"{user}@test.invalid"})
            order = c.execute(text(
                "insert into orders (customer_id, status, payment_method, customer_name, phone, address_text,"
                " delivery_area_id, area_name, subtotal, delivery_fee, total, idempotency_key)"
                " values (:u, 'placed', 'cod', 'T', '0300', 'x', :a, 'x', 500, 100, 600, gen_random_uuid())"
                " returning id"), {"u": user, "a": area}).scalar_one()
            c.execute(text("insert into order_items (order_id, product_name, category_name, unit_price, quantity,"
                           " line_total) values (:o, 'p', 'c', 500, 1, 500)"), {"o": order})
        yield c
        tx.rollback()


def act_as(c, user):
    c.execute(text("set local role authenticated"))
    c.execute(text("select set_config('request.jwt.claim.sub', :s, true),"
                   " set_config('request.jwt.claims', :j, true)"),
              {"s": str(user), "j": f'{{"sub":"{user}","role":"authenticated"}}'})


def rows(c, sql):
    return c.execute(text(sql)).scalars().all()


def test_customer_sees_only_own_data(db):
    act_as(db, A)
    assert rows(db, "select customer_id from orders") == [A]
    assert len(rows(db, "select id from order_items")) == 1
    assert rows(db, "select id from profiles") == [A]


@pytest.mark.parametrize("sql", [
    "update profiles set role = 'admin'",
    "update orders set total = 0",
    "delete from orders",
    "select * from payment_events",
])
def test_customer_cannot_write_or_read_secrets(db, sql):
    act_as(db, A)
    with pytest.raises(DBAPIError, match="permission denied"):
        db.execute(text(sql))


def test_visitor_cannot_read_orders(db):
    db.execute(text("set local role anon"))
    with pytest.raises(DBAPIError, match="permission denied"):
        db.execute(text("select * from orders"))


def test_staff_sees_all_orders(db):
    db.execute(text("update profiles set role = 'staff' where id = :i"), {"i": A})
    act_as(db, A)
    assert {A, B} <= set(rows(db, "select customer_id from orders"))
