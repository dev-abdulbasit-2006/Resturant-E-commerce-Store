"""Dish ingredients, restaurant location and table reservations."""
import sqlalchemy as sa
from alembic import op

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None

SITE = {"address": 200, "area": 120, "hours_text": 120, "phone": 20, "map_url": 500}


def upgrade() -> None:
    op.add_column("products", sa.Column("ingredients", sa.String(300), server_default="", nullable=False))
    for name, size in SITE.items():
        op.add_column("store_settings", sa.Column(name, sa.String(size), server_default="", nullable=False))
    op.create_table(
        "reservations",
        sa.Column("id", sa.BigInteger(), sa.Identity(), nullable=False),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("phone", sa.String(20), nullable=False),
        sa.Column("guests", sa.Integer(), nullable=False),
        sa.Column("day", sa.Date(), nullable=False),
        sa.Column("at", sa.Time(), nullable=False),
        sa.Column("note", sa.String(300), server_default="", nullable=False),
        sa.Column("status", sa.String(10), server_default="new", nullable=False),
        sa.Column("created_at", sa.TIMESTAMP(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("status in ('new', 'confirmed', 'cancelled')", name=op.f("ck_reservations_status_valid")),
        sa.CheckConstraint("guests between 1 and 30", name=op.f("ck_reservations_guests")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_reservations")),
    )
    op.create_index("ix_reservations_day", "reservations", ["day"])
    # Only the backend touches reservations.
    op.execute("alter table public.reservations enable row level security")
    op.execute("revoke all on public.reservations from anon, authenticated")


def downgrade() -> None:
    op.drop_table("reservations")
    for name in SITE:
        op.drop_column("store_settings", name)
    op.drop_column("products", "ingredients")
