import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { snapshot } from './board.ts';
const item = (sku: string, on_hand: number, reorder_at: number) => ({ sku, on_hand, reorder_at });
test('Navigation: links and destinations', () => {
  const links = snapshot([]).navigation;
  assert.deepEqual(links, [
    { label: 'Inventory', href: '#inventory' },
    { label: 'Stock policy', href: '#policy' },
  ]);
  const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
  const ids = [...html.matchAll(/<section\b[^>]*\bid=["']([^"']+)["']/gi)].map((match) => match[1]);
  for (const link of links) assert(ids.includes(link.href.slice(1)));
});
test('InventoryOrder: descending shortage then SKU', () => {
  const stock = [item('Z', 4, 6), item('N', 10, 5), item('A', 0, 2), item('Q', 1, 8)];
  assert.deepEqual(snapshot(stock).sections[0], {
    title: 'Inventory',
    columns: ['SKU', 'On hand', 'Reorder at'],
    rows: [
      ['Q', 1, 8],
      ['A', 0, 2],
      ['Z', 4, 6],
      ['N', 10, 5],
    ],
  });
});
test('ReorderSummary: exclude surplus and equal threshold', () => {
  const stock = [item('LOW', 1, 8), item('LOW2', 2, 4), item('EVEN', 5, 5), item('HIGH', 20, 4)];
  assert.deepEqual(snapshot(stock).sections.slice(1), [
    { title: 'Reorder summary', columns: ['SKUs below point', 'Units to point'], rows: [[2, 9]] },
  ]);
});
test('ReorderSummary: empty stock', () => {
  assert.deepEqual(snapshot([]).sections[1].rows, [[0, 0]]);
});
