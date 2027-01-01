import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import type { Snapshot } from '../screen/observe-screen.ts';
import { combineScreens, compileScreen, renderBoard } from '../screen/screen-system.ts';
import { createReview } from '../screen/screen-review.ts';
import { brandReview } from './brand.ts';
import { replayDesigns } from './design-replay.ts';

export function openReview(snapshot: Snapshot, output?: string) {
  const input = compileScreen(snapshot);
  const dir = output ?? join('out', input.fingerprint.slice(0, 16));
  const path = join(dir, 'review.json');
  function read() {
    return existsSync(path) ? readFileSync(path, 'utf8') : '';
  }
  const review = createReview(input);
  const saved = read();
  if (saved) review.restore(saved, true);
  function save() {
    mkdirSync(dir, { recursive: true });
    const data = JSON.stringify(review.snapshot(), null, 2) + '\n';
    for (const [file, content] of [
      [path, data],
      [join(dir, 'approved.css'), review.approvedCSS()],
    ]) {
      const tmp = `${file}.${process.pid}.tmp`;
      writeFileSync(tmp, content);
      renameSync(tmp, file);
    }
    return data;
  }
  return { input, review, dir, read, save };
}

function launch(url: string) {
  const [program, ...args] =
    process.platform === 'win32'
      ? ['rundll32.exe', 'url.dll,FileProtocolHandler', url]
      : [process.platform === 'darwin' ? 'open' : 'xdg-open', url];
  const child = spawn(program, args, { stdio: 'ignore', windowsHide: true });
  child.on('error', () => console.error(`브라우저에서 ${url} 을 열어 주세요.`));
  child.unref();
}

function board(snapshot: Snapshot, output?: string, evidenceDir?:string) {
  const store = openReview(snapshot, output);
  let rendered: Promise<string> | undefined;
  function html() {
    return rendered ??= replayDesigns(snapshot, store.input.inputDesigns, store.input.taskDesigns)
      .then(() => renderBoard(snapshot, store.input, true, evidenceDir).html);
  }
  return { ...store, html };
}
function revision(raw: string) {
  return '"' + createHash('sha256').update(raw).digest('hex') + '"';
}

export function serveReview(
  snapshot: Snapshot | undefined,
  output: string | undefined,
  port: number,
  autoOpen: boolean,
  evidenceDir?: string,
) {
  let session = snapshot ? board(snapshot, output, evidenceDir) : undefined;
  let origin = '';
  const server = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'",
    );
    function send(code: number, body = '', type = 'text/plain') {
      res.writeHead(code, { 'Content-Type': type + '; charset=utf-8' });
      res.end(body);
    }
    if (`http://${req.headers.host}` !== origin) return send(403);
    try {
      if (req.method === 'GET' && req.url === '/')
        return send(
          200,
          session ? await session.html() : brandReview(readFileSync(new URL('./review-open.html', import.meta.url), 'utf8'), true),
          'text/html',
        );
      if (req.method === 'GET' && (req.url === '/fonts/Paperlogy-7Bold.woff2' || req.url === '/fonts/SUITE-Variable.woff2')) {
        const font = readFileSync(new URL(`../../web/public${req.url}`, import.meta.url));
        res.writeHead(200, { 'Content-Type':'font/woff2', 'Cache-Control':'private, max-age=86400' });
        res.end(font);
        return;
      }
      if (req.method === 'GET' && req.url === '/review' && session) {
        const raw = session.read();
        res.setHeader('ETag', revision(raw));
        return send(200, raw || 'null', 'application/json');
      }
      if (!(
        (req.method === 'POST' && req.url === '/snapshot') ||
        (req.method === 'PUT' && req.url === '/review')
      ))
        return send(404);
      if (req.headers.origin !== origin || req.headers['content-type'] !== 'application/json')
        return send(403);
      const chunks: Buffer[] = [];
      let length = 0;
      for await (const chunk of req) {
        length += chunk.length;
        const limit = req.url === '/snapshot' ? 64 : 16;
        if (length > limit * 1024 * 1024) return send(413, `전체 ${limit} MB 이하의 파일을 선택하세요.`);
        chunks.push(chunk);
      }
      const raw = Buffer.concat(chunks, length).toString('utf8');
      if (req.url === '/snapshot') {
        if (session) return send(409, '이미 검토 중인 화면이 있습니다. 새로고침하세요.');
        try {
          const data = JSON.parse(raw);
          session = board(Array.isArray(data) ? combineScreens(data) : data, output);
        } catch (error) {
          if (error instanceof Error && /중복|뷰포트|화면 이름|단일 화면|프로젝트/.test(error.message))
            return send(400, error.message);
          return send(400, '올바른 화면 관찰 JSON을 선택하고 기존 기록과 일치하는지 확인하세요.');
        }
        console.log(`검토 저장 위치: ${session.dir}`);
        return send(204);
      }
      if (!session) return send(404);
      if (req.headers['if-match'] !== revision(session.read()))
        return send(409, '다른 곳에서 검토 기록이 변경됐습니다. 새로고침하세요.');
      try {
        session.review.restore(raw, true);
      } catch {
        return send(400, '이 화면에 맞는 검토 기록이 아닙니다.');
      }
      // Only accept decisions. Recompute CSS from the original snapshot on the server.
      res.setHeader('ETag', revision(session.save()));
      return send(204);
    } catch (error) {
      console.error(error);
      send(500, '검토 파일을 읽거나 저장하지 못했습니다.');
    }
  });
  server.listen(port, '127.0.0.1', () => {
    const address = server.address();
    if (!address || typeof address === 'string') return;
    origin = `http://127.0.0.1:${address.port}`;
    console.log(`검토 보드: ${origin}/  (Ctrl+C 종료)`);
    if (session) console.log(`검토 저장 위치: ${session.dir}`);
    if (autoOpen) launch(origin + '/');
  });
  return server;
}
