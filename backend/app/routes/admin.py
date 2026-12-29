"""Admin: everything here. Staff: view products and mark them sold out."""
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError

from app import models as m
from app import schemas as s
from app.auth import Db, require
from app.services import get_or_404, product_out, save

router = APIRouter(prefix="/admin", tags=["admin"])
admin = [require("admin")]
staff = [require("admin", "staff")]


def crud(path: str, model, body_type, out_type, order_by):
    """List, create and update for the simple tables. 'Delete' is is_active=false."""
    def list_all(db: Db):
        return db.scalars(select(model).order_by(order_by)).all()

    def create(body: body_type, db: Db):
        item = model(**body.model_dump())
        db.add(item)
        save(db)
        return item

    def update(item_id: int, body: body_type, db: Db):
        item = get_or_404(db, model, item_id)
        for key, value in body.model_dump().items():
            setattr(item, key, value)
        save(db)
        return item

    router.add_api_route(path, list_all, methods=["GET"], response_model=list[out_type], dependencies=admin)
    router.add_api_route(path, create, methods=["POST"], response_model=out_type, status_code=201, dependencies=admin)
    router.add_api_route(path + "/{item_id}", update, methods=["PUT"], response_model=out_type, dependencies=admin)


crud("/categories", m.Category, s.CategoryIn, s.CategoryOut, m.Category.sort_order)
crud("/add-ons", m.AddOn, s.AddOnIn, s.AddOnOut, m.AddOn.name)
crud("/delivery-areas", m.DeliveryArea, s.AreaIn, s.AreaOut, m.DeliveryArea.name)


@router.get("/products", response_model=s.Page[s.ProductOut], dependencies=staff)
def list_products(db: Db, page: Annotated[int, Query(ge=1, le=10_000)] = 1,
                  page_size: Annotated[int, Query(ge=1, le=100)] = 50):
    total = db.scalar(select(func.count()).select_from(m.Product))
    found = db.scalars(select(m.Product).order_by(m.Product.name, m.Product.id)
                       .offset((page - 1) * page_size).limit(page_size)).all()
    return {"items": product_out(db, found), "total": total, "page": page, "page_size": page_size}


def write_product(db: Db, product: m.Product, body: s.ProductIn) -> s.ProductOut:
    if len({x.name.lower() for x in body.sizes}) != len(body.sizes):
        raise HTTPException(422, "Size names must be different.")
    for key, value in body.model_dump(exclude={"sizes", "add_on_ids"}).items():
        setattr(product, key, value)
    try:
        db.add(product)
        db.flush()
        db.execute(delete(m.ProductSize).where(m.ProductSize.product_id == product.id))
        db.execute(delete(m.ProductAddOn).where(m.ProductAddOn.product_id == product.id))
        db.add_all([m.ProductSize(product_id=product.id, **x.model_dump()) for x in body.sizes])
        db.add_all([m.ProductAddOn(product_id=product.id, add_on_id=i) for i in set(body.add_on_ids)])
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "That slug already exists, or a category or add-on does not exist.")
    save(db)
    return product_out(db, [product])[0]


@router.post("/products", response_model=s.ProductOut, status_code=201, dependencies=admin)
def create_product(body: s.ProductIn, db: Db):
    return write_product(db, m.Product(), body)


@router.put("/products/{product_id}", response_model=s.ProductOut, dependencies=admin)
def update_product(product_id: int, body: s.ProductIn, db: Db):
    return write_product(db, get_or_404(db, m.Product, product_id), body)


@router.patch("/products/{product_id}/availability", response_model=s.ProductOut, dependencies=staff)
def set_availability(product_id: int, body: s.Availability, db: Db):
    product = get_or_404(db, m.Product, product_id)
    product.is_available = body.is_available
    save(db)
    return product_out(db, [product])[0]


@router.put("/store", response_model=s.StoreOut, dependencies=admin)
def update_store(body: s.StoreIn, db: Db):
    store = db.get(m.StoreSettings, 1) or m.StoreSettings(id=1)
    for key, value in body.model_dump().items():
        setattr(store, key, value)
    db.add(store)
    save(db)
    return store
