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
from app.core.shipping import calculate_shipping_minor
from app.db.models.blindbox import (
    BlindboxProduct,
    BlindboxProductImage,
    BlindboxSku,
    Cart,
    CartItem,
    Category,
    InventoryMovement,
    InventoryReservation,
    ShopInventory,
    ShopOrder,
    ShopOrderItem,
    CollectorCardSet,
    CollectorCardTemplate,
    CollectorCardAllocation,
    UserCollectorCard,
)
from app.db.models.operations import PaymentAttempt
from app.db.models.storefront import SessionPass
from app.db.session import get_session
from app.identity.auth import CurrentUser, get_current_user
from app.storefront.wallet import debit, grant_pass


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
    shipping_minor: int | None = Field(default=None, ge=0)
    payment_method: str = Field(default="cod", pattern="^(cod|bank_transfer|wallet)$")


class SimulatePaymentRequest(BaseModel):
    result: str = Field(pattern="^(success|failed|pending)$")


def _display_order(product: BlindboxProduct) -> int:
    disclosure = product.randomness_disclosure
    if isinstance(disclosure, dict):
        try:
            return int(disclosure.get("display_order", 999))
        except (TypeError, ValueError):
            return 999
    return 999


@router.get("", summary="List published Blindbox products")
def list_products(
    db: Session = Depends(get_session),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
):
    cache = get_cache()
    cache_key = f"blindbox:catalog:v3:{limit}:{offset}"
    cached = cache.get_json(cache_key)
    if cached is not None:
        return cached

    result = db.execute(
        select(BlindboxProduct, Category)
        .join(Category, Category.id == BlindboxProduct.category_id)
        .where(BlindboxProduct.status == "active")
    )
    rows = result.all()
    rows.sort(key=lambda row: (_display_order(row[0]), row[0].title))
    rows = rows[offset : offset + limit]
    output = []
    for product, category in rows:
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
            "category_slug": category.slug, "category_name": category.name,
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

    inventory = db.get(ShopInventory, sku.id)
    if inventory is None:
        raise HTTPException(status_code=409, detail="Inventory record missing")

    existing = db.execute(
        select(CartItem).where(CartItem.cart_id == cart.id, CartItem.sku_id == sku.id)
    ).scalar_one_or_none()
    next_quantity = payload.quantity + (existing.quantity if existing else 0)
    available = max(inventory.on_hand_qty - inventory.reserved_qty, 0)
    if next_quantity > available:
        raise HTTPException(status_code=409, detail="Insufficient stock")

    if existing:
        existing.quantity += payload.quantity
    else:
        db.add(CartItem(cart_id=cart.id, sku_id=sku.id, quantity=payload.quantity))
    db.commit()
    return {"cart_id": str(cart.id), "sku_id": str(sku.id), "quantity": payload.quantity}


@router.patch("/carts/{cart_id}/items/{sku_id}")
def update_cart_item(cart_id: uuid.UUID, sku_id: uuid.UUID, quantity: int = Query(..., ge=0, le=99), guest_token: str = Query(...), db: Session = Depends(get_session)):
    cart = get_guest_cart(db, cart_id, guest_token)
    item = db.execute(
        select(CartItem).where(CartItem.cart_id == cart.id, CartItem.sku_id == sku_id)
    ).scalar_one_or_none()
    if item is None:
        raise HTTPException(status_code=404, detail="Cart item not found")
    if quantity == 0:
        db.delete(item)
    else:
        item.quantity = quantity
    db.commit()
    return {"cart_id": str(cart.id), "sku_id": str(sku_id), "quantity": quantity}


