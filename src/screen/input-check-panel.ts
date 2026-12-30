import type { Box, Snapshot } from './observe-screen.ts';
import type { InputCheck, InputProbe } from './input-checks.ts';

const names = { sliderInput: '슬라이더·숫자 입력', dimensionInput: '너비·높이 입력' } as const;
const controls = {
  sliderInput: ['슬라이더', '숫자 칸'],
  dimensionInput: ['너비', '높이', '비율 잠금'],
} as const;
const results: Record<Exclude<InputCheck['status'], 'verified'>, string> = {
  oneWay: '한쪽 조작에서만 연동이 확인돼 양방향 동작은 미확인입니다.',
  independent: '한쪽을 바꿨을 때 함께 바뀌는 입력이 없었습니다.',
  ambiguous: '조작 뒤 반응을 한 관계로 판단할 수 없어 미확인입니다.',
  unavailable: '대상은 찾았으나 조작 가능 여부나 값의 반응을 확인하지 못했습니다.',
  notRestored: '시작 상태로 복원하지 못했습니다. 안전을 위해 이후 대상은 조작하지 않았습니다.',
  limit: '추가 대상은 확인 한도에 도달해 조작하지 않았습니다.',
};
const badges: Record<InputCheck['status'], string> = {
  verified: '조작 검증', oneWay: '한 방향만', independent: '연동 미확인', ambiguous: '판단 불가',
  unavailable: '조작 불가', notRestored: '복원 실패', limit: '미시도',
};
const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const same = (left: Box, right: Box) => left.every((value, index) => value === right[index]);
const screenOf = (screen?: number) => screen ?? 0;

type Capture = { ref: string; label: string };
function checkCaptures(snapshot: Snapshot, check: InputCheck, screen: number): Capture[] {
  const found = new Set<string>();
  return check.boxes.flatMap((box, index) => {
    const domain = snapshot.domainCrops?.findIndex(item => screenOf(item.screen) === screen && same(item.box, box));
    const piece = snapshot.pieces?.findIndex(item => screenOf(item.screen) === screen && item.image && item.box && same(item.box, box));
    const variant = snapshot.variants.findIndex(item => screenOf(item.screen) === screen && item.image && item.box && same(item.box, box));
    const ref = domain !== undefined && domain >= 0 ? `domain-${domain}` :
      piece !== undefined && piece >= 0 ? `piece-${piece}` : variant >= 0 ? `variant-${variant}` : '';
    if (!ref || found.has(ref)) return [];
    found.add(ref);
    return [{ref, label: `조작 전 원본 · ${controls[check.kind][index]}`}];
  });
}

function scope(probe: InputProbe | null | undefined) {
  if (!probe) return '검증 기록 없음 · 이전에 수집한 화면';
  if (probe.skipped === 'structureOnly') return '구조만 기록한 화면 · 입력 조작 제외';
  if (probe.skipped === 'foreground') return '전경 화면 제약 · 입력 조작 제외';
  if (probe.skipped === 'interrupted') return '수집 중단 · 이후 입력 조작 제외';
  if (probe.sample === 'unavailable') return '오프라인 예제 이미지를 열지 못해 입력 조작 제외';
  if (!probe.checks.length) return '자동 조작 대상 없음';
  return '';
}

