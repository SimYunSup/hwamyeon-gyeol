import {mkdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright';
import example from './ballpark.json' with {type: 'json'};

const directory = join(import.meta.dirname, 'dist', example.id);
const script = execFileSync('bun', ['build', 'ballpark.ts', '--target=browser', '--format=iife'], {
  cwd: import.meta.dirname, encoding: 'utf8',
});
const browser = await chromium.launch();
try {
  const width = 1320;
  const page = await browser.newPage({viewport: {width, height: 900}, locale: 'ko-KR'});
  await page.goto(example.url);
  const original = page.locator('.roughMap');
  await original.waitFor();
  await original.evaluate(async block => {
    await Promise.all(Array.from(block.querySelectorAll('img'), image => image.decode()));
    await document.fonts.ready;
  });
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({width, height});
  const session = await page.context().newCDPSession(page);
  mkdirSync(directory, {recursive: true});
  async function capture(name: string, selector: string) {
    const dimensions = await page.locator(selector).first().evaluate(link => ({
      pageHeight: document.documentElement.scrollHeight,
      linkHeight: link.getBoundingClientRect().height,
    }));
    if (dimensions.pageHeight > height) throw new Error(`Page exceeds ${height}px: ${dimensions.pageHeight}px`);
    const {data} = await session.send('Page.captureScreenshot', {format: 'webp', quality: 95});
    writeFileSync(join(directory, `${name}.webp`), Buffer.from(data, 'base64'));
    console.log(`${name}: ${width}×${height}, booking link ${dimensions.linkHeight}px`);
  }
  await capture('before', '.roughMap td a');
  await page.addScriptTag({content: script});
  await original.evaluate(block => block.replaceWith(document.createElement('gyol-ballpark')));
  await capture('after', 'gyol-ballpark .book');
} finally {
  await browser.close();
}
