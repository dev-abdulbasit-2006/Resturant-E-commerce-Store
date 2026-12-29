"""Sample data. Safe to run again: it does nothing if categories already exist."""
from datetime import time

from sqlalchemy import select

from app import models as m
from app.db import SessionLocal

with SessionLocal.begin() as s:
    if s.scalar(select(m.Category.id).limit(1)):
        raise SystemExit("Already seeded.")
    burgers, drinks = m.Category(name="Burgers", sort_order=1), m.Category(name="Drinks", sort_order=2)
    s.add_all([burgers, drinks])
    s.flush()
    burger = m.Product(category_id=burgers.id, name="Classic Beef Burger", slug="classic-beef-burger", base_price=650)
    coffee = m.Product(category_id=drinks.id, name="Cold Coffee", slug="cold-coffee", base_price=450)
    cheese = m.AddOn(name="Extra cheese", price=100)
    s.add_all([burger, coffee, cheese])
    s.flush()
    s.add_all([m.ProductSize(product_id=coffee.id, name="Regular"),
               m.ProductSize(product_id=coffee.id, name="Large", extra_price=150),
               m.ProductAddOn(product_id=burger.id, add_on_id=cheese.id),
               m.DeliveryArea(name="Sample Area", fee=150, min_order=800),
               m.StoreSettings(id=1, is_open=False, opens_at=time(12), closes_at=time(23))])
print("Seeded sample data.")
