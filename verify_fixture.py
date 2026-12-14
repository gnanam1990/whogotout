"""Recompute the synthetic wallet outcomes with Python 3.9+ and no network."""
from collections import Counter
import json
from pathlib import Path


def require(condition, message):
    if not condition:
        raise ValueError(message)


def classify(wallet, cutoff):
    purchased = proceeds = inventory = 0
    last_time = -1
    for event in wallet["events"]:
        elapsed, side, units, gross, fee = event
        require(all(type(n) is int for n in (elapsed, units, gross, fee)), "Use integers")
        require(elapsed > last_time and units > 0 and gross > fee >= 0, "Invalid event")
        require(side in ("buy", "sell"), "Unexpected event type")
        last_time = elapsed
        if elapsed > cutoff:
            continue
        if side == "buy":
            purchased += gross + fee
            inventory += units
        else:
            proceeds += gross - fee
            inventory -= units
        require(inventory >= 0, "Negative inventory")
    require(purchased > 0, "Missing buy")
    if wallet.get("unresolved_reason"):
        return "unresolved"
    if inventory:
        return "open_recovered" if proceeds >= purchased else "open_outstanding"
    if proceeds == purchased:
        return "closed_even"
    return "closed_profit" if proceeds > purchased else "closed_loss"


def main():
    fixture = json.loads(Path(__file__).with_name("demo-fixture.json").read_text(encoding="utf-8"))
    require(fixture["synthetic"] is True, "Only synthetic input is supported")
    wallets = fixture["wallets"]
    require(len(wallets) == len({w["id"] for w in wallets}) == 100, "Expected 100 distinct IDs")
    for checkpoint in fixture["checkpoints"]:
        counts = Counter(classify(w, checkpoint["seconds"]) for w in wallets)
        recovered = counts["closed_profit"] + counts["closed_even"] + counts["open_recovered"]
        require(dict(counts) == checkpoint["states"], f"State mismatch: {counts}")
        require(recovered == checkpoint["recovered"], "Recovery mismatch")
        print(checkpoint["label"], dict(counts), "recovered", recovered)


if __name__ == "__main__":
    main()
