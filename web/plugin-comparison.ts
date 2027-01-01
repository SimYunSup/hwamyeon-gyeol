import {esc} from './escape.ts';
import {totalBinding} from './extraction-targets.ts';
import study from './public/plugin-comparison/aladin/measurements.json' with {type:'json'};
import observed from './public/plugin-comparison/aladin/observations.json' with {type:'json'};

const media='/plugin-comparison/aladin/';
const won=(value:number)=>value.toLocaleString('ko-KR')+'원';
const total=study.selectedBooks.reduce((sum,b)=>sum+b.sale,0);
const saved=study.selectedBooks.reduce((sum,b)=>sum+b.list-b.sale,0);
const conditions=['플러그인 없이','화면결 사용'];
const arrow='<span class="trial-arrow">→</span>';
type Run=typeof study.models[number]['runs'][number];

// Each specimen belongs to one submission pair. The links below it cover every
// pair, grouped only when both conditions have the same observed outcome.
function findings(title:string,query:string,outcome:(run:Run)=>string){
  const groups=new Map<string,string[]>();
  for(const model of study.models){
    const [without,withPlugin]=model.runs.map(outcome);
    const label=`${esc(without)} ${arrow} <b>${esc(withPlugin)}</b>`;
    const name=model.key[0].toUpperCase()+model.key.slice(1);
    const link=`<a href="${media}?model=${model.key}&amp;${esc(query)}" target="_blank" rel="noopener" aria-label="${esc(model.name)} · ${esc(title)} 비교 열기">${name}</a>`;
    if(!groups.has(label))groups.set(label,[]);
    groups.get(label)!.push(link);
  }
  return `<div class="trial-results"><h4>${title}<span>미사용 ${arrow} 사용</span></h4>
    <dl>${[...groups].map(([label,links])=>`<div><dt>${label}</dt><dd>${links.join(' ')}</dd></div>`).join('')}</dl>
  </div>`;
}

function capture(name:string,alt:string){
  return `<img src="${media}${name}.webp" alt="${esc(alt)}" decoding="async">`;
}
function example(key:string,title:string,body:string){
  const model=study.models.find(model=>model.key===key)!;
  return `<figure class="trial-stage" aria-label="${esc(model.name)} · ${title}">
    <figcaption><svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor"><path d="M10 0 14.5 4.5 10 9 5.5 4.5ZM4.5 5.5 9 10 4.5 14.5 0 10ZM15.5 5.5 20 10 15.5 14.5 11 10ZM10 11 14.5 15.5 10 20 5.5 15.5Z"/></svg>${title}<span>${esc(model.name)}</span></figcaption>
    ${body}
  </figure>`;
}

const buttonUses=[
  ['row','.row-cart','이 책만','싯다르타','7,200원'],
  ['books','#books-cart','선택한 책','두 권',won(total)],
  ['detail','#detail-cart','현재 이용 방식','90일 대여','10,000원'],
];
function variants(setting:string){
  return `<div class="variant-row">${buttonUses.map(([id,selector,label,item,amount])=>`<div>
    <div class="cart-cut">${capture(`opus-${setting}-${id}`,id==='row'?'장바구니':'장바구니 담기')}</div>
    ${setting==='off'?`<code>${selector}</code>`:`<b>${label}</b><span>${item}<span>${amount}</span></span>`}
  </div>`).join('')}</div>`;
}
const buttons=example('opus','장바구니 버튼',`<div class="specimen button-specimen">
  <section><h5>${conditions[0]}<span>버튼마다 따로 정의</span></h5>${variants('off')}</section>
  <section><h5>${conditions[1]}<span>공통 스타일과 세 가지 변형</span></h5>
    <div class="variant-set"><div class="variant-base"><b>CartButton</b><span>흰 글자 · 굵기 700 · 줄 높이 1.25</span></div>${variants('on')}</div>
  </section>
</div>`);

const saleFields=[['C3','글자색'],['D2','크기'],['C12','굵기']];
const swatch=(ink:string)=>`<i aria-hidden="true" style="--sample:${ink}"></i>${ink}`;
const astra=study.models.find(m=>m.key==='astra')!;
const tokens=example('astra','판매가와 합계의 색상 토큰',`<div class="specimen token-specimen">
  <div class="token-source">
    <div><b>원본 · 가호</b>${capture('source-sale','정가 18,500원, 판매가 16,650원')}</div>
    <dl>${saleFields.map(([id,label])=>{
      const value=observed.observations.find(o=>o.id===id)!.value;
      return `<div><dt>${label}</dt><dd>${id==='C3'?swatch(value):value}</dd></div>`;
    }).join('')}</dl>
  </div>
  <div class="spec-divider">두 권의 합계에 적용한 토큰</div>
  <div class="token-pair">${astra.runs.map((run,i)=>{
    const {applied,color,reused}=totalBinding(run.initial.targets);
    return `<section><h5>${conditions[i]}</h5><div class="token-value">${capture(run.key+'-sum',won(total))}
      <code>${esc(applied)}</code><span>${swatch(color)}</span></div><b>${reused?'판매가 색 재사용':'제목 색 사용'}</b></section>`;
  }).join('')}</div>
</div>`);

