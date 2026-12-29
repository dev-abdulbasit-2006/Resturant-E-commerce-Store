"""Restaurant location and table reservations."""
from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo

from fastapi import APIRouter, HTTPException
from sqlalchemy import func, select, text

from app import models as m
from app import schemas as s
from app.auth import Db, require
from app.services import get_or_404, save

router = APIRouter(tags=["visit"])


def today():
    return datetime.now(ZoneInfo("Asia/Karachi")).date()


@router.get("/site", response_model=s.SiteOut)
def site(db: Db):
    return db.get(m.StoreSettings, 1) or s.SiteOut(address="", area="", hours_text="", phone="", map_url="")


@router.put("/admin/site", response_model=s.SiteOut, dependencies=[require("admin")])
def update_site(body: s.SiteIn, db: Db):
    store = db.get(m.StoreSettings, 1) or m.StoreSettings(id=1, opens_at=time(12), closes_at=time(23))
    for key, value in body.model_dump().items():
        setattr(store, key, value)
    db.add(store)
    save(db)
    return store


@router.post("/reservations", status_code=201)
def reserve(body: s.ReservationIn, db: Db):
    if body.website:
        return {"ok": True}  # a bot: pretend it worked
    if not today() <= body.day <= today() + timedelta(days=60):
        raise HTTPException(422, "Choose a date within the next 60 days.")
    # Stops two requests for one number from both passing the limit.
    db.execute(text("select pg_advisory_xact_lock(hashtext(:p))"), {"p": body.phone[-10:]})
    waiting = db.scalar(select(func.count()).select_from(m.Reservation).where(
        m.Reservation.phone == body.phone, m.Reservation.status == "new", m.Reservation.day >= today()))
    if waiting >= 3:
        raise HTTPException(429, "You already have requests waiting. We will call you.")
    db.add(m.Reservation(**body.model_dump(exclude={"website"})))
    save(db)
    return {"ok": True}


@router.get("/admin/reservations", response_model=list[s.ReservationOut], dependencies=[require("admin", "staff")])
def reservations(db: Db):
    return db.scalars(select(m.Reservation).where(m.Reservation.day >= today())
                      .order_by(m.Reservation.day, m.Reservation.at).limit(200)).all()


@router.patch("/admin/reservations/{item_id}", response_model=s.ReservationOut,
              dependencies=[require("admin", "staff")])
def set_reservation(item_id: int, body: s.ReservationStatus, db: Db):
    item = get_or_404(db, m.Reservation, item_id)
    item.status = body.status
    save(db)
    return item
