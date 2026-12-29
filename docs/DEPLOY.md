# Going live

## Before you start
- Client approves legal pages, real menu, prices, areas and hours.
- Add CAPTCHA (still to be built) before real customers use guest ordering.
- Clear test orders: `python reset_orders.py`.
- Put the project in a PRIVATE GitHub repository. Check that no `.env` file is uploaded.

## 1. Backend on Render (New > Web Service)
- Root directory `backend`, region Singapore, free plan
- Build: `pip install -r requirements.txt`
- Start: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- Health check path `/health`
- Environment: `PYTHON_VERSION=3.12.8`, `DATABASE_URL`, `SUPABASE_URL`, `PAYMENT_MOCK=false`,
  `CLIENT_IP_HEADER=cf-connecting-ip`, `BANK_NAME`, `BANK_ACCOUNT_TITLE`, `BANK_IBAN` (real ones only)

Run `alembic upgrade head` from your computer whenever a new migration arrives.

## 2. Websites on Cloudflare Pages (one project each)
- Root directory `apps/customer` (second project: `apps/admin`)
- Build command `npm run build`, output `dist`
- Variables: `VITE_API_URL` (Render address, no slash at the end), `VITE_SUPABASE_URL`,
  `VITE_SUPABASE_KEY` (publishable only), `VITE_RESTAURANT_NAME`

## 3. Connect them
- On Render set `CORS_ORIGINS=https://CUSTOMER.pages.dev,https://ADMIN.pages.dev`
- In Supabase > Authentication > URL Configuration, set Site URL to the customer address.

## 4. Keep it awake
At cron-job.org, call `https://YOUR-API.onrender.com/health/db` every 10 minutes.
This is a workaround, not a guarantee.

## 5. Backups
In GitHub > Settings > Secrets > Actions add `DATABASE_URL` (Session pooler) and a long
`BACKUP_PASSPHRASE`. Keep the passphrase somewhere safe. Run the "backup" action once by hand.
Restoring has not been tested; practise it on a spare Supabase project. Menu photos are not included.

## 6. Check on a real phone
- [ ] COD order: appears with sound, moves to Delivered, counts in Analytics
- [ ] Bank order: not counted until "Money received"
- [ ] Cancel a paid order and mark it refunded
- [ ] Sold-out dish cannot be ordered; closed restaurant refuses orders
- [ ] Staff account cannot see Analytics or People
- [ ] Analytics totals match your hand count

## Common deployment errors
- "package.json not found": set the root directory to `apps/customer` or `apps/admin`.
- Page says settings are missing: add the three `VITE_` variables, then deploy again.
- Menu will not load: `VITE_API_URL` wrong, or the website address is not in `CORS_ORIGINS`.
- Run `alembic upgrade head` once from your computer after every update.
