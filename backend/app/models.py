"""Database tables. All money is whole PKR stored as integers."""
import uuid
from datetime import date, datetime, time

from sqlalchemy import (BigInteger, CheckConstraint, ForeignKey, Identity, Index, MetaData,
                        String, Text, UniqueConstraint, func, text)
from sqlalchemy.dialects.postgresql import JSONB, TIMESTAMP, UUID
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

ORDER_STATUSES = ("awaiting_payment", "placed", "accepted", "preparing",
                  "out_for_delivery", "delivered", "cancelled")
PAYMENT_METHODS = ("cod", "bank", "jazzcash", "easypaisa", "card")
PAYMENT_STATUSES = ("unpaid", "pending", "paid", "failed", "refunded")


def one_of(column: str, values: tuple[str, ...]) -> CheckConstraint:
    quoted = ", ".join(f"'{v}'" for v in values)
    return CheckConstraint(f"{column} in ({quoted})", name=f"{column}_valid")


class Base(DeclarativeBase):
    metadata = MetaData(naming_convention={
        "pk": "pk_%(table_name)s", "uq": "uq_%(table_name)s_%(column_0_name)s",
        "fk": "fk_%(table_name)s_%(column_0_name)s", "ix": "ix_%(table_name)s_%(column_0_name)s",
        "ck": "ck_%(table_name)s_%(constraint_name)s"})
    type_annotation_map = {uuid.UUID: UUID(as_uuid=True), datetime: TIMESTAMP(timezone=True)}


def uuid_pk() -> Mapped[uuid.UUID]:
    return mapped_column(primary_key=True, server_default=text("gen_random_uuid()"))


def number_pk() -> Mapped[int]:
    return mapped_column(BigInteger, Identity(), primary_key=True)


def created() -> Mapped[datetime]:
    return mapped_column(server_default=func.now())


def flag(default: bool = True) -> Mapped[bool]:
    return mapped_column(server_default=text("true" if default else "false"))


class Profile(Base):
    __tablename__ = "profiles"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True)  # same id as auth.users
    full_name: Mapped[str | None] = mapped_column(String(120))
    phone: Mapped[str | None] = mapped_column(String(20))
    role: Mapped[str] = mapped_column(String(10), server_default="customer")
    created_at: Mapped[datetime] = created()
    __table_args__ = (one_of("role", ("customer", "staff", "admin")),)


class DeliveryArea(Base):
    __tablename__ = "delivery_areas"
    id: Mapped[int] = number_pk()
    name: Mapped[str] = mapped_column(String(80), unique=True)
    fee: Mapped[int]
    min_order: Mapped[int] = mapped_column(server_default="0")
    is_active: Mapped[bool] = flag()
    __table_args__ = (CheckConstraint("fee >= 0 and min_order >= 0", name="amounts"),)


class Address(Base):
    __tablename__ = "addresses"
    id: Mapped[int] = number_pk()
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"), index=True)
    label: Mapped[str] = mapped_column(String(40), server_default="Home")
    line: Mapped[str] = mapped_column(Text)
    delivery_area_id: Mapped[int] = mapped_column(ForeignKey("delivery_areas.id"))


class Category(Base):
    __tablename__ = "categories"
    id: Mapped[int] = number_pk()
    name: Mapped[str] = mapped_column(String(80), unique=True)
    sort_order: Mapped[int] = mapped_column(server_default="0")
    is_active: Mapped[bool] = flag()


class Product(Base):
    __tablename__ = "products"
    id: Mapped[int] = number_pk()
    category_id: Mapped[int] = mapped_column(ForeignKey("categories.id"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    slug: Mapped[str] = mapped_column(String(140), unique=True)
    description: Mapped[str] = mapped_column(Text, server_default="")
    ingredients: Mapped[str] = mapped_column(String(300), server_default="")  # comma separated
    image_path: Mapped[str | None] = mapped_column(Text)
    base_price: Mapped[int]
    is_available: Mapped[bool] = flag()  # false = sold out
    is_active: Mapped[bool] = flag()     # false = removed from the menu
    __table_args__ = (CheckConstraint("base_price >= 0", name="price"),)


class ProductSize(Base):
    __tablename__ = "product_sizes"
    id: Mapped[int] = number_pk()
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(40))
    extra_price: Mapped[int] = mapped_column(server_default="0")
    __table_args__ = (UniqueConstraint("product_id", "name"),
                      CheckConstraint("extra_price >= 0", name="price"))


class AddOn(Base):
    __tablename__ = "add_ons"
    id: Mapped[int] = number_pk()
    name: Mapped[str] = mapped_column(String(80), unique=True)
    price: Mapped[int]
    is_available: Mapped[bool] = flag()
    __table_args__ = (CheckConstraint("price >= 0", name="price"),)


class ProductAddOn(Base):
    __tablename__ = "product_add_ons"
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id", ondelete="CASCADE"), primary_key=True)
    add_on_id: Mapped[int] = mapped_column(ForeignKey("add_ons.id", ondelete="CASCADE"), primary_key=True)


class Order(Base):
    __tablename__ = "orders"
    id: Mapped[uuid.UUID] = uuid_pk()
    order_number: Mapped[int] = mapped_column(BigInteger, Identity(start=1001), unique=True)
    customer_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("profiles.id"))
    status: Mapped[str] = mapped_column(String(20))
    payment_method: Mapped[str] = mapped_column(String(12))
    payment_status: Mapped[str] = mapped_column(String(10), server_default="unpaid")
    # Copies taken at order time, so later edits never change old orders.
    customer_name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(20))
    address_text: Mapped[str] = mapped_column(Text)
    delivery_area_id: Mapped[int] = mapped_column(ForeignKey("delivery_areas.id"))
    area_name: Mapped[str] = mapped_column(String(80))
    notes: Mapped[str] = mapped_column(String(500), server_default="")
    subtotal: Mapped[int]
    delivery_fee: Mapped[int]
    total: Mapped[int]
    idempotency_key: Mapped[uuid.UUID]
    auto_started_at: Mapped[datetime | None]
    auto_minutes: Mapped[int | None]
    created_at: Mapped[datetime] = created()
    updated_at: Mapped[datetime] = mapped_column(server_default=func.now(), onupdate=func.now())
    __table_args__ = (
        UniqueConstraint("customer_id", "idempotency_key"),
        one_of("status", ORDER_STATUSES), one_of("payment_method", PAYMENT_METHODS),
        one_of("payment_status", PAYMENT_STATUSES),
        CheckConstraint("subtotal >= 0 and delivery_fee >= 0 and total = subtotal + delivery_fee", name="totals"),
        Index("ix_orders_created_at", "created_at"),
        Index("ix_orders_status_created", "status", "created_at"),
        Index("ix_orders_customer_created", "customer_id", "created_at"))


