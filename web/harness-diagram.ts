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
    ${text(0, 31, letter, 28, 800)}${text(32, 31, title, 23, 750)}
    ${line(`M0 52H${width}`, ink)}${body}
    ${text(width/2, 408, finding, 18, 650, ink, 'middle')}
  </g>`;
}
function radio(x: number, y: number, checked: boolean) {
  return `<circle cx="${x}" cy="${y}" r="9" stroke="${checked ? selected : muted}" stroke-width="1.6" fill="${paper}"/>
    ${checked ? `<circle cx="${x}" cy="${y}" r="5" fill="${selected}"/>` : ''}`;
}
function order(width: number) {
  return `<g transform="translate(0 310)">
    ${text(4, 31, '상품금액', 16, 550, muted)}${text(width-117, 32, buy.amount, 21, 750, ink, 'end')}
    <rect x="${width-104}" width="104" height="50" rx="4" fill="${selected}"/>
    ${text(width-52, 32, buy.button, 18, 700, paper, 'middle')}
  </g>`;
}
function original(width: number) {
  const mid = width/2;
  return `<rect x="1" y="78" width="${width-2}" height="104" fill="none" stroke="${rule}" stroke-width="1.5"/>
    ${line(`M1 130H${width-1}M${mid} 78V182`)}
    ${[rent,buy].map((offer,i)=>text(15, 111+i*52, offer.name, 18, 550) +
      text(width-15, 111+i*52, offer.amount, 19, 650, ink, 'end')).join('')}
    <path d="M1 220H${mid-72}M${mid+72} 220H${width-1}" fill="none" stroke="${muted}" stroke-width="1.3" stroke-dasharray="3 4"/>
    ${text(mid, 226, '평점 · 할부 안내', 16, 500, muted, 'middle')}
    ${radio(15, 266, false)}${text(33, 273, rent.name, 18, 550)}
    ${radio(mid+15, 266, true)}${text(mid+33, 273, buy.name, 18, 700, selected)}
    ${order(width)}`;
}
function design(width: number) {
  const w = (width-14)/2;
  return [rent,buy].map((offer,i)=>`<g transform="translate(${1+i*(w+12)} 78)">
    <rect width="${w}" height="178" rx="6" stroke="${i ? selected : muted}" stroke-width="${i ? 2.4 : 1.3}" fill="${i ? tint : paper}"/>
    ${radio(23, 38, !!i)}${text(41, 45, offer.name, 19, 700, i ? selected : ink)}
    ${text(w/2, 99, offer.amount, 24, 750, ink, 'middle')}
    ${text(w/2, 145, `혜택가 ${offer.benefit}`, 16, 500, muted, 'middle')}
  </g>`).join('') + arrow(`M${width-w/2-1} 262v41`) + order(width);
}
function replay(width: number) {
  const col = width/3;
  const headings = ['이용 방식', '상품금액', '주문 버튼'];
  return `<g class="flow-readings">
    ${headings.map((s,i)=>text(col*(i+.5), 103, s, 17, 600, muted, 'middle')).join('')}
    ${line(`M0 124H${width}M0 360H${width}`)}
    <rect y="206" width="${width}" height="62" rx="4" fill="${tint}"/>
    ${[rent,buy,rent].map((choice,i)=>`<g class="flow-trial" transform="translate(0 ${166+i*78})">
      ${[choice.name,choice.amount,choice.button].map((label,j)=>text(col*(j+.5), 0, label, 19, i===1 ? 750 : 550, i===1 ? selected : ink, 'middle')).join('')}
      ${i<2 ? arrow(`M${col/2} 12v40`) : ''}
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
    return text(556, 924, mismatch, 17, 650, ink, 'middle') +
      arrow('M718 918H740V225H727', 'design') +
      text(193, 924, missing, 17, 650, ink, 'middle') +
      arrow('M45 918H8V225H21', 'original');
  }
  if (layout === 'narrow') {
    // Start at opposite ends of the two labels. No vertical stem through
    // the other label when the image is rendered on a transparent page.
    return text(194, 1380, mismatch, 16, 650, ink, 'middle') +
      arrow('M351 1374H399V681H385', 'design') +
      text(214, 1434, missing, 16, 650, ink, 'middle') +
      arrow('M70 1428H9V225H22', 'original');
  }
  return text(730, 479, mismatch, 18, 650, ink, 'middle') +
    arrow('M933 430V473H905M555 473H524V430', 'design') +
    text(615, 539, missing, 18, 650, ink, 'middle') +
    arrow('M1070 430V533H774M456 533H160V430', 'original');
}
function box(x:number,y:number,w:number,h:number,title:string,detail='',accent=false) {
  const baseline = y + h/2 + (detail ? -7 : 6);
  return `<g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" stroke="${accent?selected:muted}" stroke-width="1.4" fill="${accent?tint:paper}"/>
    ${text(x+w/2,baseline,title,18,700,accent?selected:ink,'middle')}
    ${detail ? text(x+w/2,baseline+28,detail,16,500,muted,'middle') : ''}
  </g>`;
}

function observe(w:number) {
  return box(2,78,w-4,76,'서비스 목표와 과업 정의','누가 무엇을 마쳐야 하나?') +
    arrow(`M${w/2} 158v22`) +
    box(2,185,w-4,76,'화면과 상태별로 직접 조작','정상 입력 · 오류 수정 · 복귀') +
    arrow(`M${w/2} 265v22`) +
    box(2,292,w-4,76,'반복할 검사 기록 저장','조작 순서 · 결과 · 안내 · 초점',true);
}

function compose(w:number) {
  const half=w/2, left=half/2-3, right=w-left;
  return box(2,78,w-4,56,'역할 · 사용처 · 반례 대조') +
    arrow(`M${half} 135V159H${left}V180`) + arrow(`M${half} 159H${right}V180`) +
    box(2,185,half-10,76,'공통 동작','재사용 · 조합') +
    box(half+8,185,half-10,76,'화면별 규칙','계산 · 조건 · 문구') +
    line(`M${left} 262V286H${right}V262`,ink,1.7) + arrow(`M${half} 286V307`) +
    box(2,312,w-4,56,'토큰과 컴포넌트 구현','',true);
}

function compare(w:number) {
  const rows=[
    ['일치','그대로 유지한 동작'],
    ['의도한 개선','미리 정한 변경과 그 근거'],
    ['불일치','처음 달라진 단계와 값'],
    ['미확인','가림 · 기록 부족 등 이유'],
  ];
  const label=w>500? w*.3 : 111;
  return box(2,78,w-4,76,'저장한 순서로 설계안 조작','값 · 오류 복구 · 초점 · 초기화 확인',true) +
    rows.map(([title,detail],i)=>{
      const y=199+i*49;
      return text(9,y,title,18,700) + text(label+18,y,detail,17) + line(`M0 ${y+19}H${w}`);
    }).join('') + line(`M${label} 169V365`);
}

function artwork(layout: Layout, example:boolean) {
  const narrow = layout === 'narrow', paired = layout === 'paired';
  const a = (x:number,w:number) => example
    ? panel('a', '알라딘 원본 관찰', x, 2, w, original(w), '가격표와 선택지가 떨어져 있음')
    : panel('a', '원본 관찰과 기준 설정', x, 2, w, observe(w), '유지할 동작과 개선할 점을 구분');
  const b = (x:number,y:number,w:number) => example
    ? panel('b', '화면결의 설계안', x, y, w, design(w), '이용 기간과 가격을 한 선택지에 배치')
    : panel('b', '컴포넌트 설계', x, y, w, compose(w), '독립 사용처 두 곳 이상에서 공용성 검토');
  const c = (x:number,y:number,w:number) => example
    ? panel('c', '기록한 순서로 재검사', x, y, w, replay(w), '대여로 돌아와도 금액과 버튼이 함께 바뀜')
    : panel('c', '자동 대조와 결과 전달', x, y, w, compare(w), '보드에서 결과와 사용 코드 확인');
  const panels = narrow
    ? [a(24,360), b(24,458,360), c(24,914,360), arrow('M204 424v25'), arrow('M204 880v25')]
    : paired
      ? [a(24,328), b(394,2,330), c(24,460,700), arrow('M355 225h33'), arrow('M559 424v28')]
      : [a(4,312), b(358,2,340), c(740,2,392), arrow('M319 225h33'), arrow('M701 225h33')];
  return panels.join('') + feedback(layout);
}

function makeFigure(id:string, title:string, summary:string, example:boolean) {
  // Each inline figure owns its markers; hiding one must not break the other.
  const view=(layout:Layout,width:number,height:number)=>({
    viewBox:`0 0 ${width} ${height}`,ratio:`${width}/${height}`,
    body:artwork(layout,example).replaceAll('#flow-tip',`#${id}-tip`),
  });
  const description=`<title id="${id}-heading">${title}</title>
    <desc id="${id}-description">${summary}</desc>
    <defs><marker id="${id}-tip" markerWidth="10" markerHeight="10" orient="auto" markerUnits="userSpaceOnUse" refX="9" refY="5" viewBox="0 0 10 10"><path d="M2 1L9 5L2 9" fill="none" stroke="${ink}" stroke-width="1.8"/></marker></defs>`;
  return {id,description, labels:`${id}-heading ${id}-description`,
    wide:view('wide',1136,560), paired:view('paired',748,948), narrow:view('narrow',408,1456)};
}

