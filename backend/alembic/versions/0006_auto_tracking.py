"""automatic order tracking"""
import sqlalchemy as sa
from alembic import op

revision = "0006"
down_revision = "0005"
branch_labels = depends_on = None


def upgrade() -> None:
    op.add_column("orders", sa.Column("auto_started_at", sa.TIMESTAMP(timezone=True), nullable=True))
    op.add_column("orders", sa.Column("auto_minutes", sa.Integer(), nullable=True))


def downgrade() -> None:
    op.drop_column("orders", "auto_minutes")
    op.drop_column("orders", "auto_started_at")