class OrderItem(Base):
    __tablename__ = "order_items"
    id: Mapped[int] = number_pk()
    order_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), index=True)
    product_id: Mapped[int | None] = mapped_column(ForeignKey("products.id", ondelete="SET NULL"))
    product_name: Mapped[str] = mapped_column(String(120))
    category_name: Mapped[str] = mapped_column(String(80))
    size_name: Mapped[str | None] = mapped_column(String(40))
    unit_price: Mapped[int]   # includes size and add-ons
    quantity: Mapped[int]
    line_total: Mapped[int]
    __table_args__ = (CheckConstraint(
        "quantity between 1 and 50 and unit_price >= 0 and line_total = unit_price * quantity", name="amounts"),)


class OrderItemAddOn(Base):
    __tablename__ = "order_item_add_ons"
    id: Mapped[int] = number_pk()
    order_item_id: Mapped[int] = mapped_column(ForeignKey("order_items.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(80))
    price: Mapped[int]


class OrderStatusHistory(Base):
    __tablename__ = "order_status_history"
    id: Mapped[int] = number_pk()
    order_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), index=True)
    status: Mapped[str] = mapped_column(String(20))
    changed_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("profiles.id"))
    created_at: Mapped[datetime] = created()
    __table_args__ = (one_of("status", ORDER_STATUSES),)


class Payment(Base):
    __tablename__ = "payments"
    id: Mapped[uuid.UUID] = uuid_pk()
    order_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("orders.id"), index=True)
    provider: Mapped[str] = mapped_column(String(20))
    provider_ref: Mapped[str] = mapped_column(String(100))
    amount: Mapped[int]
    status: Mapped[str] = mapped_column(String(10), server_default="pending")
    created_at: Mapped[datetime] = created()
    __table_args__ = (UniqueConstraint("provider", "provider_ref"), one_of("status", PAYMENT_STATUSES),
                      CheckConstraint("amount >= 0", name="amount"))


class PaymentEvent(Base):
    __tablename__ = "payment_events"
    id: Mapped[int] = number_pk()
    payment_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("payments.id"), index=True)
    event_type: Mapped[str] = mapped_column(String(40))
    dedupe_key: Mapped[str] = mapped_column(String(160), unique=True)  # blocks repeated callbacks
    payload: Mapped[dict] = mapped_column(JSONB)
    created_at: Mapped[datetime] = created()


class StoreSettings(Base):
    __tablename__ = "store_settings"
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=False)
    is_open: Mapped[bool] = flag(False)
    opens_at: Mapped[time]    # Asia/Karachi
    closes_at: Mapped[time]
    address: Mapped[str] = mapped_column(String(200), server_default="")
    area: Mapped[str] = mapped_column(String(120), server_default="")
    hours_text: Mapped[str] = mapped_column(String(120), server_default="")
    phone: Mapped[str] = mapped_column(String(20), server_default="")
    map_url: Mapped[str] = mapped_column(String(500), server_default="")
    __table_args__ = (CheckConstraint("id = 1", name="single_row"),)


class Reservation(Base):
    __tablename__ = "reservations"
    id: Mapped[int] = number_pk()
    name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(20))
    guests: Mapped[int]
    day: Mapped[date]
    at: Mapped[time]
    note: Mapped[str] = mapped_column(String(300), server_default="")
    status: Mapped[str] = mapped_column(String(10), server_default="new")
    created_at: Mapped[datetime] = created()
    __table_args__ = (one_of("status", ("new", "confirmed", "cancelled")),
                      CheckConstraint("guests between 1 and 30", name="guests"),
                      Index("ix_reservations_day", "day"))
