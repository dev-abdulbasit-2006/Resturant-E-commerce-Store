"""RLS, grants, sign-up trigger, realtime, image bucket."""
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

PUBLIC_READ = {  # table: which rows visitors may see
    "categories": "is_active", "products": "is_active", "product_sizes": "true",
    "add_ons": "true", "product_add_ons": "true", "delivery_areas": "is_active",
    "store_settings": "true",
}
STAFF = "public.my_role() in ('staff', 'admin')"
OWN_ORDER = f"exists (select 1 from public.orders o where o.id = order_id and (o.customer_id = auth.uid() or {STAFF}))"
PRIVATE_READ = {
    "profiles": f"id = auth.uid() or {STAFF}",
    "addresses": f"user_id = auth.uid() or {STAFF}",
    "orders": f"customer_id = auth.uid() or {STAFF}",
    "order_items": OWN_ORDER,
    "order_item_add_ons": "exists (select 1 from public.order_items i where i.id = order_item_id)",
    "order_status_history": OWN_ORDER,
    "payments": "public.my_role() = 'admin' or exists (select 1 from public.orders o "
                "where o.id = order_id and o.customer_id = auth.uid())",
}
ALL_TABLES = [*PUBLIC_READ, *PRIVATE_READ, "payment_events", "alembic_version"]


def upgrade() -> None:
    op.execute("""
    create function public.my_role() returns text language sql stable security definer set search_path = ''
    as $$ select role from public.profiles where id = auth.uid() $$;
    """)
    # Every account (including anonymous guests) starts as a customer.
    op.execute("""
    create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = ''
    as $$ begin insert into public.profiles (id) values (new.id) on conflict do nothing; return new; end $$;
    """)
    op.execute("create trigger on_auth_user_created after insert on auth.users "
               "for each row execute function public.handle_new_user()")
    op.execute("insert into public.profiles (id) select id from auth.users on conflict do nothing")

    # Frontends can only read. All writes go through FastAPI.
    for table in ALL_TABLES:
        op.execute(f"alter table public.{table} enable row level security")
        op.execute(f"revoke all on public.{table} from anon, authenticated")
    for table, rule in PUBLIC_READ.items():
        op.execute(f"grant select on public.{table} to anon, authenticated")
        op.execute(f"create policy read_menu on public.{table} for select to anon, authenticated using ({rule})")
    for table, rule in PRIVATE_READ.items():
        op.execute(f"grant select on public.{table} to authenticated")
        op.execute(f"create policy read_allowed on public.{table} for select to authenticated using ({rule})")

    op.execute("""
    do $$ begin
      if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
        alter publication supabase_realtime add table public.orders;
      end if;
      if to_regclass('storage.buckets') is not null then
        insert into storage.buckets (id, name, public) values ('menu', 'menu', true) on conflict (id) do nothing;
      end if;
    end $$;
    """)


def downgrade() -> None:
    for table in PUBLIC_READ:
        op.execute(f"drop policy read_menu on public.{table}")
    for table in PRIVATE_READ:
        op.execute(f"drop policy read_allowed on public.{table}")
    op.execute("""
    do $$ begin
      if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime'
                 and schemaname = 'public' and tablename = 'orders') then
        alter publication supabase_realtime drop table public.orders;
      end if;
    end $$;
    """)
    op.execute("drop trigger on_auth_user_created on auth.users")
    op.execute("drop function public.handle_new_user()")
    op.execute("drop function public.my_role()")
