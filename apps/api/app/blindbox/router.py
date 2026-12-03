from __future__ import annotations

import hashlib
import secrets
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.cache import get_cache
from app.db.models.blindbox import (
    BlindboxProduct,
    BlindboxProductImage,
    BlindboxSku,
    Cart,
    CartItem,
    InventoryMovement,
    InventoryReservation,
    ShopInventory,
    ShopOrder,
    ShopOrderItem,
)
from app.db.models.operations import PaymentAttempt
from app.db.session import get_session
from app.identity.auth import CurrentUser, get_current_user


router = APIRouter(prefix="/api/v1/blindboxes", tags=["blindboxes"])


class AddCartItemRequest(BaseModel):
    sku_id: uuid.UUID
    quantity: int = Field(default=1, ge=1, le=99)


class CreateCartResponse(BaseModel):
    cart_id: uuid.UUID
    guest_token: str


class CheckoutRequest(BaseModel):
    cart_id: uuid.UUID
    guest_token: str
    shipping_address: dict[str, object]
    shipping_minor: int = Field(default=0, ge=0)


class SimulatePaymentRequest(BaseModel):
    result: str = Field(pattern="^(success|failed|pending)$")


@router.get("", summary="List published Blindbox products")
def list_products(
    db: Session = Depends(get_session),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
):
    cache = get_cache()
    cache_key = f"blindbox:catalog:{limit}:{offset}"
    cached = cache.get_json(cache_key)
    if cached is not None:
        return cached

    result = db.execute(
        select(BlindboxProduct)
        .where(BlindboxProduct.status == "active")
        .order_by(BlindboxProduct.created_at.desc())
        .limit(limit)
        .offset(offset)
    )
    products = result.scalars().all()
    output = []
    for product in products:
        skus = db.execute(select(BlindboxSku).where(BlindboxSku.product_id == product.id)).scalars().all()
        sku_output = []
        for sku in skus:
            inventory = db.get(ShopInventory, sku.id)
            available = None
            if inventory:
                available = max(inventory.on_hand_qty - inventory.reserved_qty, 0)
            sku_output.append({
                "id": str(sku.id), "sku_code": sku.sku_code,
                "variant_label": sku.variant_label, "price_minor": sku.price_minor,
                "currency_code": sku.currency_code, "status": sku.status,
                "available_quantity": available,
            })
        output.append({
            "id": str(product.id), "title": product.title, "slug": product.slug,
            "description": product.description, "series_name": product.series_name,
            "seal_condition": product.seal_condition,
            "randomness_type": product.randomness_type,
            "duplicates_possible": product.duplicates_possible,
            "randomness_disclosure": product.randomness_disclosure,
            "skus": sku_output,
        })
    response = {"items": output, "limit": limit, "offset": offset}
    cache.set_json(cache_key, response, ttl_seconds=30)
    return response


@router.post("/carts", response_model=CreateCartResponse, status_code=status.HTTP_201_CREATED)
def create_cart(db: Session = Depends(get_session)):
    guest_token = secrets.token_urlsafe(32)
    guest_token_hash = hashlib.sha256(guest_token.encode()).hexdigest()
    cart = Cart(guest_token_hash=guest_token_hash, status="active")
    db.add(cart)
    db.commit()
    db.refresh(cart)
    return CreateCartResponse(cart_id=cart.id, guest_token=guest_token)


def get_guest_cart(db: Session, cart_id: uuid.UUID, guest_token: str) -> Cart:
    token_hash = hashlib.sha256(guest_token.encode()).hexdigest()
    cart = db.get(Cart, cart_id)
    if cart is None or cart.status != "active" or cart.guest_token_hash != token_hash:
        raise HTTPException(status_code=404, detail="Cart not found")
    return cart


