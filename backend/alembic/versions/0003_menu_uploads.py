"""Only admins may upload menu images."""
from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
    do $$ begin
      if to_regclass('storage.objects') is not null then
        update storage.buckets set file_size_limit = 2097152,
          allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'] where id = 'menu';
        create policy menu_admin_upload on storage.objects for insert to authenticated
          with check (bucket_id = 'menu' and public.my_role() = 'admin');
      end if;
    end $$;
    """)


def downgrade() -> None:
    op.execute("""
    do $$ begin
      if to_regclass('storage.objects') is not null then
        drop policy if exists menu_admin_upload on storage.objects;
      end if;
    end $$;
    """)
