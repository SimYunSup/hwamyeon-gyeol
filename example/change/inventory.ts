import { shortage, summary, type Item } from './summary.ts';
export function sections(stock: Item[]) {
  const ordered = stock.toSorted(
    (a, b) => shortage(b) - shortage(a) || (a.sku < b.sku ? -1 : a.sku > b.sku ? 1 : 0),
  );
  return [
    {
      title: 'Inventory',
      columns: ['SKU', 'On hand', 'Reorder at'],
      rows: ordered.map((item) => [item.sku, item.on_hand, item.reorder_at]),
    },
    summary(stock),
  ];
}
