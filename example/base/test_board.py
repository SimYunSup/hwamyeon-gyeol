import unittest
from html.parser import HTMLParser
from pathlib import Path

from board import snapshot


def item(sku, on_hand, reorder_at):
    return {"sku": sku, "on_hand": on_hand, "reorder_at": reorder_at}


class SectionIDs(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()

    def handle_starttag(self, tag, attrs):
        if tag == "section":
            self.ids.add(dict(attrs).get("id"))


class Navigation(unittest.TestCase):
    def test_destinations_are_stable_and_present(self):
        links = snapshot([])["navigation"]
        self.assertEqual([(link["label"], link["href"]) for link in links],
                         [("Inventory", "#inventory"), ("Stock policy", "#policy")])
        html = SectionIDs()
        html.feed(Path(__file__).with_name("index.html").read_text(encoding="utf-8"))
        for link in links:
            self.assertIn(link["href"][1:], html.ids)


class InventoryOrder(unittest.TestCase):
    def test_largest_gap_first_then_sku_without_losing_cells(self):
        stock = [item("Z", 4, 6), item("N", 10, 5), item("A", 0, 2), item("Q", 1, 8)]
        inventory = snapshot(stock)["sections"][0]
        self.assertEqual(inventory, {
            "title": "Inventory", "columns": ["SKU", "On hand", "Reorder at"],
            "rows": [["Q", 1, 8], ["A", 0, 2], ["Z", 4, 6], ["N", 10, 5]],
        })


class ReorderSummary(unittest.TestCase):
    def test_excludes_surplus_and_equal_threshold(self):
        stock = [item("LOW", 1, 8), item("LOW2", 2, 4), item("EVEN", 5, 5), item("HIGH", 20, 4)]
        self.assertEqual(snapshot(stock)["sections"][1:], [{
            "title": "Reorder summary", "columns": ["SKUs below point", "Units to point"],
            "rows": [[2, 9]],
        }])

    def test_empty_stock_has_zero_summary(self):
        self.assertEqual(snapshot([])["sections"][1]["rows"], [[0, 0]])
