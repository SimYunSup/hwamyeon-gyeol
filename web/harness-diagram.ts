// A schematic of the captured Aladin detail and the public Astra proposal.
// The original is a still. The interaction trace belongs to the proposal.
const ink = 'var(--gyol-ink)';
const muted = 'var(--gyol-muted)';
const rule = 'var(--gyol-line)';
const paper = 'var(--gyol-paper)';
const selected = 'var(--flow-selected)';
const tint = 'var(--flow-tint)';
const rent = {name:'90일 대여', amount:'10,000원', benefit:'8,500원', button:'바로대여'};
const buy = {name:'구매', amount:'18,000원', benefit:'15,300원', button:'바로구매'};

function text(x: number, y: number, label: string, size = 18, weight = 500, color = ink, anchor = 'start') {
  return `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="${anchor}">${label}</text>`;
}
function line(d: string, color = rule, width = 1.5) {
  return `<path d="${d}" stroke="${color}" stroke-width="${width}" fill="none"/>`;
}
function arrow(d: string, backTo?: 'original' | 'design') {
  return `<path d="${d}" fill="none" stroke="${ink}" stroke-width="1.7" stroke-linejoin="round" marker-end="url(#flow-tip)"${backTo ? ` data-return="${backTo}" stroke-dasharray="5 4"` : ''}/>`;
}
function panel(letter: string, title: string, x: number, y: number, width: number, body: string, finding: string) {
  return `<g class="flow-panel" transform="translate(${x} ${y})">
    ${text(0, 27, letter, 28, 800)}${text(32, 27, title, 23, 750)}
    ${line(`M0 44H${width}`, ink)}${body}
    ${text(width/2, 289, finding, 18, 650, ink, 'middle')}
  </g>`;
}
function radio(x: number, y: number, checked: boolean) {
  return `<circle cx="${x}" cy="${y}" r="9" stroke="${checked ? selected : muted}" stroke-width="1.6" fill="${paper}"/>
    ${checked ? `<circle cx="${x}" cy="${y}" r="5" fill="${selected}"/>` : ''}`;
}
function order(width: number) {
  return `<g transform="translate(0 215)">
    ${text(4, 26, '상품금액', 16, 550, muted)}${text(width-117, 27, buy.amount, 21, 750, ink, 'end')}
    <rect x="${width-104}" width="104" height="40" rx="4" fill="${selected}"/>
    ${text(width-52, 27, buy.button, 18, 700, paper, 'middle')}
  </g>`;
}
function original(width: number) {
  const mid = width/2;
  return `<rect x="1" y="61" width="${width-2}" height="78" fill="none" stroke="${rule}" stroke-width="1.5"/>
    ${line(`M1 100H${width-1}M${mid} 61V139`)}
    ${[rent,buy].map((offer,i)=>text(15, 87+i*39, offer.name, 18, 550) +
      text(width-15, 87+i*39, offer.amount, 19, 650, ink, 'end')).join('')}
    <path d="M1 160H${mid-72}M${mid+72} 160H${width-1}" fill="none" stroke="${muted}" stroke-width="1.3" stroke-dasharray="3 4"/>
    ${text(mid, 166, '평점 · 할부 안내', 16, 500, muted, 'middle')}
    ${radio(15, 193, false)}${text(33, 200, rent.name, 18, 550)}
    ${radio(mid+15, 193, true)}${text(mid+33, 200, buy.name, 18, 700, selected)}
    ${order(width)}`;
}
function design(width: number) {
  const w = (width-14)/2;
  return [rent,buy].map((offer,i)=>`<g transform="translate(${1+i*(w+12)} 61)">
    <rect width="${w}" height="124" rx="6" stroke="${i ? selected : muted}" stroke-width="${i ? 2.4 : 1.3}" fill="${i ? tint : paper}"/>
    ${radio(23, 28, !!i)}${text(41, 35, offer.name, 19, 700, i ? selected : ink)}
    ${text(w/2, 73, offer.amount, 24, 750, ink, 'middle')}
    ${text(w/2, 104, `혜택가 ${offer.benefit}`, 16, 500, muted, 'middle')}
  </g>`).join('') + arrow(`M${width-w/2-1} 188v21`) + order(width);
}
function replay(width: number) {
  const col = width/3;
  const headings = ['이용 방식', '상품금액', '주문 버튼'];
  return `<g class="flow-readings">
    ${headings.map((s,i)=>text(col*(i+.5), 82, s, 17, 600, muted, 'middle')).join('')}
    ${line(`M0 94H${width}M0 255H${width}`)}
    <rect y="151" width="${width}" height="48" rx="4" fill="${tint}"/>
    ${[rent,buy,rent].map((choice,i)=>`<g class="flow-trial" transform="translate(0 ${128+i*53})">
      ${[choice.name,choice.amount,choice.button].map((label,j)=>text(col*(j+.5), 0, label, 19, i===1 ? 750 : 550, i===1 ? selected : ink, 'middle')).join('')}
      ${i<2 ? arrow(`M${col/2} 8v21`) : ''}
    </g>`).join('')}
  </g>`;
}