export const diagramArt = {
  general: makeFigure('harness-flow','화면결 하네스의 전체 과정',
    '서비스 목표와 과업을 정하고 원본의 조작 순서, 결과, 오류와 초점을 기록합니다. 사용처와 반례를 비교해 공통 동작과 화면별 규칙을 나누고 설계안에 같은 조작을 반복합니다. 일치와 의도한 개선은 구분하고, 처음 달라진 단계부터 수정해 재검사합니다. 근거가 부족하면 원본을 다시 확인합니다.',false),
  example: makeFigure('harness-aladin','알라딘 전자책의 원본, 설계안과 반복 검사',
    '원본에서 떨어져 있던 가격표와 이용 방식 선택을 한곳에 모았습니다. 설계안에서 90일 대여, 구매, 다시 대여를 고르면 상품금액과 버튼이 10,000원 바로대여, 18,000원 바로구매, 10,000원 바로대여로 함께 바뀝니다. 불일치하면 설계안을 고쳐 재검사하고, 미확인인 경우 원본에서 근거를 다시 수집합니다.',true),
};

function figure(art:ReturnType<typeof makeFigure>,caption:string) {
  return `<div class="workflow-panel" id="${art.id}">
    <figure class="workflow">
      <svg role="img" aria-labelledby="${art.labels}" xmlns="http://www.w3.org/2000/svg"
        style="--wide:${art.wide.ratio};--paired:${art.paired.ratio};--narrow:${art.narrow.ratio}">
        ${art.description}
        <svg class="flow-wide" viewBox="${art.wide.viewBox}">${art.wide.body}</svg>
        <svg class="flow-paired" viewBox="${art.paired.viewBox}">${art.paired.body}</svg>
        <svg class="flow-narrow" viewBox="${art.narrow.viewBox}">${art.narrow.body}</svg>
      </svg>
      <figcaption>${caption}</figcaption>
    </figure>
  </div>`;
}

export const harnessDiagram = `<gyol-workflow>
  <nav class="workflow-tabs" aria-label="하네스 도해">
    <a href="#harness-flow" id="tab-flow">전체 과정</a>
    <a href="#harness-aladin" id="tab-aladin">알라딘 적용 예시</a>
  </nav>
  ${figure(diagramArt.general,`<span><strong>그림 1. 반복할 수 있는 검사 만들기</strong> 실선은 작업 순서입니다. 점선은 근거가 부족할 때와 설계가 다를 때 각각 어디부터 다시 확인하는지 보여 줍니다.</span>
    <a href="/?case=books&amp;view=proof">도서 목록의 변경 근거 보기 ↗</a>`)}
  ${figure(diagramArt.example,`<span><strong>그림 2. 알라딘 『듄』 전자책 상세</strong> 원본과 시안을 간추렸습니다. 구매를 선택했을 때 버튼만 바뀌고 상품금액이 대여료로 남으면 검사에 실패합니다.</span>
    <a href="#astra">시안에서 직접 선택해 보기 ↓</a>`)}
</gyol-workflow>`;
