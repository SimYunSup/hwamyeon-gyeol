import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {chromium} from 'playwright';
import {harnessDiagram} from './harness-diagram.ts';

test('모바일과 데스크톱에서 단계 제목이 테두리·내용·되돌림 안내와 겹치지 않는다',async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true});
  await page.route('http://localhost/**',route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><html lang="ko">
      <link rel="stylesheet" href="site.css"><link rel="stylesheet" href="landing.css">
      <body class="home"><main>${harnessDiagram}</main></body></html>`});
    return route.fulfill({path:fileURLToPath(new URL(`./public${path}`,import.meta.url))});
  });
  await page.goto('http://localhost/');
  for(const width of [320,390,430,900,901,1440]){
    await page.setViewportSize({width,height:844});
    const result=await page.evaluate(async()=>{
      await document.fonts.ready;
      const diagram=document.querySelector('.workflow>svg')!.getBoundingClientRect();
      const stages=Array.from(document.querySelectorAll('.flow-stage')).filter(g=>g.getBoundingClientRect().width>0);
      const titles=stages.map(stage=>{
        const box=stage.querySelector('rect')!.getBoundingClientRect();
        const title=stage.querySelector('.flow-title')!;
        const text=title.getBoundingClientRect();
        const content=stage.querySelector('.flow-node rect')!.getBoundingClientRect();
        return {label:title.textContent,clear:getComputedStyle(title).stroke==='none' &&
          text.top>box.top && text.bottom<content.top && text.left>box.left && text.right<box.right};
      });
      const notes=Array.from(document.querySelectorAll('.flow-return'),n=>n.getBoundingClientRect()).filter(n=>n.width>0);
      const collision=notes.some(note=>stages.some(stage=>{
        const title=stage.querySelector('.flow-title')!.getBoundingClientRect();
        return note.top<title.bottom && note.bottom>title.top && note.left<title.right && note.right>title.left;
      }));
      return {titles,notes:notes.length,collision,clipped:diagram.left<0||diagram.right>innerWidth};
    });
    assert.equal(result.titles.length,5);
    assert.equal(result.notes,2);
    assert.equal(result.collision||result.clipped,false,`${width}px`);
    for(const title of result.titles)assert(title.clear,`${width}px: ${title.label}`);
  }
});
