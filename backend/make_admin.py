"""Usage: python make_admin.py you@example.com   (create the user in Supabase Auth first)"""
import sys

from sqlalchemy import text

from app.db import engine

if len(sys.argv) != 2:
    raise SystemExit(__doc__)
with engine.begin() as c:
    done = c.execute(text("update public.profiles set role = 'admin' where id in "
                          "(select id from auth.users where email = :e)"), {"e": sys.argv[1]}).rowcount
print("Admin set." if done else "No user with that email.")