// A solid arrow carries the task forward. Dashed paths return to the artifact
// that needs work, never from an inaccessible screen straight to a verdict.
type Layout = 'wide' | 'paired' | 'narrow';
function feedback(layout: Layout) {
  const mismatch = '불일치 · 설계안을 고쳐 같은 기록으로 재검사';
  const missing = '미확인 · 원본에서 빠진 근거를 다시 수집';
  if (layout === 'paired') {
    return text(556, 655, mismatch, 17, 650, ink, 'middle') +
      arrow('M718 649H740V203H727', 'design') +
      text(193, 655, missing, 17, 650, ink, 'middle') +
      arrow('M45 649H8V195H21', 'original');
  }
  if (layout === 'narrow') {
    // Start at opposite ends of the two labels. No vertical stem through
    // the other label when the image is rendered on a transparent page.
    return text(194, 985, mismatch, 16, 650, ink, 'middle') +
      arrow('M351 979H399V526H385', 'design') +
      text(214, 1027, missing, 16, 650, ink, 'middle') +
      arrow('M70 1021H9V195H22', 'original');
  }
  return text(730, 347, mismatch, 18, 650, ink, 'middle') +
    arrow('M933 306V341H905M555 341H524V306', 'design') +
    text(615, 391, missing, 18, 650, ink, 'middle') +
    arrow('M1070 306V385H774M456 385H160V306', 'original');
}
function artwork(layout: Layout) {
  const narrow = layout === 'narrow', paired = layout === 'paired';
  const a = (x:number,w:number) => panel('a', '알라딘 원본 관찰', x, 2, w, original(w), '가격표와 선택지가 떨어져 있음');
  const b = (x:number,y:number,w:number) => panel('b', '화면결의 설계안', x, y, w, design(w), '이용 기간과 가격을 한 선택지에 배치');
  const c = (x:number,y:number,w:number) => panel('c', '기록한 순서로 재검사', x, y, w, replay(w), '대여로 돌아와도 금액과 버튼이 함께 바뀜');
  const panels = narrow
    ? [a(24,360), b(24,325,360), c(24,648,360), arrow('M204 299v19'), arrow('M204 622v19')]
    : paired
      ? [a(24,328), b(394,2,330), c(24,330,700), arrow('M355 159h33'), arrow('M559 301v24')]
      : [a(4,312), b(358,2,340), c(740,2,392), arrow('M319 159h33'), arrow('M701 159h33')];
  return panels.join('') + feedback(layout);
}

const description = `<title id="flow-heading">알라딘 전자책의 원본, 설계안과 반복 검사</title>
  <desc id="flow-description">원본에서 떨어져 있던 가격표와 이용 방식 선택을 한곳에 모았습니다. 설계안에서 90일 대여, 구매, 다시 대여를 고르면 상품금액과 버튼이 10,000원 바로대여, 18,000원 바로구매, 10,000원 바로대여로 함께 바뀝니다. 불일치하면 설계안을 고쳐 재검사하고, 미확인인 경우 원본에서 근거를 다시 수집합니다.</desc>
  <defs><marker id="flow-tip" markerWidth="10" markerHeight="10" orient="auto" markerUnits="userSpaceOnUse" refX="9" refY="5" viewBox="0 0 10 10"><path d="M2 1L9 5L2 9" fill="none" stroke="${ink}" stroke-width="1.8"/></marker></defs>`;

export const diagramArt = {
  description,
  wide: {viewBox: '0 0 1136 408', body: artwork('wide')},
  paired: {viewBox: '0 0 748 676', body: artwork('paired')},
  narrow: {viewBox: '0 0 408 1048', body: artwork('narrow')},
};

export const harnessDiagram = `<figure class="workflow">
  <svg role="img" aria-labelledby="flow-heading flow-description" xmlns="http://www.w3.org/2000/svg">
    ${description}
    <svg class="flow-wide" viewBox="${diagramArt.wide.viewBox}">${diagramArt.wide.body}</svg>
    <svg class="flow-paired" viewBox="${diagramArt.paired.viewBox}">${diagramArt.paired.body}</svg>
    <svg class="flow-narrow" viewBox="${diagramArt.narrow.viewBox}">${diagramArt.narrow.body}</svg>
  </svg>
  <figcaption>
    <span><strong>그림 1. 알라딘 『듄』 전자책 상세</strong> 원본과 시안을 간추렸습니다. 구매를 선택했을 때 버튼만 바뀌고 상품금액이 대여료로 남으면 검사에 실패합니다.</span>
    <a href="#astra">시안에서 직접 선택해 보기 ↓</a>
  </figcaption>
</figure>`;
