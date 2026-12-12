def sections(stock):
    return [{
        "title": "Inventory",
        "columns": ["SKU", "On hand", "Reorder at"],
        "rows": [[item["sku"], item["on_hand"], item["reorder_at"]] for item in stock],
    }]
