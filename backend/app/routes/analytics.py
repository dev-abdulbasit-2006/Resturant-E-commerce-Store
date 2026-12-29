"""Sales figures. Dates are Pakistan dates. Money counts only when really received."""
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from fastapi import APIRouter, HTTPException
from sqlalchemy import text

from app.auth import Db, require

router = APIRouter(prefix="/admin/analytics", tags=["analytics"], dependencies=[require("admin")])

DAY = "(o.created_at at time zone 'Asia/Karachi')::date"
IN_RANGE = f"{DAY} between :start and :end"
# Cash counts once delivered (that is when it becomes 'paid'); online once verified.
EARNED = "o.payment_status = 'paid' and o.status <> 'cancelled'"
SALES = f"from orders o where {EARNED} and {IN_RANGE}"
ITEMS = f"from order_items i join orders o on o.id = i.order_id where {EARNED} and {IN_RANGE}"
PHONE = "regexp_replace(o.phone, '^\\+92', '0')"


def rows(db, sql, **params):
    return [dict(r) for r in db.execute(text(sql), params).mappings()]


def check(start: date, end: date):
    if not 0 <= (end - start).days <= 366:
        raise HTTPException(422, "Choose a range of up to one year.")
    return {"start": start, "end": end}


@router.get("")
def analytics(start: date, end: date, db: Db):
    p = check(start, end)
    today = datetime.now(ZoneInfo("Asia/Karachi")).date()

    def since(first: date) -> int:
        return rows(db, f"select coalesce(sum(o.total), 0) v {SALES}", start=first, end=today)[0]["v"]

    totals = rows(db, f"select coalesce(sum(o.total), 0) revenue, count(*) paid_orders, "
                      f"coalesce(round(avg(o.total)), 0) average {SALES}", **p)[0]
    counts = rows(db, f"select count(*) orders, count(*) filter (where o.status = 'cancelled') cancelled "
                      f"from orders o where {IN_RANGE} and o.status <> 'awaiting_payment'", **p)[0]
    customers = rows(db, f"""
        with first as (select {PHONE} phone, min({DAY}) first_day from orders o where {EARNED} group by 1),
             seen as (select distinct {PHONE} phone {SALES})
        select count(*) filter (where first.first_day >= :start) new,
               count(*) filter (where first.first_day < :start) repeat
        from seen join first using (phone)""", **p)[0]
    return {
        "today": since(today), "week": since(today - timedelta(days=today.weekday())),
        "month": since(today.replace(day=1)), **totals, **counts, "customers": customers,
        "daily": rows(db, f"select {DAY}::text name, sum(o.total) value {SALES} group by 1 order by 1", **p),
        "hours": rows(db, f"select extract(hour from o.created_at at time zone 'Asia/Karachi')::int name, "
                          f"sum(o.total) value {SALES} group by 1 order by 1", **p),
        "areas": rows(db, f"select o.area_name name, sum(o.total) value {SALES} group by 1 order by 2 desc", **p),
        "methods": rows(db, f"select o.payment_method name, sum(o.total) value {SALES} group by 1 order by 2 desc", **p),
        "categories": rows(db, f"select i.category_name name, sum(i.line_total) value {ITEMS} group by 1 order by 2 desc", **p),
        "best": rows(db, f"select i.product_name name, sum(i.quantity) value {ITEMS} group by 1 order by 2 desc limit 10", **p),
    }


@router.get("/export")
def export(start: date, end: date, db: Db):
    return rows(db, f"select o.order_number, {DAY}::text as date, o.status, o.payment_method, o.payment_status, "
                    f"o.area_name, o.subtotal, o.delivery_fee, o.total from orders o where {IN_RANGE} "
                    f"order by o.order_number limit 20000", **check(start, end))