@router.delete("/carts/{cart_id}/items/{sku_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_cart_item(cart_id: uuid.UUID, sku_id: uuid.UUID, guest_token: str = Query(...), db: Session = Depends(get_session)):
    cart = get_guest_cart(db, cart_id, guest_token)
    item = db.execute(
        select(CartItem).where(CartItem.cart_id == cart.id, CartItem.sku_id == sku_id)
    ).scalar_one_or_none()
    if item is not None:
        db.delete(item)
        db.commit()
    return None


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

        shipping_minor = calculate_shipping_minor(subtotal)
        order_number = f"H2H-{datetime.now(timezone.utc).strftime('%Y%m%d')}-{secrets.token_hex(4).upper()}"
        order = ShopOrder(
            order_number=order_number,
            buyer_user_id=current.user.id,
            status="awaiting_payment",
            payment_status="unpaid",
            currency_code=currency,
            subtotal_minor=subtotal,
            shipping_minor=shipping_minor,
            discount_minor=0,
            total_minor=subtotal + shipping_minor,
            shipping_address_snapshot=payload.shipping_address,
            policy_snapshot={
                "randomness_disclosure_version": "mvp-v1",
                "payment_method": payload.payment_method,
                "payment_mode": "wallet" if payload.payment_method == "wallet" else "awaiting_confirmation",
                "bank_transfer_requires_admin_confirmation": payload.payment_method == "bank_transfer",
                "cod_requires_delivery_confirmation": payload.payment_method == "cod",
            },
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
            "subtotal_minor": order.subtotal_minor, "shipping_minor": order.shipping_minor,
            "total_minor": order.total_minor, "currency_code": order.currency_code,
            "payment_attempt_id": str(attempt.id), "reservation_count": len(reservations),
        }
    except HTTPException:
        db.rollback()
        raise


def _grant_pass_once(db: Session, user_id: uuid.UUID, order_id: uuid.UUID) -> None:
    existing_pass = db.execute(
        select(SessionPass).where(SessionPass.source_order_id == order_id)
    ).scalar_one_or_none()
    if existing_pass is None:
        grant_pass(db, user_id, order_id)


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
    payment_method = (order.policy_snapshot or {}).get("payment_method")
    if payment_method == "cod":
        raise HTTPException(status_code=409, detail="COD orders must be confirmed as due on delivery")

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
                reason="Verified payment",
            ))

        allocate_collector_cards(db, order)
        _grant_pass_once(db, current.user.id, order.id)

    db.commit()
    db.refresh(attempt)
    db.refresh(order)
    return {
        "payment_attempt_id": str(attempt.id), "payment_status": attempt.status,
        "order_id": str(order.id), "order_status": order.status,
    }


@router.post("/orders/{order_id}/confirm-cod")
def confirm_cod_order(order_id: uuid.UUID, current: CurrentUser = Depends(get_current_user), db: Session = Depends(get_session)):
    order = db.execute(select(ShopOrder).where(ShopOrder.id == order_id).with_for_update()).scalar_one_or_none()
    if order is None or order.buyer_user_id != current.user.id:
        raise HTTPException(status_code=404, detail="Order not found")
    payment_method = (order.policy_snapshot or {}).get("payment_method")
    if payment_method != "cod":
        raise HTTPException(status_code=409, detail="Order is not payable by COD")
    if order.status == "confirmed" and order.payment_status == "due_on_delivery":
        return {"order_id": str(order.id), "order_status": order.status, "payment_status": order.payment_status, "idempotent": True}
    if order.status != "awaiting_payment":
        raise HTTPException(status_code=409, detail="Order cannot be confirmed")

    reservations = db.execute(
        select(InventoryReservation).where(
            InventoryReservation.shop_order_id == order.id,
            InventoryReservation.status == "active",
        ).with_for_update()
    ).scalars().all()
    if not reservations:
        raise HTTPException(status_code=409, detail="No active inventory reservation")

    attempt = db.execute(
        select(PaymentAttempt)
        .where(PaymentAttempt.shop_order_id == order.id)
        .order_by(PaymentAttempt.attempt_number.desc())
        .with_for_update()
    ).scalars().first()
    if attempt is None:
        raise HTTPException(status_code=409, detail="Payment attempt not found")

    for reservation in reservations:
        inventory = db.execute(
            select(ShopInventory).where(ShopInventory.sku_id == reservation.sku_id).with_for_update()
        ).scalar_one_or_none()
        if inventory is None or inventory.reserved_qty < reservation.quantity or inventory.on_hand_qty < reservation.quantity:
            raise HTTPException(status_code=409, detail="Invalid inventory reservation")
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
            reason="COD confirmed; collection due on delivery",
        ))

    order.status = "confirmed"
    order.payment_status = "due_on_delivery"
    attempt.status = "pending"
    _grant_pass_once(db, current.user.id, order.id)
    db.commit()
    return {
        "order_id": str(order.id), "order_number": order.order_number,
        "order_status": order.status, "payment_status": order.payment_status,
        "payment_method": payment_method,
    }


