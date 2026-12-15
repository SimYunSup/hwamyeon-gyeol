import {gallery} from './gallery.ts';
import {catalog} from './catalog.ts';
import {application, requestStarter, requests} from './requests.ts';
import {cases, library, libraryPage, libraryPath, catalogUrl, catalogForHost, scriptFor, serviceFor, type Service} from './library.ts';
import {esc} from './escape.ts';

export function page(url: URL, records: Parameters<typeof requests>[0], service?:Service) {
  const selected = url.searchParams.get('case') ?? '';
  const detail = service ? undefined : cases.find(item => item.id === selected);
  const catalogLink = detail ? catalogUrl(detail) : service ? `/components/${service.slug}` : '/components';
  const scripts = service ? [...new Set(service.screens.map(screen=>scriptFor(screen)))] : [];
  const current=libraryPage(url.searchParams.get('page'));
  const title = service ? `${service.screens[0].name} 컴포넌트` : detail ? `${detail.name} · ${detail.title}` : current===1?'사례 둘러보기':`사례 둘러보기 · ${current}페이지`;
  const description = detail?.desc ?? (service ? `${service.screens[0].name}의 컴포넌트와 화면을 직접 조작해 보세요.` : '실제 웹사이트에서 찾은 디자인 시스템. 화면 전후를 비교하고 서비스별 컴포넌트를 직접 조작해 보세요.');
  const origin = 'https://gyol.ethansup.net';
  const canonical = origin + (detail ? `/?case=${detail.id}` : service?url.pathname:libraryPath(current));
  const share = service ?? (detail && serviceFor(detail));
  const image = `${origin}/og/${share?.slug ?? 'home'}.jpg`;
  return `<!doctype html>
<html lang="ko"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180">
<title>${esc(title)} · 화면결</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}">
<meta property="og:type" content="website"><meta property="og:locale" content="ko_KR">
<meta property="og:site_name" content="화면결"><meta property="og:url" content="${canonical}">
<meta property="og:title" content="화면결 · ${esc(title)}"><meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${image}"><meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="화면결 · ${share ? esc(share.screens[0].name) : '서비스별'} 화면과 디자인 시스템">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${image}">
<link rel="stylesheet" href="/site.css"><link rel="stylesheet" href="/requests.css">
${service?'<link rel="stylesheet" href="/catalog.css">':''}
${scripts.map(script=>`<script src="/${script}.js" defer></script>`).join('')}
<script type="module" src="/${service?'catalog-client':'site'}.js"></script>
${detail ? '<link rel="stylesheet" href="/gallery.css">' : ''}
${detail ? '<link rel="stylesheet" href="/reasons.css"><script type="module" src="/gallery-client.js"></script>' : ''}</head>
<body data-service="${service?.slug??''}"${service&&url.searchParams.get('desktop')==='1'?' class="desktop-catalog"':''}>
<header class="mast"><div class="bar"><a href="/" class="word"><svg width="30" height="26" viewBox="0 0 32 28" aria-hidden="true"><path fill="currentColor" d="M0 0h9v28H0zM12 0h8v17h-8zM23 0h9v28h-9z"/><path fill="var(--accent)" d="M12 20h8v8h-8z"/></svg>화면결</a>
<nav><a href="/" ${!service?'aria-current="page"':''}>사례 둘러보기</a><a href="${catalogLink}" ${service?'aria-current="page"':''}>컴포넌트</a><a href="/#reports">분석 기록</a>
<button class="primary" id="apply" aria-haspopup="dialog">분석 신청 <span aria-hidden="true">↗</span></button></nav></div></header>
<main>${service ? catalog(service) : (detail ? gallery(selected,url.searchParams.get('view')) : library(requestStarter(),current)) + requests(records,catalogForHost)}</main>
${application()}
<footer class="bar"><span>화면결　/　원본 서비스와 제휴하지 않은 독립적인 검토 시안입니다.</span><a href="https://github.com/SimYunSup/hwamyeon-gyeol">GitHub ↗</a></footer>
</body></html>`;
}
