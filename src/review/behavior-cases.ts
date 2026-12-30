export type Observation = Record<string, string | boolean>;

export type Action =
  | {kind: 'click'; target: string}
  | {kind: 'key'; key: string}
  | {kind: 'fill'; target: string; value: string};

export type Step = {label: string; action: Action; expect: Observation};

export type Scenario = {
  id: 'linked' | 'total' | 'single' | 'multiple' | 'copy-command' | 'copy-table' |
    'rating-read' | 'rating-edit' | 'current' | 'history' | 'plain' | 'guidance';
  pair: string;
  title: string;
  observed: string;
  invariant: string;
  reuse: string;
  hold: string;
  initial: Observation;
  steps: Step[];
  denied?: Step[];
};

const click = (target: string): Action => ({kind: 'click', target: `#${target}`});
const key = (value: string): Action => ({kind: 'key', key: value});
const fill = (target: string, value: string): Action => ({kind: 'fill', target: `#${target}`, value});
const step = (label: string, action: Action, expect: Observation): Step => ({label, action, expect});

function inputs(first: string, second: string, focus = '', result?: string): Observation {
  return {
    focus, 'value:first': first, 'value:second': second,
    ...(result === undefined ? {} : {'text:result': result}),
  };
}

function choices(type: 'radio' | 'checkbox', first: boolean, second: boolean, focus = ''): Observation {
  return {
    focus, 'type:first': type, 'type:second': type,
    'checked:first': first, 'checked:second': second,
  };
}

function copied(source: string, focus = '', notice = '', success = false): Observation {
  return {
    focus, 'text:source': source, 'text:other': '다른 값', 'text:notice': notice,
    ...(success ? {clipboard: source} : {}),
    ...(notice === '복사 거절' ? {falseSuccess: false} : {}),
  };
}

function ratingEdit(first: boolean, second: boolean, result: string, focus = ''): Observation {
  return {
    focus, radios: '5', 'type:first': 'radio', 'type:second': 'radio',
    'checked:first': first, 'checked:second': second, 'text:result': result,
  };
}

function status(history: boolean, focus = ''): Observation {
  return {
    focus, 'text:current': '정상', 'exists:previous': history, 'exists:missing': history,
    ...(history ? {'text:previous': '6월 1일 · 장애', 'text:missing': '6월 2일 · 기록 없음'} : {}),
  };
}

function checkbox(first: boolean, second: boolean, focus = '', guidance = false): Observation {
  const count = Number(first) + Number(second);
  return {
    focus, 'type:first': 'checkbox', 'type:second': 'checkbox',
    'checked:first': first, 'checked:second': second,
    'text:count': `${count}/2`, 'exists:notice': guidance,
    ...(guidance ? {'text:notice': count === 0 ? '선택하세요' : count === 1 ? '한 개 더 선택하세요' : '준비 완료'} : {}),
  };
}

function copyCase(id: 'copy-command' | 'copy-table', source: string): Scenario {
  const location = id === 'copy-command' ? '문단의 설치 명령' : '표의 해당 행 값';
  return {
    id, pair: 'copy', title: `${location} 복사`,
    observed: `${location} 옆 버튼으로 원문을 복사한다.`,
    invariant: `${source}만 복사하고 성공 응답 뒤에만 완료를 알린다. 거절 시 성공을 알리지 않는다.`,
    reuse: '버튼과 비동기 복사 처리는 공유하고 배치와 문자열 선택은 화면에 남긴다.',
    hold: '클립보드 결과 또는 권한 거절과 알림 변화가 관찰되지 않으면 성공 판정을 보류한다.',
    initial: copied(source),
    steps: [
      step('복사 버튼에 키보드 초점', key('Tab'), copied(source, 'copy')),
      step('키보드 복사 성공과 실제 값', key('Enter'), copied(source, 'copy', '복사 완료', true)),
      step('초점을 옮기면 안내 소거', key('Tab'), copied(source, 'reset')),
      step('클릭으로 다시 복사해 초기화할 상태 생성', click('copy'), copied(source, 'copy', '복사 완료', true)),
      step('초기화 후 안내 소거', click('reset'), copied(source, 'reset')),
    ],
    denied: [
      step('복사 버튼에 키보드 초점', key('Tab'), copied(source, 'copy')),
      step('복사 권한을 거절한 상태에서 Enter', key('Enter'), copied(source, 'copy', '복사 거절')),
      step('거절 안내도 초점 이탈 시 소거', key('Tab'), copied(source, 'reset')),
      step('클릭으로 재거절 후 초기화할 상태 생성', click('copy'), copied(source, 'copy', '복사 거절')),
      step('거절 안내 초기화', click('reset'), copied(source, 'reset')),
    ],
  };
}

