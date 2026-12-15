import {gallery} from './gallery.ts';
import {catalog} from './catalog.ts';
import {application, requests} from './requests.ts';
import {cases, library} from './library.ts';

export function page(url: URL, records: Parameters<typeof requests>[0]) {
  const selected = url.searchParams.get('case') ?? '';
  const docs = url.pathname === '/components';
  const detail = !docs && cases.some(item => item.id === selected);
  return `<!doctype html>
<html lang="ko"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${docs?'컴포넌트':detail?'사례 상세':'사례 둘러보기'} · 화면결</title>
<meta name="description" content="같은 화면을 바꾸기 전과 후로 비교합니다. 공개 웹사이트의 디자인 시스템 분석을 신청하세요.">
<link rel="stylesheet" href="/site.css"><link rel="stylesheet" href="/${docs?'catalog':'requests'}.css">
<script src="/elements.js" defer></script><script type="module" src="/${docs?'catalog-client':'site'}.js"></script>
${detail ? '<link rel="stylesheet" href="/gallery.css"><link rel="stylesheet" href="/reasons.css"><script type="module" src="/gallery-client.js"></script>' : ''}</head>
<body>
<header class="mast"><div class="bar"><a href="/" class="word"><svg width="30" height="26" viewBox="0 0 32 28" aria-hidden="true"><path fill="currentColor" d="M0 0h9v28H0zM12 0h8v17h-8zM23 0h9v28h-9z"/><path fill="var(--accent)" d="M12 20h8v8h-8z"/></svg>화면결</a>
<nav><a href="/" ${!docs?'aria-current="page"':''}>사례 둘러보기</a><a href="/components" ${docs?'aria-current="page"':''}>컴포넌트</a><a href="/#reports">분석 기록</a>
${docs?'<a class="primary" href="/#request-url">분석 신청</a>':'<button class="primary" id="apply">분석 신청 <span aria-hidden="true">↗</span></button>'}</nav></div></header>
<main>${docs ? catalog(selected) : (detail ? gallery(selected,url.searchParams.get('view')) + application(false) : library(application(true))) + requests(records)}</main>
<footer class="bar"><span>화면결　/　원본 서비스와 제휴하지 않은 독립적인 검토 시안입니다.</span><a href="https://github.com/SimYunSup/hwamyeon-gyeol">GitHub ↗</a></footer>
</body></html>`;
}