@router.post("/orders/{order_id}/pay-wallet")
def pay_blindbox_order_with_wallet(
    order_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_session),
):
    order = db.execute(
        select(ShopOrder).where(ShopOrder.id == order_id).with_for_update()
    ).scalar_one_or_none()
    if order is None or order.buyer_user_id != current.user.id:
        raise HTTPException(status_code=404, detail="Order not found")
    if order.payment_status == "paid" and order.status == "paid":
        return {
            "order_id": str(order.id), "order_number": order.order_number,
            "order_status": order.status, "payment_status": order.payment_status,
            "idempotent": True,
        }
    if order.status != "awaiting_payment":
        raise HTTPException(status_code=409, detail="Order cannot be paid with wallet")

    reservations = db.execute(
        select(InventoryReservation).where(
            InventoryReservation.shop_order_id == order.id,
            InventoryReservation.status == "active",
        ).with_for_update()
    ).scalars().all()
    if not reservations:
        raise HTTPException(status_code=409, detail="No active inventory reservation")

    debit(
        db,
        current.user.id,
        order.total_minor,
        transaction_type="purchase",
        description=f"Thanh toán đơn Blindbox {order.order_number}",
        reference_type="shop_order",
        reference_id=order.id,
    )

    for reservation in reservations:
        inventory = db.execute(
            select(ShopInventory).where(ShopInventory.sku_id == reservation.sku_id).with_for_update()
        ).scalar_one_or_none()
        if inventory is None or inventory.reserved_qty < reservation.quantity or inventory.on_hand_qty < reservation.quantity:
            raise HTTPException(status_code=409, detail="Invalid inventory reservation")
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
            reason="Paid with H2H wallet",
        ))

    attempt = db.execute(
        select(PaymentAttempt)
        .where(PaymentAttempt.shop_order_id == order.id)
        .order_by(PaymentAttempt.attempt_number.desc())
        .with_for_update()
    ).scalars().first()
    if attempt is not None:
        attempt.status = "succeeded"
        attempt.confirmed_at = datetime.now(timezone.utc)
    order.status = "paid"
    order.payment_status = "paid"

    allocate_collector_cards(db, order)
    _grant_pass_once(db, current.user.id, order.id)

    db.commit()
    return {
        "order_id": str(order.id), "order_number": order.order_number,
        "order_status": order.status, "payment_status": order.payment_status,
        "payment_method": "wallet",
    }


def _get_active_collector_card_set(db: Session) -> CollectorCardSet | None:
    """Return the active collector card set, preferring h2h-lucky-64 then h2h-yugioh-64."""
    for slug in ("h2h-lucky-64", "h2h-yugioh-64"):
        card_set = db.execute(
            select(CollectorCardSet).where(
                CollectorCardSet.slug == slug,
                CollectorCardSet.status == "active",
            )
        ).scalar_one_or_none()
        if card_set is not None:
            return card_set
    return db.execute(
        select(CollectorCardSet)
        .where(CollectorCardSet.status == "active")
        .order_by(CollectorCardSet.created_at.desc())
        .limit(1)
    ).scalar_one_or_none()


