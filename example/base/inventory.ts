interface Item {
  sku: string;
  on_hand: number;
  reorder_at: number;
}
export function sections(stock: Item[]) {
  return [
    {
      title: 'Inventory',
      columns: ['SKU', 'On hand', 'Reorder at'],
      rows: stock.map((item) => [item.sku, item.on_hand, item.reorder_at]),
    },
  ];
}
