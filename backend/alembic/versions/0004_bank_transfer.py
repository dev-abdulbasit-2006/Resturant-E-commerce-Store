"""Allow 'bank' as a payment method."""
from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None

NAME = "ck_orders_payment_method_valid"


def change(values: str) -> None:
    op.drop_constraint(op.f(NAME), "orders", type_="check")
    op.create_check_constraint(op.f(NAME), "orders", f"payment_method in ({values})")


def upgrade() -> None:
    change("'cod', 'bank', 'jazzcash', 'easypaisa', 'card'")


def downgrade() -> None:
    change("'cod', 'jazzcash', 'easypaisa', 'card'")
