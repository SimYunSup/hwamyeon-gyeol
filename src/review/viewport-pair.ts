import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from 'playwright';

// Inputs are whole viewport captures, not locator screenshots. Keep CSS pixels 1:1.
export async function saveViewportPair(before: Buffer, after: Buffer, dir: string) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ offline: true, deviceScaleFactor: 1 });
    await page.setContent(`<!doctype html><html lang="ko"><meta charset="utf-8"><style>
      body{margin:0;color:#162333;font:600 17px/48px 'Malgun Gothic',sans-serif}
      header{padding-inline:20px;background:#f1f4f7}img{display:block}
    </style><header>기존 화면</header><img alt="원본"><header>디자인 시스템 적용</header><img alt="수정안"></html>`);
    const [source, target] = await page.evaluate(
      async (images) => {
        return Promise.all(
          images.map(async (data, i) => {
            const img = document.images[i];
            img.src = 'data:image/png;base64,' + data;
            await img.decode();
            return { width: img.naturalWidth, height: img.naturalHeight };
          }),
        );
      },
      [before.toString('base64'), after.toString('base64')],
    );
    assert.deepEqual(target, source, '같은 뷰포트로 촬영하세요.');
    assert(!before.equals(after), '적용 전후가 같은 캡처입니다.');
    await page.setViewportSize(source);
    await page.screenshot({ path: join(dir, '02-전환.png'), fullPage: true });
  } finally {
    await browser.close();
  }
}
