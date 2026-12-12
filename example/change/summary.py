def shortage(item):
    return max(0, item["reorder_at"] - item["on_hand"])


def summary(stock):
    count = units = 0
    for item in stock:
        missing = shortage(item)
        if missing:
            count += 1
            units += missing
    return {"title": "Reorder summary", "columns": ["SKUs below point", "Units to point"], "rows": [[count, units]]}
