import {execFileSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {chromium, type Page} from 'playwright';

process.chdir(import.meta.dirname+'/../..');
const output = 'dist/coffee';
const viewport = {width:1440, height:2280};
const afterOnly = process.argv.includes('--after-only');
const browser = await chromium.launch();

async function capture(page:Page, phase:'before'|'after') {
  const original = phase === 'before';
  const rows = page.locator(original ? '#productListArea .dnw-product-list-item' : 'gyol-coffee article');
  const product = rows.filter({has:page.locator('a[href*="pcode=3924195&"]')}).first();
  const title = product.locator(original ? '.dnw-product-info a[href*="pcode=3924195&"]' : 'h3 a').first();
  await title.waitFor();
  await page.evaluate(async () => {await document.fonts.ready});
  await page.locator('img').evaluateAll(images => Promise.all(images.map(image => {
    if (image.getBoundingClientRect().top < innerHeight && image.clientWidth) return (image as HTMLImageElement).decode();
  })));
  const offer = product.locator(original ? '.dnw-product-price li' : 'tbody tr').first();
  const compare = offer.locator('label');
  const measure = (el:Element) => {
    const {top,width,height} = el.getBoundingClientRect();
    return {top:Math.round(top), width:Math.round(width), height:Math.round(height), font:getComputedStyle(el).fontSize};
  };
  console.log(phase, await title.innerText(), {
    product:await product.evaluate(measure), title:await title.evaluate(measure),
    offer:await offer.evaluate(measure), compare:await compare.evaluate(measure),
    prices:await product.locator(original ? '.dnw-product-price' : 'gyol-coffee-offers table').innerText(),
  });
  const png = await page.screenshot({animations:'disabled', scale:'css'});
  const encoded = await page.evaluate(async ({src,width,height}) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    if (img.width !== width || img.height !== height) throw Error('화면 크기를 확인하세요.');
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d')!.drawImage(img,0,0);
    return canvas.toDataURL('image/webp',.94).split(',')[1];
  }, {...viewport,src:'data:image/png;base64,'+png.toString('base64')});
  writeFileSync(join(output,phase+'.webp'),Buffer.from(encoded,'base64'));
}

try {
  mkdirSync(output,{recursive:true});
  if (!afterOnly) {
    const source = await chromium.launch({channel:'chrome',headless:false});
    try {
    const page = await source.newPage({viewport, locale:'ko-KR'});
    const response = await page.goto('https://prod.danawa.com/list/?cate=1623162');
    if (!response?.ok()) throw Error(`다나와 목록을 열 수 없습니다: ${response?.status()}`);
    // The initial HTML includes products but not the filters or unit prices.
    await page.getByText('201개입~',{exact:true}).first().waitFor();
    await page.locator('#productListArea').getByText('단위환산 최저가순',{exact:true}).waitFor();
    await page.locator('.dnw-product-price').getByText(/원\s*\/\s*1개입/).first().waitFor();
    await capture(page,'before');
    } finally {await source.close()}
  }
  const temp = mkdtempSync('dist/coffee-');
  try {
    execFileSync('bun',['build','cases/danawa/danawa-coffee.ts','--target=browser','--format=iife','--loader','.css:text',`--outdir=${temp}`]);
    const page = await browser.newPage({viewport, locale:'ko-KR', offline:true});
    await page.setContent('<!doctype html><html lang="ko"><body style="margin:0;padding:16px"><gyol-coffee></gyol-coffee></body></html>');
    await page.addScriptTag({path:join(temp,'danawa-coffee.js')});
    await capture(page,'after');
  } finally {rmSync(temp,{recursive:true,force:true})}
} finally {await browser.close()}
