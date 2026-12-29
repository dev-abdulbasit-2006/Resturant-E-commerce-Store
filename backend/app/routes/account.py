from fastapi import APIRouter, HTTPException
from sqlalchemy import func, select

from app import models as m
from app import schemas as s
from app.auth import Db, User
from app.services import save

router = APIRouter(tags=["account"])
MAX_ADDRESSES = 10


@router.get("/me", response_model=s.ProfileOut)
def me(user: User):
    return user


@router.patch("/me", response_model=s.ProfileOut)
def update_me(body: s.ProfileIn, user: User, db: Db):
    user.full_name, user.phone = body.full_name, body.phone
    save(db)
    return user


def own_address(db: Db, user: User, address_id: int) -> m.Address:
    found = db.get(m.Address, address_id)
    if not found or found.user_id != user.id:
        raise HTTPException(404, "Address not found.")  # same answer, so ids can't be probed
    return found


def check_area(db: Db, area_id: int) -> None:
    area = db.get(m.DeliveryArea, area_id)
    if not area or not area.is_active:
        raise HTTPException(422, "We do not deliver to that area.")


@router.get("/addresses", response_model=list[s.AddressOut])
def list_addresses(user: User, db: Db):
    return db.scalars(select(m.Address).where(m.Address.user_id == user.id).order_by(m.Address.id)).all()


@router.post("/addresses", response_model=s.AddressOut, status_code=201)
def add_address(body: s.AddressIn, user: User, db: Db):
    count = db.scalar(select(func.count()).select_from(m.Address).where(m.Address.user_id == user.id))
    if count >= MAX_ADDRESSES:
        raise HTTPException(422, f"You can save up to {MAX_ADDRESSES} addresses.")
    check_area(db, body.delivery_area_id)
    address = m.Address(user_id=user.id, **body.model_dump())
    db.add(address)
    save(db)
    return address


@router.put("/addresses/{address_id}", response_model=s.AddressOut)
def edit_address(address_id: int, body: s.AddressIn, user: User, db: Db):
    address = own_address(db, user, address_id)
    check_area(db, body.delivery_area_id)
    for key, value in body.model_dump().items():
        setattr(address, key, value)
    save(db)
    return address


@router.delete("/addresses/{address_id}", status_code=204)
def delete_address(address_id: int, user: User, db: Db):
    db.delete(own_address(db, user, address_id))
    save(db)
