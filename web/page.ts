import {gallery} from './gallery.ts';
import {catalog} from './catalog.ts';
import {application,requests} from './requests.ts';
import {landing,moreCases} from './landing.ts';
import {cases, library, libraryPage, libraryPath, catalogUrl, catalogForHost, scriptFor, serviceFor, siteNames, type Service} from './library.ts';
import {esc} from './escape.ts';
import {hasAlternatives,modelFor,modelQuery} from './cases/models.ts';
import {review} from './cases/model-reviews.ts';

export function page(url: URL, records: Parameters<typeof requests>[0], service?:Service) {
  const selected = url.searchParams.get('case') ?? '';
  const detail = service ? undefined : cases.find(item => item.id === selected);
  const model=modelFor(service?.screens[0].id??selected,url.searchParams.get('model'));
  const catalogLink = detail||service ? catalogUrl(detail??service!.screens[0],model) : '/components/aladin';
  const scripts:string[]=[];
  const current=libraryPage(url.searchParams.get('page'));
  const home=!service&&!detail&&!url.searchParams.has('page')&&!url.searchParams.has('layout');
  if(home)scripts.push('aladin-specimens');
  if(service){
    const site=siteNames[service.slug];
    if(hasAlternatives(service.screens[0].id)){
      scripts.push(...new Set(service.screens.map(screen=>scriptFor(screen))),`${site}-specimens`);
    }else scripts.push(`${site}-${model}-parts`);
  }
  const content=detail&&hasAlternatives(detail.id)?review(detail.id,model):detail;
  const title = service ? `${service.screens[0].name} 컴포넌트` : detail ? `${detail.name} · ${content!.title}` : home?'디자인 시스템 하네스':current===1?'사례 둘러보기':`사례 둘러보기 · ${current}페이지`;
  const description = content?.desc ?? (service ? `${service.screens[0].name}의 컴포넌트와 화면을 직접 조작해 보세요.` : '화면결은 실제 웹사이트를 분석해 서비스에 맞는 디자인 시스템을 제안합니다.');
  const origin = 'https://gyol.ethansup.net';
  const canonical = origin + (detail ? `/?case=${detail.id}${modelQuery(model)}` : service?catalogLink:home?url.pathname:libraryPath(current));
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
<link rel="preload" href="/fonts/Paperlogy-7Bold.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/SUITE-Variable.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/site.css"><link rel="stylesheet" href="/requests.css">
${service?'<link rel="stylesheet" href="/catalog.css"><link rel="stylesheet" href="/token-scales.css"><link rel="stylesheet" href="/button-gallery.css">':''}
${home?'<link rel="stylesheet" href="/landing.css"><script type="module" src="/landing-client.js"></script>':''}
${scripts.map(script=>`<script src="/${script}.js" defer></script>`).join('')}
<script type="module" src="/${service?'catalog-client':'site'}.js"></script>
${detail ? '<link rel="stylesheet" href="/gallery.css">' : ''}
${detail ? '<link rel="stylesheet" href="/reasons.css"><script type="module" src="/gallery-client.js"></script>' : ''}</head>
<body data-service="${service?.slug??''}"${home?' class="home"':service&&url.searchParams.get('desktop')==='1'?' class="desktop-catalog"':''}>
<header class="mast"><div class="bar"><a href="/" class="word"><svg width="30" height="26" viewBox="0 0 32 28" aria-hidden="true"><path fill="currentColor" d="M0 0h9v28H0zM12 0h8v17h-8zM23 0h9v28h-9z"/><path fill="var(--gyol-page-accent)" d="M12 20h8v8h-8z"/></svg>화면결</a>
<nav><a href="${libraryPath(1)}" ${!home&&!service?'aria-current="page"':''}>사례 둘러보기</a><a data-catalog-link href="${catalogLink}" ${service?'aria-current="page"':''}>컴포넌트</a><a href="/#reports">분석 기록</a>
<button class="primary" id="apply" aria-haspopup="dialog">분석 신청 <span aria-hidden="true">↗</span></button></nav></div></header>
<main>${service?catalog(service,model,url.searchParams.get('desktop')==='1'):(detail?gallery(selected,url.searchParams.get('view'),model):home?landing():library(current))+requests(records,catalogForHost)+(home?moreCases():'')}</main>
${application()}
<footer class="bar"><span>화면결　/　원본 서비스와 제휴하지 않은 독립적인 검토 시안입니다.</span>${service||detail?'<a href="https://github.com/SimYunSup/hwamyeon-gyeol">GitHub ↗</a>':''}</footer>
</body></html>`;
}
