from summary import shortage, summary


def sections(stock):
    ordered = sorted(stock, key=lambda item: (-shortage(item), item["sku"]))
    return [{
        "title": "Inventory",
        "columns": ["SKU", "On hand", "Reorder at"],
        "rows": [[item["sku"], item["on_hand"], item["reorder_at"]] for item in ordered],
    }, summary(ordered)]