export function inputCheckPanel(snapshot: Snapshot): string {
  const probes = snapshot.inputProbes;
  if (!probes) return '';
  const all = probes.flatMap(probe => probe?.checks ?? []);
  const verified = all.filter(check => check.status === 'verified').length;
  const uncertain = all.filter(check => ['oneWay', 'independent', 'ambiguous', 'notRestored'].includes(check.status)).length;
  const unavailable = all.filter(check => check.status === 'unavailable').length;
  const notRestored = all.filter(check => check.status === 'notRestored').length;
  const limited = all.filter(check => check.status === 'limit').length;
  // Static observations overlap with probes: they are not additional verified controls.
  const staticCount = probes.reduce((n,p)=>n+(p?.structural??0),0);
  const runnable = new Set(snapshot.pieces?.map(p=>`${p.screen??0}:${p.kind}`));
  const rows = probes.map((probe, screen) => {
    const label = snapshot.screens?.[screen] ?? `화면 ${screen + 1}`;
    const checks = probe?.checks ?? [];
    const count = checks.filter(check => check.status === 'verified').length;
    const note = scope(probe);
    const shown=new Set<InputCheck['kind']>();
    const entries = checks.map((check, index) => {
      const repeat=check.status==='verified' && shown.has(check.kind);
      if (check.status==='verified') shown.add(check.kind);
      const id = `input-check-screen-${screen}-result-${index}`;
      const image = check.status === 'verified' ? checkCaptures(snapshot, check, screen) : [];
      const figures = image.map(({ref, label}) =>
        `<figure><span data-capture="${ref}"></span><figcaption>${label}</figcaption></figure>`).join('');
      const demo = !repeat && runnable.has(`${screen}:${check.kind}`) && check.status === 'verified'
        ? `<a href="#component-${check.kind}">실행 가능한 ${names[check.kind]} 보기</a>` : '';
      return `<li id="${id}" data-input-kind="${check.kind}" data-input-status="${check.status}" tabindex="-1">
        <div class="input-check-result"><b>${check.status === 'limit' ? '추가 대상' : `${index+1}. ${names[check.kind]}`}</b>
          <span class="input-check-badge${check.status === 'verified' ? ' verified' : ''}">${badges[check.status]}</span>${demo}</div>
        ${repeat?'':`<p>${check.status === 'verified' ? check.kind === 'sliderInput'
          ? '슬라이더→숫자 칸, 숫자 칸→슬라이더를 각각 변경하고 양쪽 값의 반응을 확인했습니다. 시작값을 복원했습니다.'
          : '비율 잠금·해제 상태에서 너비와 높이를 각각 변경해 반대쪽 반응을 확인했습니다. 시작값과 잠금 상태를 복원했습니다.'
          : results[check.status]}</p>`}
        ${check.status === 'verified' ? `<div class="input-check-images" aria-label="조작 전 원본 이미지">${figures || '<small>조작 전 원본 이미지 미수집</small>'}</div>` : ''}
      </li>`;
    }).join('');
    return `<details class="input-check-screen" data-input-screen="${screen}">
      <summary><b><bdi>${escape(label)}</bdi></b><span>${note || `검증 ${count}건 · 미확인 ${checks.length - count - checks.filter(check => check.status === 'limit').length}건${checks.some(check => check.status === 'limit') ? ' · 추가 대상 미시도' : ''}`}</span></summary>
      ${probe?.sample==='loaded'?'<p>하네스가 만든 1,200 × 800 PNG를 네트워크 차단 후 열었습니다.</p>':''}
      ${entries ? `<ul>${entries}</ul>` : ''}
    </details>`;
  }).join('');
  return `<details id="inputChecks" class="input-checks" aria-labelledby="inputChecksTitle">
    <summary><strong id="inputChecksTitle">자동 입력 검증</strong>
      <span>조작 검증 ${verified}건 · 시도 후 미확인 ${uncertain}건${notRestored ? ` (복원 실패 ${notRestored}건 포함)` : ''}${unavailable ? ` · 조작 미확인 ${unavailable}건` : ''}${limited ? ` · 추가 대상 미시도 ${limited}건` : ''}</span></summary>
    <div class="input-check-body">
      <p>조작 전 구조로 추정한 입력 ${staticCount}곳. 하네스가 네트워크를 끊고 양쪽을 조작한 뒤 시작 상태까지 복원한 경우만 검증으로 셉니다. 저장이나 공용화 승인과는 별개입니다.</p>
      ${rows || '<p>입력 검증 기록이 있는 화면이 없습니다.</p>'}
    </div>
  </details>`;
}
