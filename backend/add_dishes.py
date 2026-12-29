"""Adds sample dishes used on the home page. Safe to run again. Change prices in the admin site."""
from sqlalchemy import select

from app import models as m
from app.db import SessionLocal

DISHES = [("Burgers", "Classic Beef Burger", "classic-beef-burger", 650),
          ("Pizza", "Chicken Tikka Pizza", "chicken-tikka-pizza", 1200),
          ("Sandwiches", "Club Sandwich", "club-sandwich", 550),
          ("Rolls", "Chicken Roll", "chicken-roll", 350),
          ("Chinese", "Chicken Chow Mein", "chicken-chow-mein", 700),
          ("Drinks", "Cold Coffee", "cold-coffee", 450),
          ]
with SessionLocal.begin() as db:
    for category_name, name, slug, price in DISHES:
        if db.scalar(select(m.Product.id).where(m.Product.slug == slug)):
            continue
        category = db.scalar(select(m.Category).where(m.Category.name == category_name))
        if not category:
            category = m.Category(name=category_name)
            db.add(category)
            db.flush()
        db.add(m.Product(category_id=category.id, name=name, slug=slug, base_price=price))
        print("Added", name)
