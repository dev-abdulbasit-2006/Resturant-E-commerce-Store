from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import text

from app import models as m
from app import schemas as s
from app.auth import Db, require
from app.services import get_or_404, save

router = APIRouter(prefix="/admin", tags=["people"])

PEOPLE = text("""
select p.id, u.email, p.full_name, p.phone, p.role, count(o.id) as orders,
       coalesce(sum(o.total) filter (where o.status = 'delivered'), 0) as spent
from profiles p join auth.users u on u.id = p.id left join orders o on o.customer_id = p.id
where (:q = '' or strpos(lower(concat_ws(' ', u.email, p.full_name, p.phone)), lower(:q)) > 0)
group by p.id, u.email
having p.role <> 'customer' or count(o.id) > 0 or :q <> ''
order by p.role = 'customer', max(o.created_at) desc nulls last
limit 100
""")


@router.get("/people", response_model=list[s.PersonOut], dependencies=[require("admin")])
def people(db: Db, q: Annotated[str, Query(max_length=60)] = ""):
    return db.execute(PEOPLE, {"q": q.strip()}).mappings().all()


@router.patch("/people/{user_id}/role", status_code=204)
def set_role(user_id: UUID, body: s.RoleIn, db: Db, me: m.Profile = require("admin")):
    if user_id == me.id:
        raise HTTPException(409, "You cannot change your own role.")
    person = get_or_404(db, m.Profile, user_id)
    email = db.execute(text("select email from auth.users where id = :i"), {"i": user_id}).scalar()
    if body.role != "customer" and not email:
        raise HTTPException(422, "Guests cannot be staff. They need an account with an email.")
    person.role = body.role
    save(db)
