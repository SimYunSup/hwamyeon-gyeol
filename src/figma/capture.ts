// Run with the requested Web copy active in Figma Desktop. Read-only MCP calls.
import fs from 'node:fs';
import { join } from 'node:path';
import { outerScreens } from './figma-metadata.ts';
export async function captureFigma([directory, source, ...requested]: string[]) {
  if (!directory || !source)
    throw Error('usage: hwamyeon-gyeol figma capture DIRECTORY FIGMA_PAGE_URL [--plan | NODE_ID ...]');
  const reference = new URL(source);
  const fileKey = /^\/(?:design|file)\/([^/]+)/.exec(reference.pathname)?.[1];
  const page = reference.searchParams.get('node-id')?.replace('-', ':');
  if (!fileKey || !page || !/^\d+:\d+$/.test(page)) throw Error('Expected a design URL with a page node-id');
  const indexPath = join(directory, 'index.json');
  type Frame = {
    id: string;
    name: string;
    width: number;
    height: number;
    status: 'captured' | 'failed' | 'pending';
    path?: string;
    error?: string;
  };
  type Content = { type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string };
  const url = 'http://127.0.0.1:3845/mcp',
    headers: Record<string, string> = {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
    };
  let id = 0;
  async function rpc(method: string, params: object): Promise<unknown> {
    const r = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }),
      signal: AbortSignal.timeout(60000),
    });
    if (!r.ok) throw Error(`HTTP ${r.status}`);
    const session = r.headers.get('mcp-session-id');
    if (session) headers['mcp-session-id'] = session;
    const raw = (await r.text()).trim();
    const payload = raw.startsWith('{')
      ? raw
      : raw
          .split('\n')
          .find((l) => l.startsWith('data:'))
          ?.slice(5);
    if (!payload) throw Error('Missing MCP response');
    const msg = JSON.parse(payload);
    if (msg.error) throw Error(msg.error.message);
    return msg.result;
  }
  const signature = Buffer.from('89504e470d0a1a0a', 'hex');
  const metadata = fs.readFileSync(join(directory, 'metadata.txt'), 'utf8');
  const inventory = outerScreens(metadata, 1024, 600);
  const prior: { fileKey: string; page: string; frames: Frame[] } = JSON.parse(
    fs.readFileSync(indexPath, 'utf8'),
  );
  if (inventory.pageId !== page || prior.fileKey !== fileKey || prior.page !== page)
    throw Error('snapshot and capture index disagree');
  const previous = new Map(prior.frames.map((f) => [f.id, f]));
  function imageExists(path: string) {
    if (!fs.existsSync(path)) return false;
    const fd = fs.openSync(path, 'r');
    try {
      const header = Buffer.alloc(8);
      return fs.readSync(fd, header, 0, 8, 0) === 8 && header.equals(signature);
    } finally {
      fs.closeSync(fd);
    }
  }
  const frames = inventory.screens.map<Frame>(({ id, name, width, height }) => {
    const f = previous.get(id),
      path = `screens/${id.replace(':', '-')}.png`;
    if (f?.status === 'captured' && f.path === path && imageExists(join(directory, path)))
      return { ...f, name, width, height };
    return {
      id,
      name,
      width,
      height,
      status: f?.status === 'failed' ? 'failed' : 'pending',
      ...(f?.status === 'failed' ? { error: f.error } : {}),
    };
  });
  if (!requested.length || requested[0] === '--plan') {
    console.log(
      JSON.stringify(
        {
          page,
          scope: 'offline; file presence, not current design fidelity',
          counts: frames.reduce<Record<string, number>>(
            (s, f) => ((s[f.status] = (s[f.status] || 0) + 1), s),
            {},
          ),
          remaining: frames.filter((f) => f.status !== 'captured'),
        },
        null,
        2,
      ),
    );
  } else {
    const ids = new Set(requested),
      targets = frames.filter((f) => ids.has(f.id));
    if (targets.length !== ids.size) throw Error('unknown screen ID; inspect --plan');
    const missing = targets.filter((f) => f.status !== 'captured');
    if (missing.length) {
      await rpc('initialize', {
        protocolVersion: '2025-03-26',
        capabilities: {},
        clientInfo: { name: 'hwamyeon-gyeol', version: '1' },
      });
      await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
      });
      const call = async (name: string, args: { nodeId: string }) => {
        const result = (await rpc('tools/call', { name, arguments: args })) as { content: Content[] };
        return result.content;
      };
      const live = (await call('get_metadata', { nodeId: page }))
        .map((c) => (c.type === 'text' ? c.text : ''))
        .join('\n');
      if (
        !live.includes('</canvas>') ||
        live.slice(0, live.indexOf('</canvas>')) !== metadata.slice(0, metadata.indexOf('</canvas>'))
      )
        throw Error('active canvas differs from saved snapshot; no images captured');
      fs.mkdirSync(join(directory, 'screens'), { recursive: true });
      for (const f of missing) {
        try {
          const result = await call('get_screenshot', { nodeId: f.id });
          const img = result.find((c) => c.type === 'image');
          if (!img)
            throw Error(
              result
                .map((c) => (c.type === 'text' ? c.text : ''))
                .join(' ')
                .slice(0, 350) || 'no image',
            );
          const b = Buffer.from(img.data, 'base64');
          if (!b.subarray(0, 8).equals(signature)) throw Error(`unexpected ${img.mimeType}`);
          const path = `screens/${f.id.replace(':', '-')}.png`;
          fs.writeFileSync(join(directory, path), b);
          delete f.error;
          Object.assign(f, { status: 'captured', path });
        } catch (e) {
          Object.assign(f, { status: 'failed', error: e instanceof Error ? e.message : String(e) });
          process.exitCode = 1;
        }
        fs.writeFileSync(`${indexPath}.tmp`, JSON.stringify({ ...prior, frames }, null, 2));
        fs.renameSync(`${indexPath}.tmp`, indexPath);
        if (process.exitCode) break;
      }
    }
    console.log(JSON.stringify(targets, null, 2));
  }
}
