STAGES = ("New", "Qualified", "Proposal", "Negotiation", "Won", "Lost")
PROBABILITIES = dict(zip(STAGES, (10, 25, 50, 75, 100, 0)))
CLOSED = frozenset(("Won", "Lost"))


def transition(old, new, actual_date, today):
    if old not in PROBABILITIES or new not in PROBABILITIES:
        raise ValueError("Invalid stage")
    if old == new:
        raise ValueError("Transition requires a change of stage")
    if new not in CLOSED:
        actual_date = None
    elif old not in CLOSED:
        actual_date = today
    return PROBABILITIES[new], actual_date
