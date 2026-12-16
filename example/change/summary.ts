export interface Item {
  sku: string;
  on_hand: number;
  reorder_at: number;
}
export function shortage(item: Item) {
  return Math.max(0, item.reorder_at - item.on_hand);
}
export function summary(stock: Item[]) {
  let count = 0,
    units = 0;
  for (const item of stock) {
    const gap = shortage(item);
    if (gap) {
      count++;
      units += gap;
    }
  }
  return {
    title: 'Reorder summary',
    columns: ['SKUs below point', 'Units to point'],
    rows: [[count, units]],
  };
}