function checkboxCase(id: 'plain' | 'guidance'): Scenario {
  const guidance = id === 'guidance';
  const state = (first: boolean, second: boolean, focus = '') => checkbox(first, second, focus, guidance);
  return {
    id, pair: 'checkbox', title: guidance ? '선택 수에 따른 안내' : '기본 체크박스',
    observed: guidance ? '선택 수에 따라 화면의 안내가 달라진다.' : '두 항목을 독립적으로 선택한다.',
    invariant: guidance
      ? '선택 상태를 보존하면서 0·1·2개에 맞는 안내를 보여 주고 초기화한다.'
      : '안내 조건 없이 각 항목의 선택과 선택 수를 보존하고 초기화한다.',
    reuse: '기본 체크박스와 선택 상태는 공유하되 안내 문구와 조건은 화면별로 둔다.',
    hold: '키보드 선택·해제와 초기화 뒤 선택 수 및 안내를 볼 수 없으면 판정을 보류한다.',
    initial: state(false, false),
    steps: [
      step('첫 항목에 키보드 초점', key('Tab'), state(false, false, 'first')),
      step('첫 항목 선택', key('Space'), state(true, false, 'first')),
      step('두 번째 항목으로 이동해도 첫 선택 유지', key('Tab'), state(true, false, 'second')),
      step('두 번째 항목 선택', key('Space'), state(true, true, 'second')),
      step('두 번째 항목 해제해 첫 선택 유지', key('Space'), state(true, false, 'second')),
      step('선택 중 초기화', click('reset'), state(false, false, 'reset')),
    ],
  };
}

