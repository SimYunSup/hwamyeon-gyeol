#!/usr/bin/env node
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import type { Page } from 'playwright';
import { observeScreen } from './observe-screen.ts';
import { transitionTargets } from './transition-targets.ts';
import { withAdsHidden } from './capture-ads.ts';
import type { Box, Snapshot } from './observe-screen.ts';

export const captureSettings = {
  viewport: { width: 1365, height: 900 },
  deviceScaleFactor: 1,
  locale: 'ko-KR',
  reducedMotion: 'reduce',
} as const;

// Capture in a new, logged-out browser. The full page is never saved to disk.
export async function captureScreen(url: string, channel?: string, labels = false, hideAds = false): Promise<Snapshot> {
  if (!['http:', 'https:'].includes(new URL(url).protocol)) throw Error('HTTP 또는 HTTPS 주소가 필요합니다.');
  const browser = await chromium.launch({ channel });
  try {
    const page = await browser.newPage(captureSettings);
    const response = await page.goto(url, { waitUntil: 'load', timeout: 45000 });
    if (!response?.ok()) throw Error(`페이지 로드 실패: ${response?.status()}`);
    return await capturePage(page, labels, hideAds);
  } finally {
    await browser.close();
  }
}

// The caller owns the page, including any navigation or consent choices.
export async function capturePage(page: Page, labels = false, hideAds = false): Promise<Snapshot> {
  if (!hideAds) return collect(page, labels);
  return withAdsHidden(page, async (count) => {
    const snapshot = await collect(page, labels);
    snapshot.adExclusions = [count];
    return snapshot;
  });
}

async function measureFrame(page: Page, labels: boolean) {
  const dimensions = () => {
    const root = document.scrollingElement ?? document.documentElement;
    return [root.scrollWidth, root.scrollHeight];
  };
  const observation = `(${observeScreen.toString()})(${!!labels},true)`;
  const measure = async () => {
    await page.evaluate(async () => {
      window.scrollTo(0, 0);
      await document.fonts.ready;
    });
    const [width, height] = await page.evaluate(dimensions);
    const snapshot = await page.evaluate<Snapshot>(observation);
    snapshot.transitionTargets = await page.evaluate(transitionTargets);
    const shot = await page.screenshot({ fullPage: true, scale: 'css', type: 'png', animations: 'disabled' });
    const [afterWidth, afterHeight] = await page.evaluate(dimensions);
    if (width === afterWidth && height === afterHeight) return { snapshot, shot };
  };
  // A late iframe resize can displace every crop below it. Discard the entire
  // mismatched pair, not just the image, and fail if the layout keeps moving.
  const frame = await measure() ?? await measure();
  if (!frame) throw Error('촬영 중 문서 크기가 계속 바뀌었습니다. 화면이 안정된 뒤 수집하세요.');
  return frame;
}

async function collect(page: Page, labels: boolean): Promise<Snapshot> {
  const { snapshot, shot } = await measureFrame(page, labels);
  const entries = [...snapshot.groups, ...snapshot.variants, ...(snapshot.pieces ?? [])].filter(
    (v): v is typeof v & { box: Box } => !!v.box,
  );
  if (!entries.length) throw Error('화면에서 캡처할 영역을 찾지 못했습니다.');
  // A semantic observation and its layout/leaf can share exactly the same crop.
  const regions = new Map<string, {box:Box; targets:typeof entries}>();
  for(const entry of entries){
    const key=entry.box.join(',');
    const region=regions.get(key);
    if(region)region.targets.push(entry);
    else regions.set(key,{box:entry.box,targets:[entry]});
  }
  const unique=[...regions.values()];
  // Crop on a separate blank page; no image data is sent into the source document.
  const canvasPage = await (page.context().browser() ?? page.context()).newPage();
  try {
    const crops = await canvasPage.evaluate(
      async ({ png, boxes }) => {
        const image = new Image();
        image.src = `data:image/png;base64,${png}`;
        await image.decode();
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d',{willReadFrequently:true})!;
        return boxes.map(({box:[x, y, w, h],expectText}) => {
          if (x < 0 || y < 0 || x + w > image.naturalWidth || y + h > image.naturalHeight) return null;
          const scale = Math.min(1, 1440 / w, 1200 / h);
          canvas.width = Math.max(1, Math.round(w * scale));
          canvas.height = Math.max(1, Math.round(h * scale));
          ctx.drawImage(image, x, y, w, h, 0, 0, canvas.width, canvas.height);
          // Delayed layout can leave only the background under an offscreen text
          // node. Retain the measurement, but never claim an empty crop is a label.
          if(expectText){
            const pixels=new Uint32Array(ctx.getImageData(0,0,canvas.width,canvas.height).data.buffer);
            if(pixels.every(value=>value===pixels[0]))return null;
          }
          return canvas.toDataURL('image/webp', 0.95);
        });
      },
      { png: shot.toString('base64'), boxes: unique.map(({box,targets})=>({
        box,expectText:box[1]>=snapshot.viewport[1]&&targets.every(target=>
          'role' in target&&['heading','text','label','tab','menuitem'].includes(target.role)),
      })) },
    );
    crops.forEach((image, index) => {
      if (image) for(const target of unique[index].targets)target.image = image;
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
      options: { channel: { type: 'string' }, labels: { type: 'boolean' }, project: { type: 'string' }, 'hide-ads': {type:'boolean'} },
    });
    if (positionals.length !== 2)
      throw Error(
        'node src/screen/capture-screen.ts URL SNAPSHOT.json [--channel chrome|msedge] [--labels] [--project NAME] [--hide-ads]',
      );
    const [url, path] = positionals;
    const data = await captureScreen(url, values.channel, values.labels, values['hide-ads']);
    if (data.adExclusions) console.log(`광고 영역 ${data.adExclusions[0]}개 제외`);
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