@router.post("/carts/{cart_id}/items")
def add_cart_item(cart_id: uuid.UUID, payload: AddCartItemRequest, guest_token: str = Query(...), db: Session = Depends(get_session)):
    cart = get_guest_cart(db, cart_id, guest_token)
    sku = db.get(BlindboxSku, payload.sku_id)
    if sku is None or sku.status != "active":
        raise HTTPException(status_code=404, detail="SKU not found or unavailable")

    existing = db.execute(
        select(CartItem).where(CartItem.cart_id == cart.id, CartItem.sku_id == sku.id)
    ).scalar_one_or_none()
    if existing:
        existing.quantity += payload.quantity
    else:
        db.add(CartItem(cart_id=cart.id, sku_id=sku.id, quantity=payload.quantity))
    db.commit()
    return {"cart_id": str(cart.id), "sku_id": str(sku.id), "quantity": payload.quantity}


@router.post("/checkout")
def checkout(payload: CheckoutRequest, current=Depends(get_current_user), db: Session = Depends(get_session)):
    cart = get_guest_cart(db, payload.cart_id, payload.guest_token)
    items = db.execute(select(CartItem).where(CartItem.cart_id == cart.id)).scalars().all()
    if not items:
        raise HTTPException(status_code=400, detail="Cart is empty")

    try:
        subtotal = 0
        currency = "VND"
        created_items: list[ShopOrderItem] = []
        reservations: list[InventoryReservation] = []

        for item in sorted(items, key=lambda x: str(x.sku_id)):
            sku = db.execute(
                select(BlindboxSku).where(BlindboxSku.id == item.sku_id).with_for_update()
            ).scalar_one_or_none()
            if sku is None or sku.status != "active":
                raise HTTPException(status_code=409, detail="An item is no longer active")

            inventory = db.execute(
                select(ShopInventory).where(ShopInventory.sku_id == sku.id).with_for_update()
            ).scalar_one_or_none()
            if inventory is None:
                raise HTTPException(status_code=409, detail="Inventory record missing")

            available = inventory.on_hand_qty - inventory.reserved_qty
            if item.quantity > available:
                raise HTTPException(status_code=409, detail="Insufficient stock", headers={"X-SKU-ID": str(sku.id)})

            product = db.get(BlindboxProduct, sku.product_id)
            if product is None:
                raise HTTPException(status_code=409, detail="Product record missing")

            inventory.reserved_qty += item.quantity
            line_total = sku.price_minor * item.quantity
            subtotal += line_total

        order_number = f"H2H-{datetime.now(timezone.utc).strftime('%Y%m%d')}-{secrets.token_hex(4).upper()}"
        order = ShopOrder(
            order_number=order_number,
            buyer_user_id=current.user.id,
            status="awaiting_payment",
            payment_status="unpaid",
            currency_code=currency,
            subtotal_minor=subtotal,
            shipping_minor=payload.shipping_minor,
            discount_minor=0,
            total_minor=subtotal + payload.shipping_minor,
            shipping_address_snapshot=payload.shipping_address,
            policy_snapshot={"randomness_disclosure_version": "mvp-v1", "payment_mode": "simulated"},
            payment_due_at=datetime.now(timezone.utc) + timedelta(minutes=30),
        )
        db.add(order)
        db.flush()

        for item in sorted(items, key=lambda x: str(x.sku_id)):
            sku = db.get(BlindboxSku, item.sku_id)
            product = db.get(BlindboxProduct, sku.product_id)
            line_total = sku.price_minor * item.quantity
            order_item = ShopOrderItem(
                shop_order_id=order.id,
                sku_id=sku.id,
                product_title_snapshot=product.title,
                sku_code_snapshot=sku.sku_code,
                randomness_disclosure_snapshot=str(product.randomness_disclosure or {}),
                unit_price_minor=sku.price_minor,
                quantity=item.quantity,
                line_total_minor=line_total,
                currency_code=sku.currency_code,
            )
            db.add(order_item)
            created_items.append(order_item)

            reservation = InventoryReservation(
                sku_id=sku.id,
                shop_order_id=order.id,
                quantity=item.quantity,
                status="active",
                expires_at=datetime.now(timezone.utc) + timedelta(minutes=30),
            )
            db.add(reservation)
            reservations.append(reservation)

        attempt_number = 1
        attempt = PaymentAttempt(
            shop_order_id=order.id,
            attempt_number=attempt_number,
            provider_code="SIMULATED",
            provider_intent_id=None,
            status="created",
            amount_minor=order.total_minor,
            currency_code=currency,
            idempotency_key=f"h2h-{order.id}-{attempt_number}",
        )
        db.add(attempt)
        cart.status = "completed"
        cart.user_id = current.user.id
        cart.guest_token_hash = None
        db.commit()
        db.refresh(order)
        db.refresh(attempt)
        return {
            "order_id": str(order.id), "order_number": order.order_number,
            "status": order.status, "payment_status": order.payment_status,
            "total_minor": order.total_minor, "currency_code": order.currency_code,
            "payment_attempt_id": str(attempt.id), "reservation_count": len(reservations),
        }
    except HTTPException:
        db.rollback()
        raise


