"""Emit the JSON snapshot consumed by index.html, without starting a server."""
import json

from inventory import sections
from navigation import navigation


def snapshot(stock):
    return {"navigation": navigation(), "sections": sections(stock)}


if __name__ == "__main__":
    stock = [
        {"sku": "GLOVE-M", "on_hand": 40, "reorder_at": 10},
        {"sku": "TAPE-25", "on_hand": 2, "reorder_at": 10},
        {"sku": "MASK-10", "on_hand": 8, "reorder_at": 12},
    ]
    print(json.dumps(snapshot(stock)))
