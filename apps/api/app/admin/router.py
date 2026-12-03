from fastapi import APIRouter, Depends

from app.identity.auth import CurrentUser, require_role

router = APIRouter(prefix="/api/v1", tags=["authorization"])


@router.get("/shop/authorization-check")
def shop_authorization(current: CurrentUser = Depends(require_role("SHOP_OPERATOR", "ADMIN"))):
    return {"authorized": True, "area": "SHOP_OPERATOR", "user_id": str(current.user.id), "roles": current.roles}


@router.get("/moderation/authorization-check")
def moderation_authorization(current: CurrentUser = Depends(require_role("MODERATOR", "ADMIN"))):
    return {"authorized": True, "area": "MODERATOR", "user_id": str(current.user.id), "roles": current.roles}


@router.get("/admin/authorization-check")
def admin_authorization(current: CurrentUser = Depends(require_role("ADMIN"))):
    return {"authorized": True, "area": "ADMIN", "user_id": str(current.user.id), "roles": current.roles}
