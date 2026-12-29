from typing import Annotated

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import func, select

from app import models as m
from app import schemas as s
from app.auth import Db
from app.services import product_out

router = APIRouter(tags=["menu"])


@router.get("/categories", response_model=list[s.CategoryOut])
def categories(db: Db):
    return db.scalars(select(m.Category).where(m.Category.is_active).order_by(m.Category.sort_order, m.Category.id)).all()


@router.get("/products", response_model=s.Page[s.ProductOut])
def products(db: Db, category_id: int | None = None, q: Annotated[str, Query(max_length=60)] = "",
             page: Annotated[int, Query(ge=1, le=10_000)] = 1, page_size: Annotated[int, Query(ge=1, le=50)] = 20):
    query = select(m.Product).join(m.Category).where(m.Product.is_active, m.Category.is_active)
    if category_id is not None:
        query = query.where(m.Product.category_id == category_id)
    if q.strip():
        query = query.where(m.Product.name.icontains(q.strip(), autoescape=True))
    total = db.scalar(select(func.count()).select_from(query.subquery()))
    found = db.scalars(query.order_by(m.Product.name, m.Product.id).offset((page - 1) * page_size).limit(page_size)).all()
    return {"items": product_out(db, found), "total": total, "page": page, "page_size": page_size}


@router.get("/products/{slug}", response_model=s.ProductOut)
def product(slug: str, db: Db):
    found = db.scalar(select(m.Product).join(m.Category).where(
        m.Product.slug == slug, m.Product.is_active, m.Category.is_active))
    if not found:
        raise HTTPException(404, "Product not found.")
    return product_out(db, [found])[0]


@router.get("/delivery-areas", response_model=list[s.AreaOut])
def areas(db: Db):
    return db.scalars(select(m.DeliveryArea).where(m.DeliveryArea.is_active).order_by(m.DeliveryArea.name)).all()


@router.get("/store", response_model=s.StoreOut)
def store(db: Db):
    found = db.get(m.StoreSettings, 1)
    if not found:
        raise HTTPException(404, "Store settings are not set up.")
    return found
