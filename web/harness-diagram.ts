// Both layouts use the same work and decision points. On phones a stage is a
// row instead of a column, so the diagram stays readable without horizontal pan.
const stages = [
  {title:'분석 범위',tone:'page-accent',
    start:['서비스 목적 정의','누가 무엇을 해야 하나?'],end:['전체 화면·상태 목록','경로 · 예외 · 접근 제한']},
  {title:'원본 수집',tone:'attention',
    start:['화면과 스타일 수집','DOM · 이미지 · 실측값'],end:['동작과 상태 기록','입력 · 결과 · 초점 복귀']},
  {title:'컴포넌트 판정',tone:'page-accent',
    start:['같은 역할인가?','사용처와 반례 대조'],end:['공통 범위 결정','재사용 · 조합 · 신규 추출']},
  {title:'디자인 시스템',tone:'positive',
    start:['토큰 12단계 설계','색상 · 간격 · 모서리'],end:['컴포넌트 구현','변형 · 상태 · 키보드']},
  {title:'적용과 검증',tone:'page-accent',
    start:['독립 사용처 검증','최소 두 곳 · 반례 대조'],end:['대표 과업 선별','카탈로그 · 시안 · 근거']},
] as const;

function node(x:number,y:number,width:number,lines:readonly string[],accent:boolean){
  const mid=x+width/2;
  return `<g class="flow-node${accent?' flow-output':''}">
    <rect x="${x}" y="${y}" width="${width}" height="88" rx="10"/>
    <text x="${mid}" y="${y+37}">${lines[0]}</text><text x="${mid}" y="${y+64}" class="flow-detail">${lines[1]}</text>
  </g>`;
}
function arrow(d:string,back=false){
  return `<path class="flow-path${back?' flow-back':''}" d="${d}" marker-end="url(#flow-tip)"/>`;
}
function stage(index:number,compact:boolean){
  const {title,tone,start,end}=stages[index];
  const width=compact?402:232;
  const x=compact?3:4+index*266;
  const y=compact?18+index*192:27;
  const inner=compact?170:194;
  return `<g class="flow-stage" transform="translate(${x} ${y})" color="var(--gyol-${tone})">
    <rect width="${width}" height="${compact?150:352}" rx="14" fill="var(--flow-tint)" stroke="currentColor" stroke-width="1.6"/>
    <text class="flow-title" x="${width/2}" y="${compact?23:30}">${index+1}. ${title}</text>
    ${node(compact?12:19,compact?34:48,inner,start,false)}
    ${node(compact?220:19,compact?34:192,inner,end,index===4)}
    ${compact?arrow('M182 78H218'):arrow('M116 136V190')}
  </g>`;
}
const wide=stages.map((_,i)=>stage(i,false)).join('')+
  arrow('M217 263H253V119H287')+
  arrow('M483 119H553')+arrow('M483 263H519V140H553')+
  arrow('M749 263H785V119H819')+arrow('M749 263H819')+
  arrow('M1015 263H1051V119H1085')+
  arrow('M589 163V188H540V341H386V309',true)+
  arrow('M1280 119H1291V341H918V309',true)+
  `<text class="flow-return" x="386" y="364">근거 부족 · 다시 수집</text>
   <text class="flow-return" x="1184" y="364">검증 실패 · 설계 보완</text>`;
const narrow=stages.map((_,i)=>stage(i,true)).join('')+
  // Keep the outgoing and return arrows on separate tracks beside each heading.
  [0,1,2,3].map(i=>arrow(`M308 ${140+i*192}v18H84v84`)).join('')+
  arrow('M116 436V370H348V334',true)+arrow('M116 820V754H348V718',true)+
  `<text class="flow-return" x="232" y="390">근거 부족 · 다시 수집</text>
   <text class="flow-return" x="232" y="774">검증 실패 · 설계 보완</text>`;

export const harnessDiagram=`<figure class="workflow">
  <svg role="img" aria-labelledby="flow-heading flow-description" xmlns="http://www.w3.org/2000/svg">
    <title id="flow-heading">화면결 디자인 시스템 하네스 작동 과정</title>
    <desc id="flow-description">서비스의 목적을 정하고 모든 화면과 상태를 조사합니다. 사용처와 반례를 대조해 공통 부품과 토큰을 만들고, 독립 사용처 최소 두 곳에서 검증한 뒤 대표 과업을 선별합니다. 근거가 부족하면 원본을 다시 수집하고 검증에 실패하면 설계를 보완합니다.</desc>
    <defs><marker id="flow-tip" markerWidth="9" markerHeight="9" refX="7" refY="4.5" orient="auto" viewBox="0 0 9 9"><path d="m2 1 5 3.5L2 8" stroke="var(--gyol-ink)" stroke-width="1.2" fill="none"/></marker></defs>
    <svg class="flow-wide" viewBox="0 0 1304 389">${wide}</svg>
    <svg class="flow-narrow" viewBox="0 0 408 943">${narrow}</svg>
  </svg>
</figure>`;