@router.get("/cards/collection", summary="List current buyer collector card collection")
def list_collector_collection(current: CurrentUser = Depends(get_current_user), db: Session = Depends(get_session)):
    cards = db.execute(
        select(UserCollectorCard)
        .where(UserCollectorCard.user_id == current.user.id)
        .order_by(UserCollectorCard.acquired_at.desc())
    ).scalars().all()
    output = []
    for owned in cards:
        template = db.get(CollectorCardTemplate, owned.card_template_id)
        if template is None:
            continue
        output.append({
            "id": str(owned.id), "card_number": template.card_number,
            "title": template.title, "wish_message": template.wish_message,
            "rarity": template.rarity,
            "serial_prefix": template.serial_prefix, "artwork_key": template.artwork_key,
            "external_card_id": template.external_card_id, "card_type": template.card_type,
            "frame_type": template.frame_type, "market_rarity": template.market_rarity,
            "set_code": template.set_code, "source_url": template.source_url,
            "acquired_at": owned.acquired_at.isoformat(),
        })
    return {"items": output, "count": len(output)}


@router.get("/cards/catalog", summary="List the 64-card collector catalog")
def list_collector_catalog(db: Session = Depends(get_session)):
    card_set = _get_active_collector_card_set(db)
    if card_set is None:
        return {"items": [], "count": 0}
    templates = db.execute(
        select(CollectorCardTemplate)
        .where(CollectorCardTemplate.card_set_id == card_set.id)
        .order_by(CollectorCardTemplate.card_number)
    ).scalars().all()
    return {"items": [{
        "card_number": card.card_number,
        "title": card.title,
        "wish_message": card.wish_message,
        "rarity": card.rarity,
        "serial_prefix": card.serial_prefix,
        "artwork_key": card.artwork_key,
        "external_card_id": card.external_card_id,
        "card_type": card.card_type,
        "frame_type": card.frame_type,
        "market_rarity": card.market_rarity,
        "set_code": card.set_code,
        "source_url": card.source_url,
    } for card in templates], "count": len(templates)}


def allocate_collector_cards(db: Session, order: ShopOrder) -> int:
    card_set = _get_active_collector_card_set(db)
    if card_set is None:
        return 0

    templates = db.execute(
        select(CollectorCardTemplate).where(CollectorCardTemplate.card_set_id == card_set.id)
    ).scalars().all()
    if not templates:
        return 0

    weighted: list[CollectorCardTemplate] = []
    for template in templates:
        weighted.extend([template] * template.weight_permille)

    order_items = db.execute(
        select(ShopOrderItem).where(ShopOrderItem.shop_order_id == order.id)
    ).scalars().all()

    allocated = 0
    for order_item in order_items:
        for allocation_index in range(1, order_item.quantity + 1):
            existing = db.execute(
                select(CollectorCardAllocation).where(
                    CollectorCardAllocation.shop_order_item_id == order_item.id,
                    CollectorCardAllocation.allocation_index == allocation_index,
                )
            ).scalar_one_or_none()
            if existing is not None:
                continue

            seed_source = f"{order.id}:{order_item.id}:{allocation_index}"
            seed_hash = hashlib.sha256(seed_source.encode()).hexdigest()
            seed_int = int(seed_hash[:16], 16)
            template = weighted[seed_int % len(weighted)]

            allocation = CollectorCardAllocation(
                shop_order_id=order.id,
                shop_order_item_id=order_item.id,
                card_template_id=template.id,
                buyer_user_id=order.buyer_user_id,
                allocation_index=allocation_index,
                random_seed_hash=seed_hash,
            )
            db.add(allocation)
            db.flush()
            db.add(UserCollectorCard(
                user_id=order.buyer_user_id,
                allocation_id=allocation.id,
                card_template_id=template.id,
                rarity=template.rarity,
            ))
            allocated += 1
    return allocated