@router.post("/payment-attempts/{attempt_id}/simulate")
def simulate_payment(attempt_id: uuid.UUID, payload: SimulatePaymentRequest, current: CurrentUser = Depends(get_current_user), db: Session = Depends(get_session)):
    attempt = db.get(PaymentAttempt, attempt_id)
    if attempt is None:
        raise HTTPException(status_code=404, detail="Payment attempt not found")
    if attempt.shop_order_id is None:
        raise HTTPException(status_code=400, detail="Payment attempt is not for a shop order")

    order = db.get(ShopOrder, attempt.shop_order_id)
    if order is None:
        raise HTTPException(status_code=404, detail="Shop order not found")

    if order.buyer_user_id != current.user.id:
        raise HTTPException(status_code=404, detail="Payment attempt not found")

    if payload.result == "failed":
        attempt.status = "failed"
        attempt.failure_code = "SIMULATED_DECLINE"
        order.payment_status = "failed"
        order.status = "awaiting_payment"
    elif payload.result == "pending":
        attempt.status = "pending"
        order.payment_status = "pending"
    else:
        if order.payment_status == "paid" and attempt.status == "succeeded":
            db.commit()
            db.refresh(attempt)
            db.refresh(order)
            return {
                "payment_attempt_id": str(attempt.id), "payment_status": attempt.status,
                "order_id": str(order.id), "order_status": order.status,
                "idempotent": True,
            }

        attempt.status = "succeeded"
        attempt.confirmed_at = datetime.now(timezone.utc)
        order.payment_status = "paid"
        order.status = "paid"

        reservations = db.execute(
            select(InventoryReservation).where(
                InventoryReservation.shop_order_id == order.id,
                InventoryReservation.status == "active",
            ).with_for_update()
        ).scalars().all()
        if not reservations:
            raise HTTPException(status_code=409, detail="No active inventory reservation")

        for reservation in reservations:
            inventory = db.execute(
                select(ShopInventory).where(ShopInventory.sku_id == reservation.sku_id).with_for_update()
            ).scalar_one_or_none()
            if inventory is None:
                raise HTTPException(status_code=409, detail="Inventory record missing")
            if inventory.reserved_qty < reservation.quantity:
                raise HTTPException(status_code=409, detail="Invalid reservation state")
            inventory.reserved_qty -= reservation.quantity
            inventory.on_hand_qty -= reservation.quantity
            inventory.version += 1
            reservation.status = "consumed"
            db.add(InventoryMovement(
                sku_id=reservation.sku_id,
                movement_type="SALE",
                quantity_delta=-reservation.quantity,
                reference_type="SHOP_ORDER",
                reference_id=order.id,
                reason="Verified simulated payment",
            ))

    db.commit()
    db.refresh(attempt)
    db.refresh(order)
    return {
        "payment_attempt_id": str(attempt.id), "payment_status": attempt.status,
        "order_id": str(order.id), "order_status": order.status,
    }
