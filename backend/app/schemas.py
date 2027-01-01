from datetime import date, datetime, time
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class Out(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class In(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


Money = Field(ge=0, le=1_000_000)


class ProfileOut(Out):
    full_name: str | None
    phone: str | None
    role: str


class ProfileIn(In):
    full_name: str = Field(min_length=2, max_length=120)
    phone: str = Field(pattern=r"^(\+92|0)3\d{9}$", description="03001234567 or +923001234567")


class AddressIn(In):
    label: str = Field("Home", min_length=1, max_length=40)
    line: str = Field(min_length=5, max_length=300)
    delivery_area_id: int


class AddressOut(Out):
    id: int
    label: str
    line: str
    delivery_area_id: int


class AreaIn(In):
    name: str = Field(min_length=2, max_length=80)
    fee: int = Money
    min_order: int = Field(0, ge=0, le=1_000_000)
    is_active: bool = True


class AreaOut(Out):
    id: int
    name: str
    fee: int
    min_order: int
    is_active: bool


class CategoryIn(In):
    name: str = Field(min_length=2, max_length=80)
    sort_order: int = Field(0, ge=0, le=10_000)
    is_active: bool = True


class CategoryOut(Out):
    id: int
    name: str
    sort_order: int
    is_active: bool


class SizeIn(In):
    name: str = Field(min_length=1, max_length=40)
    extra_price: int = Field(0, ge=0, le=1_000_000)


class SizeOut(Out):
    id: int
    name: str
    extra_price: int


class AddOnIn(In):
    name: str = Field(min_length=2, max_length=80)
    price: int = Money
    is_available: bool = True


class AddOnOut(Out):
    id: int
    name: str
    price: int
    is_available: bool


class ProductIn(In):
    category_id: int
    name: str = Field(min_length=2, max_length=120)
    slug: str = Field(max_length=140, pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$")
    description: str = Field("", max_length=1000)
    ingredients: str = Field("", max_length=300)
    image_path: str | None = Field(None, max_length=300)
    base_price: int = Money
    is_available: bool = True
    is_active: bool = True
    sizes: list[SizeIn] = Field(default_factory=list, max_length=10)
    add_on_ids: list[int] = Field(default_factory=list, max_length=30)


class Availability(In):
    is_available: bool


class ProductOut(Out):
    id: int
    category_id: int
    name: str
    slug: str
    description: str
    ingredients: str
    image_path: str | None
    base_price: int
    is_available: bool
    is_active: bool
    sizes: list[SizeOut] = []
    add_ons: list[AddOnOut] = []


class Page[T](BaseModel):
    items: list[T]
    total: int
    page: int
    page_size: int


class StoreOut(Out):
    is_open: bool
    opens_at: time
    closes_at: time


class StoreIn(In):
    is_open: bool
    opens_at: time
    closes_at: time


class OrderItemOut(Out):
    product_name: str
    size_name: str | None
    add_ons: list[str] = []
    quantity: int


class OrderOut(Out):
    id: UUID
    order_number: int
    status: str
    payment_method: str
    payment_status: str
    payment_reference: str | None = None
    customer_name: str
    phone: str
    address_text: str
    area_name: str
    notes: str
    subtotal: int
    delivery_fee: int
    total: int
    created_at: datetime
    auto_minutes: int | None = None
    seconds_left: int | None = None
    ride_seconds: int | None = None
    ride_left: int | None = None
    packing: bool = False
    items: list[OrderItemOut] = []


class LineIn(In):
    product_id: int
    size_id: int | None = None
    add_on_ids: list[int] = Field(default_factory=list, max_length=20)
    quantity: int = Field(ge=1, le=50)


class OrderIn(In):
    idempotency_key: UUID
    name: str = Field(min_length=2, max_length=120)
    phone: str = Field(pattern=r"^(\+92|0)3\d{9}$")
    address: str = Field(min_length=10, max_length=300)
    delivery_area_id: int
    notes: str = Field("", max_length=500)
    payment_method: Literal["cod", "bank", "jazzcash", "easypaisa", "card"]
    expected_total: int = Field(ge=0)
    lines: list[LineIn] = Field(min_length=1, max_length=30)


class AutoIn(In):
    minutes: int = Field(ge=5, le=180)


class StatusIn(In):
    status: Literal["accepted", "preparing", "out_for_delivery", "delivered", "cancelled"]


class PersonOut(Out):
    id: UUID
    email: str | None
    full_name: str | None
    phone: str | None
    role: str
    orders: int
    spent: int


class RoleIn(In):
    role: Literal["customer", "staff", "admin"]


class BankRefIn(In):
    reference: str = Field(min_length=4, max_length=60, pattern=r"^[A-Za-z0-9 \-/]+$")


class BankDecision(In):
    received: bool


class MockIn(In):
    success: bool


class SiteIn(In):
    address: str = Field("", max_length=200)
    area: str = Field("", max_length=120)
    hours_text: str = Field("", max_length=120)
    phone: str = Field("", max_length=20)
    map_url: str = Field("", max_length=500, pattern=r"^$|^https://")


class SiteOut(Out):
    address: str
    area: str
    hours_text: str
    phone: str
    map_url: str


class ReservationIn(In):
    name: str = Field(min_length=2, max_length=120)
    phone: str = Field(pattern=r"^(\+92|0)3\d{9}$")
    guests: int = Field(ge=1, le=30)
    day: date
    at: time
    note: str = Field("", max_length=300)
    website: str = Field("", max_length=100)  # hidden field: only bots fill it


class ReservationOut(Out):
    id: int
    name: str
    phone: str
    guests: int
    day: date
    at: time
    note: str
    status: str


class ReservationStatus(In):
    status: Literal["new", "confirmed", "cancelled"]
