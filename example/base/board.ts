import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { sections } from './inventory.ts';
import { navigation } from './navigation.ts';

export function snapshot(stock: Parameters<typeof sections>[0]) {
  return { navigation: navigation(), sections: sections(stock) };
}
if (import.meta.main) {
  const stock = [
    { sku: 'GLOVE-M', on_hand: 40, reorder_at: 10 },
    { sku: 'TAPE-25', on_hand: 2, reorder_at: 10 },
    { sku: 'MASK-10', on_hand: 8, reorder_at: 12 },
  ];
  const data = JSON.stringify(snapshot(stock));
  if (process.argv.includes('--serve')) {
    const page = readFileSync(new URL('./index.html', import.meta.url));
    createServer((request, response) => {
      if (request.url === '/board.json')
        response.writeHead(200, { 'Content-Type': 'application/json' }).end(data);
      else if (request.url === '/')
        response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(page);
      else response.writeHead(404).end();
    }).listen(8000, '127.0.0.1', () => console.log('http://127.0.0.1:8000/'));
  } else console.log(data);
}
