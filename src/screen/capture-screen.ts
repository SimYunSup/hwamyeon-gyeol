#!/usr/bin/env node
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import type { Page } from 'playwright';
import { observeScreen } from './observe-screen.ts';
import type { Box, Snapshot } from './observe-screen.ts';

// Capture in a new, logged-out browser. The full page is never saved to disk.
export async function captureScreen(url: string, channel?: string, labels = false): Promise<Snapshot> {
  if (!['http:', 'https:'].includes(new URL(url).protocol)) throw Error('HTTP 또는 HTTPS 주소가 필요합니다.');
  const browser = await chromium.launch({ channel });
  try {
    const page = await browser.newPage({
      viewport: { width: 1365, height: 900 },
      deviceScaleFactor: 1,
      locale: 'ko-KR',
      reducedMotion: 'reduce',
    });
    const response = await page.goto(url, { waitUntil: 'load', timeout: 45000 });
    if (!response?.ok()) throw Error(`페이지 로드 실패: ${response?.status()}`);
    return await capturePage(page, labels);
  } finally {
    await browser.close();
  }
}

// The caller owns the page, including any navigation or consent choices.
export async function capturePage(page: Page, labels = false): Promise<Snapshot> {
  await page.evaluate(async () => {
    window.scrollTo(0, 0);
    await document.fonts.ready;
  });
  const snapshot = await page.evaluate<Snapshot>(`(${observeScreen.toString()})(${!!labels},true)`);
  const entries = [...snapshot.groups, ...snapshot.variants].filter(
    (v): v is typeof v & { box: Box } => !!v.box,
  );
  if (!entries.length) throw Error('화면에서 캡처할 영역을 찾지 못했습니다.');
  const shot = await page.screenshot({ fullPage: true, scale: 'css', type: 'png', animations: 'disabled' });
  // Crop on a separate blank page; no image data is sent into the source document.
  const canvasPage = await (page.context().browser() ?? page.context()).newPage();
  try {
    const crops = await canvasPage.evaluate(
      async ({ png, boxes }) => {
        const image = new Image();
        image.src = `data:image/png;base64,${png}`;
        await image.decode();
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d')!;
        return boxes.map(([x, y, w, h]) => {
          if (x < 0 || y < 0 || x + w > image.naturalWidth || y + h > image.naturalHeight) return null;
          const scale = Math.min(1, 1440 / w, 1200 / h);
          canvas.width = Math.max(1, Math.round(w * scale));
          canvas.height = Math.max(1, Math.round(h * scale));
          ctx.drawImage(image, x, y, w, h, 0, 0, canvas.width, canvas.height);
          return canvas.toDataURL('image/webp', 0.95);
        });
      },
      { png: shot.toString('base64'), boxes: entries.map((e) => e.box) },
    );
    crops.forEach((image, index) => {
      if (image) entries[index].image = image;
    });
    return snapshot;
  } finally {
    await canvasPage.close();
  }
}
if (import.meta.main) {
  try {
    const { values, positionals } = parseArgs({
      allowPositionals: true,
      options: { channel: { type: 'string' }, labels: { type: 'boolean' }, project: { type: 'string' } },
    });
    if (positionals.length !== 2)
      throw Error(
        'node src/screen/capture-screen.ts URL SNAPSHOT.json [--channel chrome|msedge] [--labels] [--project NAME]',
      );
    const [url, path] = positionals;
    const data = await captureScreen(url, values.channel, values.labels);
    if (values.project) data.project = values.project.trim();
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, JSON.stringify(data));
    console.log(
      `그룹 ${data.groups.filter((g) => g.image).length}/${data.groups.length} · 스타일 ${data.variants.filter((v) => v.image).length}/${data.variants.length} · ${path}`,
    );
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 2;
  }
}
