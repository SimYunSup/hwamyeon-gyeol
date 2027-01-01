import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium, type JSHandle, type Page } from 'playwright';
import { includeSliderEvidence, watchSliderInputs } from './slider-observation.ts';
import type { InputProbe } from './input-checks.ts';
import { probeInputs } from './probe-inputs.ts';
import { observeScreen } from './observe-screen.ts';
import { measureAction } from './action-scope.ts';
import { transitionTargets } from './transition-targets.ts';
import { withAdsHidden } from './capture-ads.ts';
import type { Box, Snapshot } from './observe-screen.ts';

export const captureSettings = {
  viewport: { width: 1365, height: 900 },
  deviceScaleFactor: 1,
  locale: 'ko-KR',
  reducedMotion: 'reduce',
} as const;

export function captureViewport(value?: string) {
  if (value === undefined) return captureSettings.viewport;
  const match = /^([1-9]\d{0,3})[x×]([1-9]\d{0,3})$/i.exec(value);
  if (!match || Number(match[1]) > 8192 || Number(match[2]) > 8192)
    throw Error('--viewport에는 390x844처럼 가로와 세로를 각각 1~8192 CSS 픽셀로 지정하세요.');
  return { width:Number(match[1]), height:Number(match[2]) };
}

// Capture in a new, logged-out browser. The full page is never saved to disk.
export async function captureScreen(url: string, channel?: string, labels = false, hideAds = false, viewport?: string): Promise<Snapshot> {
  if (!['http:', 'https:'].includes(new URL(url).protocol)) throw Error('HTTP 또는 HTTPS 주소가 필요합니다.');
  const size = captureViewport(viewport);
  const browser = await chromium.launch({ channel });
  try {
    const page = await browser.newPage({ ...captureSettings, viewport:size });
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

// Survey pages with static contact details must not pass through the screenshot pipeline.
export async function observePage(page: Page, labels = false): Promise<Snapshot> {
  const snapshot = await page.evaluate<Snapshot>(`(${observeScreen})(${!!labels},true,${transitionTargets},${measureAction})`);
  if (!snapshot.variants.length && !snapshot.pieces?.length && !snapshot.domainRegions?.length)
    throw Error('화면에서 캡처할 영역을 찾지 못했습니다.');
  return snapshot;
}

type SliderProbe = JSHandle<ReturnType<typeof watchSliderInputs>>;

/** Opt-in, read-only observation. The caller performs one interaction per step
 * and waits for its effects. Unconfirmed pairs do not augment the snapshot. */
export async function captureSliderFlow(page: Page, exercise: (step: (act: () => Promise<unknown>) => Promise<void>) => Promise<void>) {
  const probe=await page.evaluateHandle(watchSliderInputs);
  try {
    await exercise(async act=>{
      await probe.evaluate(p=>p.begin());
      try {
        await act();
      } finally {
        await probe.evaluate(p=>p.stop());
      }
      await probe.evaluate(p=>p.sample());
    });
    return await collect(page,false,probe);
  } finally {
    await probe.dispose();
  }
}

async function measureFrame(page: Page, labels: boolean, probe?: SliderProbe) {
  const dimensions = () => {
    const root = document.scrollingElement ?? document.documentElement;
    return [root.scrollWidth, root.scrollHeight];
  };
  const measure = async () => {
    await page.evaluate(async () => {
      window.scrollTo(0, 0);
      await document.fonts.ready;
    });
    const [width, height] = await page.evaluate(dimensions);
    const snapshot = await observePage(page, labels);
    if (probe) includeSliderEvidence(snapshot,await probe.evaluate(p=>p.pairs()));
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

// The isolated URL reader owns the network lock and the disposable page.
// The original pixels and geometry must precede any action, including failed ones.
export async function captureProbedPage(page:Page, labels:boolean, sample:InputProbe['sample'], tasks?:InputProbe['tasks']):Promise<Snapshot> {
  const frame=await measureFrame(page,labels);
  await probeInputs(page,frame.snapshot,sample,tasks);
  return cropFrame(page,frame);
}

async function collect(page: Page, labels: boolean, probe?: SliderProbe): Promise<Snapshot> {
  return cropFrame(page,await measureFrame(page,labels,probe));
}

async function cropFrame(page:Page, {snapshot,shot}:Awaited<ReturnType<typeof measureFrame>>):Promise<Snapshot> {
  const entries = [...snapshot.groups, ...snapshot.variants, ...(snapshot.pieces ?? [])].filter(
    (v): v is typeof v & { box: Box } => !!v.box,
  );
  // A semantic observation and its layout/leaf can share exactly the same crop.
  const regions = new Map<string, {box:Box; targets:typeof entries}>();
  for(const entry of entries){
    const key=entry.box.join(',');
    const region=regions.get(key);
    if(region)region.targets.push(entry);
    else regions.set(key,{box:entry.box,targets:[entry]});
  }
  // A distant label, output or help text needs its own crop, not all intervening content.
  function includeRegion(box: Box) {
    if (box[2] * box[3] > snapshot.viewport[0] * snapshot.viewport[1]) return;
    const key = box.join(',');
    if (!regions.has(key)) regions.set(key, { box, targets: [] });
  }
  for (const region of snapshot.domainRegions ?? []) {
    includeRegion(region.box);
    for (const box of region.targets ?? []) includeRegion(box);
    if (region.dayCell) includeRegion(region.dayCell);
  }
  if (!regions.size) return snapshot;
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
      if (!image) return;
      const { box, targets } = unique[index];
      if (targets.length) for (const target of targets) target.image = image;
      else (snapshot.domainCrops ??= []).push({ box, image });
    });
    return snapshot;
  } finally {
    await canvasPage.close();
  }
}

export async function captureCommand(args: string[]) {
  const usage = `hwamyeon-gyeol capture URL --out FILE [--viewport 390x844] [--channel chrome|msedge] [--labels] [--project NAME] [--hide-ads]
hwamyeon-gyeol capture --snippet [--labels]`;
  const { values, positionals } = parseArgs({
    args, allowPositionals: true,
    options: {
      channel: { type: 'string' }, labels: { type: 'boolean' }, project: { type: 'string' },
      'hide-ads': {type:'boolean'}, viewport:{type:'string'}, out:{type:'string'},
      snippet:{type:'boolean'}, help:{type:'boolean', short:'h'},
    },
  });
  if (values.help) return console.log(usage);
  if (values.snippet) {
    if (positionals.length || Object.keys(values).some(k => k !== 'snippet' && k !== 'labels')) throw Error(usage);
    return console.log(`copy(JSON.stringify((${observeScreen})(${!!values.labels},false,undefined,${measureAction})))`);
  }
  const path = values.out;
  if (positionals.length !== 1 || !path?.trim()) throw Error(usage);
  const data = await captureScreen(positionals[0], values.channel, values.labels, values['hide-ads'], values.viewport);
  if (data.adExclusions) console.log(`광고 영역 ${data.adExclusions[0]}개 제외`);
  if (values.project) data.project = values.project.trim();
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(data), {mode:0o600});
  console.log(`그룹 ${data.groups.filter(g=>g.image).length}/${data.groups.length} · 스타일 ${data.variants.filter(v=>v.image).length}/${data.variants.length} · ${path}`);
}
