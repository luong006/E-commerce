FREE_SHIPPING_THRESHOLD_MINOR = 500_000
STANDARD_SHIPPING_MINOR = 30_000


def calculate_shipping_minor(subtotal_minor: int) -> int:
    if subtotal_minor < 0:
        raise ValueError("subtotal_minor must be non-negative")
    return 0 if subtotal_minor > FREE_SHIPPING_THRESHOLD_MINOR else STANDARD_SHIPPING_MINOR