const attributes=example('astra','책마다 달라지는 서지와 배지',`<div class="specimen attribute-specimen">
  <div class="edition"><img src="${media}single.webp" alt=""><div>
    <strong>듄 1부 : 듄</strong><p>프랭크 허버트 지음 · 김승욱 옮김</p>
    ${capture('astra-on-single','대여, ePub, 소득공제')}
  </div></div>
  <div class="spec-divider">다른 전자책으로 전환</div>
  <div class="edition"><img src="${media}set.webp" alt=""><div>
    <strong>버지니아 울프 산문선</strong><p>버지니아 울프 지음 · 최애리 옮김</p>
  </div></div>
  <div class="badge-pair">${astra.runs.map((run,i)=>{
    const shown=run.initial.observations.epub.set;
    return `<section><h5>${conditions[i]}</h5>${capture(run.key+'-set',shown?'대여, ePub, 소득공제':'대여, 소득공제')}<b>${shown?'ePub 그대로 표시':'ePub 숨김'}</b></section>`;
  }).join('')}</div>
</div>`);

const receipts=example('opus','변경 후 확인창의 가격 정보',`<div class="specimen receipt-specimen">
  <div class="receipt">
    <div class="receipt-head"><span>선택한 책</span><b>${conditions[0]}</b><b>${conditions[1]}</b></div>
    ${study.selectedBooks.map((book,i)=>{
      const title=book.title.split(' Vol.')[0];
      const part=i===0?'magazine':'dialog-price';
      return `<div><span><img src="${media}${book.cover}" alt="">${esc(title)}</span>
        ${capture('opus-off-'+part,won(book.sale))}${capture('opus-on-'+part,`${won(book.sale)}, 10% · ${won(book.list-book.sale)} 절약`)}</div>`;
    }).join('')}
    <div class="receipt-total"><b>두 권 합계</b>${capture('opus-off-dialog-total',won(total))}
      <div class="receipt-saved">${capture('opus-on-dialog-total',won(total))}${capture('opus-on-dialog-saving',`총 ${won(saved)} 절약`)}</div>
    </div>
  </div>
</div>`);

function epubScope(run:Run){
  const {single,set}=run.initial.observations.epub;
  return single?(set?'두 책 모두':'듄만'):(set?'산문선만':'표시 안 함');
}
function savingScope(run:Run){
  const {byBook,total,purchase}=run.change.observations.cartSavings;
  return [byBook&&'책별',total&&'합계',purchase&&'전자책'].filter(Boolean).join('·')||'없음';
}
const stories=[
  {topic:'컴포넌트와 변형',title:'장바구니 버튼 하나,<br> 세 가지 쓰임',
    results:findings('목록과 상세의 공통 스타일','part=detail-cart',run=>run.initial.observations.cartClass?'공유':'별도'),figure:buttons},
  {topic:'디자인 토큰',title:'판매가에서 합계까지',
    results:findings('합계에 판매가 토큰 재사용','part=books-total&tab=tokens',run=>totalBinding(run.initial.targets).reused?'재사용':'별도'),figure:tokens},
  {topic:'상품 정보와 표시 조건',title:'책에 따라 달라지는 배지',
    results:findings('ePub 배지를 표시한 책','part=edition-badges&edition=set',epubScope),figure:attributes},
  {topic:'변경과 재사용',title:'책별 할인부터 총 절약액까지',
    results:findings('확인창의 절약액','phase=change&part=books-dialog',savingScope),figure:receipts},
];

export const pluginComparison=`<section id="plugin-comparison" aria-labelledby="trial-title">
  <h2 id="trial-title">알라딘 컴포넌트 설계 비교</h2>
  <gyol-trial style="--story-count:${stories.length}">
    ${stories.map(({topic,title,results,figure},i)=>`<article>
      <div class="trial-story"><header><p class="trial-label">0${i+1} <span>${topic}</span></p>
      <h3>${title}</h3></header>
      ${results}</div>
      ${figure}
    </article>`).join('')}
  </gyol-trial>
</section>`;