export const behaviorCases: Scenario[] = [
  {
    id: 'linked', pair: 'inputs', title: '서로 값을 바꾸는 입력',
    observed: '한 숫자를 고치면 짝 입력의 값이 함께 바뀐다.',
    invariant: '첫 값 14는 둘째 값 28로, 둘째 값 40은 첫 값 20으로 연결되고 초기화하면 10·20이다.',
    reuse: '숫자 입력 표현을 공유하고 양방향 값 연동은 이 화면에 둔다.',
    hold: '편집 전후 두 입력의 실제 값을 관찰하지 못하면 연동을 단정하지 않는다.',
    initial: inputs('10', '20'),
    steps: [
      step('첫 값 편집 시 짝 값 갱신', fill('first', '14'), inputs('14', '28', 'first')),
      step('둘째 값 편집 시 역방향 갱신', fill('second', '40'), inputs('20', '40', 'second')),
      step('입력 값 초기화', click('reset'), inputs('10', '20', 'reset')),
    ],
  },
  {
    id: 'total', pair: 'inputs', title: '결과만 공유하는 입력',
    observed: '두 숫자 입력은 독립적이고 합계 결과를 공유한다.',
    invariant: '한 칸 편집으로 다른 칸을 바꾸지 않으며 합계 30→34→54를 반영하고 초기화한다.',
    reuse: '숫자 입력 표현과 결과 표시를 공유하되 값 연동은 넣지 않는다.',
    hold: '두 입력의 값과 합계를 편집·초기화 전후에 볼 수 없으면 판정을 보류한다.',
    initial: inputs('10', '20', '', '30'),
    steps: [
      step('첫 값 변경과 독립적인 둘째 값', fill('first', '14'), inputs('14', '20', 'first', '34')),
      step('둘째 값 변경과 독립적인 첫 값', fill('second', '40'), inputs('14', '40', 'second', '54')),
      step('합계와 입력 초기화', click('reset'), inputs('10', '20', 'reset', '30')),
    ],
  },
  {
    id: 'single', pair: 'choice', title: '단일 선택 카드',
    observed: '카드 두 개를 라디오 버튼으로 선택한다.',
    invariant: '키보드로 둘째를 고르면 첫 선택이 해제되고 초기화하면 둘 다 미선택이다.',
    reuse: '카드 표현은 공유할 수 있으나 선택 정책은 단일 선택으로 유지한다.',
    hold: '키보드 초점과 선택 전후의 두 상태를 볼 수 없으면 판정을 보류한다.',
    initial: choices('radio', false, false),
    steps: [
      step('첫 카드에 키보드 초점', key('Tab'), choices('radio', false, false, 'first')),
      step('첫 카드 선택', key('Space'), choices('radio', true, false, 'first')),
      step('화살표로 둘째 카드 선택해 첫 카드 해제', key('ArrowRight'), choices('radio', false, true, 'second')),
      step('단일 선택 초기화', click('reset'), choices('radio', false, false, 'reset')),
    ],
  },
  {
    id: 'multiple', pair: 'choice', title: '복수 선택 카드',
    observed: '카드 두 개를 체크박스로 각각 선택한다.',
    invariant: '키보드로 둘째를 선택해도 첫 선택이 유지되고 초기화하면 둘 다 미선택이다.',
    reuse: '카드 표현은 공유할 수 있으나 복수 선택 정책을 단일 선택으로 바꾸지 않는다.',
    hold: '키보드 초점과 두 카드의 선택 상태를 관찰하지 못하면 판정을 보류한다.',
    initial: choices('checkbox', false, false),
    steps: [
      step('첫 카드에 키보드 초점', key('Tab'), choices('checkbox', false, false, 'first')),
      step('첫 카드 선택', key('Space'), choices('checkbox', true, false, 'first')),
      step('둘째 카드로 이동해도 첫 선택 유지', key('Tab'), choices('checkbox', true, false, 'second')),
      step('둘째 카드 선택해 첫 선택 유지', key('Space'), choices('checkbox', true, true, 'second')),
      step('복수 선택 초기화', click('reset'), choices('checkbox', false, false, 'reset')),
    ],
  },
  copyCase('copy-command', 'npm ci'),
  copyCase('copy-table', 'build-42'),
  {
    id: 'rating-read', pair: 'rating', title: '읽기 전용 평점',
    observed: '평점 3.0/5를 정적 이미지 의미와 이름으로 표시한다.',
    invariant: '값을 바꾸는 입력 없이 평점 이름이 유지되고 Tab은 초기화 버튼으로 간다.',
    reuse: '별점의 시각 표현은 공유할 수 있으나 읽기 전용 상태에 입력을 추가하지 않는다.',
    hold: '정지 화면만으로 입력 가능성을 추정하지 않고 초점 순서와 접근 가능한 이름을 확인한다.',
    initial: {focus: '', radios: '0', 'role:rating': 'img', 'name:rating': '평점 5점 만점에 3.0점', 'exists:first': false},
    steps: [
      step('평점을 눌러도 값 유지', click('rating'), {focus: '', radios: '0', 'role:rating': 'img', 'name:rating': '평점 5점 만점에 3.0점'}),
      step('평점은 탭 정지점이 아님', key('Tab'), {focus: 'reset', 'role:rating': 'img', 'name:rating': '평점 5점 만점에 3.0점', 'exists:first': false}),
      step('초기화해도 읽기 전용 평점 유지', click('reset'), {focus: 'reset', 'role:rating': 'img', 'name:rating': '평점 5점 만점에 3.0점', 'exists:first': false}),
    ],
  },
  {
    id: 'rating-edit', pair: 'rating', title: '입력하는 평점',
    observed: '별점 다섯 개 중 사용자 값 하나를 선택한다.',
    invariant: '키보드로 1점→2점을 선택하면 결과와 선택 라디오가 바뀌고 초기화하면 미선택이다.',
    reuse: '별점의 시각 표현을 공유해도 실제 입력과 결과 갱신은 유지한다.',
    hold: '정지 화면만 보고 입력 여부를 단정하지 않고 키보드 조작·결과를 확인한다.',
    initial: ratingEdit(false, false, '미선택'),
    steps: [
      step('첫 평점에 키보드 초점', key('Tab'), ratingEdit(false, false, '미선택', 'first')),
      step('1점 선택', key('Space'), ratingEdit(true, false, '1점', 'first')),
      step('화살표로 2점 선택', key('ArrowRight'), ratingEdit(false, true, '2점', 'second')),
      step('평점 입력 초기화', click('reset'), ratingEdit(false, false, '미선택', 'reset')),
    ],
  },
  {
    id: 'current', pair: 'status', title: '현재 상태',
    observed: '현재의 정상 상태만 표시한다.',
    invariant: '과거 기록을 현재 정상 상태로 추정하지 않고 이력 노드가 없다.',
    reuse: '상태 표현을 재사용해도 날짜별 기록을 현재 상태에 합치지 않는다.',
    hold: '현재 상태만으로 과거의 정상 여부를 단정하지 않는다.',
    initial: status(false),
    steps: [
      step('정적 상태 다음은 초기화 버튼', key('Tab'), status(false, 'reset')),
      step('현재 상태 보존', click('reset'), status(false, 'reset')),
    ],
  },
  {
    id: 'history', pair: 'status', title: '기간별 이력',
    observed: '현재 정상, 6월 1일 장애, 6월 2일 기록 없음이 각각 표시된다.',
    invariant: '기록이 빈 날짜는 정상으로 표시하지 않고 장애 날짜도 지우지 않는다.',
    reuse: '상태 표시를 공유할 수 있으나 날짜별 기록과 빈 기록 표현은 유지한다.',
    hold: '날짜별 원자료나 기록 없음 표시가 없으면 과거 상태 판정을 보류한다.',
    initial: status(true),
    steps: [
      step('이력은 탭 정지점이 아님', key('Tab'), status(true, 'reset')),
      step('초기화해도 빈 날짜는 기록 없음', click('reset'), status(true, 'reset')),
    ],
  },
  checkboxCase('plain'),
  checkboxCase('guidance'),
];
