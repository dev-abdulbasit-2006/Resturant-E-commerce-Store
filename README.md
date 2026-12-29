# Restaurant home delivery: Phase 1

## Run it (Python 3.11+)
1. Create a Supabase project (Mumbai region if offered). Under Authentication, enable anonymous sign-ins.
2. In a terminal:

       cd backend
       python -m venv .venv
       source .venv/bin/activate        # Windows: .venv\Scripts\activate
       pip install -r requirements.txt
       cp .env.example .env             # Windows: copy .env.example .env
       # edit .env: paste the Session pooler connection string
       alembic upgrade head
       python seed.py
3. Create your user in Supabase (Authentication > Users), then: `python make_admin.py you@example.com`
4. Isolation test (rolls back its data). Set TEST_DATABASE_URL to the same connection string, then `pytest -q`.
   macOS/Linux: `TEST_DATABASE_URL='...' pytest -q`
   PowerShell: `$env:TEST_DATABASE_URL='...'; pytest -q`

Do NOT run tests/local_supabase_stub.sql on Supabase.

## Rules for later phases (add these to the Master Context)
- The backend's database connection bypasses RLS, so FastAPI must check ownership and role on every endpoint.
- RLS and grants protect direct frontend reads. Frontends never write to tables directly.
- Guest (anonymous) users also get the `authenticated` role.
- Guest checkout can be abused with fake COD orders: add CAPTCHA, rate limits, a COD limit and phone confirmation by staff.
- "Free tiers only" applies to hosting. Domain and payment fees still cost money.
- Every new table needs RLS, a policy and an explicit grant in its migration.
- Phase 4 needs a timeout that cancels unpaid `awaiting_payment` orders.
- Phase 6 needs a refund process for paid orders that get cancelled.
- Store hours that cross midnight (e.g. 17:00 to 02:00) must work.

# Phase 2: API and login

Copy the new files over your folder. Your `.env` and `.venv` stay.

1. Add to `backend/.env`: `SUPABASE_URL=https://PROJECT_REF.supabase.co`
2. In `backend` with the venv active: `pip install -r requirements.txt`
3. Start: `uvicorn app.main:app --reload`, then open http://localhost:8000/docs
4. Tests (rolled back afterwards):

       python -c "import os,pytest; from app.config import settings; os.environ['TEST_DATABASE_URL']=settings.database_url; raise SystemExit(pytest.main(['-q']))"

Login uses Supabase's asymmetric JWT signing keys (ES256/RS256). If your project still
signs with the legacy HS256 secret, switch it under Project Settings > JWT Keys.

For Phase 7: behind Render's proxy, check the rate limiter sees real visitor IPs.
Guest CAPTCHA and COD limits come with checkout in Phase 4.

# Phase 3: Customer website

Needs Node.js (current LTS). Keep the API running in one terminal. In a second terminal:

    cd apps/customer
    npm install
    copy .env.example .env      (macOS/Linux: cp)
    npm run dev

Fill in `apps/customer/.env` first, then open http://localhost:5173.
Restart `npm run dev` after changing `.env`.
The coffee 3D hero is not included yet: it waits for the author's permission.

# Phase 4: Checkout and Cash on Delivery

In `backend` (venv active): `pip install -r requirements.txt`, then `python store.py open`
and start the API. No new migration is needed.

Place an order on the website, keep the tracking page open, then in another terminal:

    python order.py 1001 accepted
    python order.py 1001 preparing
    python order.py 1001 out_for_delivery
    python order.py 1001 delivered

Use your own order number. Limits are at the top of `backend/app/ordering.py`.
Before launch: add CAPTCHA to Supabase Auth and the website, so guest accounts cannot be mass-created.

# Phase 5: Admin dashboard

1. In `backend` (venv active): `alembic upgrade head` (adds the image upload rule), then start the API.
2. Make yourself admin once: `python make_admin.py you@example.com`
3. In `apps/admin`: `npm install`, `copy .env.example .env` (use the same values as the customer site),
   `npm run dev`, then open http://localhost:5174.

Click "Turn on sound" after opening the board (browsers block sound until you click).
To add staff: they create an account on the customer website, then an admin changes their role under People.

# Phase 6: Payments

`alembic upgrade head`, then add to `backend/.env` for testing on your computer:

    BANK_NAME=Test Bank
    BANK_ACCOUNT_TITLE=My Restaurant
    BANK_IBAN=PK00TEST0000000000000000
    PAYMENT_MOCK=true

Restart the API after editing `.env`.

Before going live: put the client's real bank details, set `PAYMENT_MOCK=false`, and for
JazzCash/Easypaisa/card write `start()` and `verify()` in `backend/app/payments/providers.py`
from the official documents (the callback address is `/api/v1/payments/callback/jazzcash`
or `/easypaisa`). Add status inquiry and sandbox tests at the same time.

# Phase 7
Analytics is in the admin menu. To go live see docs/DEPLOY.md; staff read docs/STAFF_GUIDE.md.

# Animated home page
Built on the "3D coffee website" by @starloom.in (https://github.com/iayushch/3d-coffee-website-react).
The repository has no license file: get the author's written OK before using it commercially.
Its splash, coffee-bean and place pictures are still used. Food pictures are rendered from simple 3D models.
To use real photos, replace `apps/customer/src/showcase/assets/food-*.webp` with transparent
1200 x 1200 images of the same names. Dish text is in `showcase/data.ts`.
Run `python add_dishes.py` in `backend` so the five dishes exist in the database.

## Real photos
See the top of tools/photos.py.

## Latest update
Run `alembic upgrade head` and `python add_dishes.py`. For a fast local test use the built site:
`npm run build` then `npx vite preview --host --port 5173`.
The update zip does not contain the five main food pictures, so your own photos are not overwritten.
