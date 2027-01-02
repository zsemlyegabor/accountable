from decimal import ROUND_HALF_UP, Decimal


def weighted_cents(value_cents: int, probability: int) -> int:
    if value_cents < 0 or not 0 <= probability <= 100:
        raise ValueError("Invalid value or probability")
    return int(
        (Decimal(value_cents) * probability / 100).quantize(
            Decimal(1), rounding=ROUND_HALF_UP
        )
    )
