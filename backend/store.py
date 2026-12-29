"""Usage: python store.py open   (takes orders 24 hours)   |   python store.py close"""
import sys
from datetime import time

from app import models as m
from app.db import SessionLocal

if sys.argv[1:] not in (["open"], ["close"]):
    raise SystemExit(__doc__)
with SessionLocal.begin() as db:
    store = db.get(m.StoreSettings, 1) or m.StoreSettings(id=1, opens_at=time(0), closes_at=time(0))
    store.is_open = sys.argv[1] == "open"
    if store.is_open:
        store.opens_at = store.closes_at = time(0)
    db.add(store)
print("Store is now", sys.argv[1])
