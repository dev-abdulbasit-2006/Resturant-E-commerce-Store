from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import models as m
from app import schemas as s


def product_out(db: Session, products: list[m.Product]) -> list[s.ProductOut]:
    """Adds sizes and add-ons using two queries, however many products there are."""
    result = {p.id: s.ProductOut.model_validate(p) for p in products}
    if result:
        for size in db.scalars(select(m.ProductSize).where(m.ProductSize.product_id.in_(result))
                               .order_by(m.ProductSize.extra_price, m.ProductSize.id)):
            result[size.product_id].sizes.append(s.SizeOut.model_validate(size))
        links = select(m.ProductAddOn.product_id, m.AddOn).join(m.AddOn).where(
            m.ProductAddOn.product_id.in_(result)).order_by(m.AddOn.name)
        for product_id, add_on in db.execute(links):
            result[product_id].add_ons.append(s.AddOnOut.model_validate(add_on))
    return list(result.values())


def save(db: Session) -> None:
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "That name already exists, or a linked item does not exist.")


def get_or_404(db: Session, model, item_id: int):
    found = db.get(model, item_id)
    if not found:
        raise HTTPException(404, "Not found.")
    return found
