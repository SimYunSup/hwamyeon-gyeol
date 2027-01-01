import { createHash } from 'node:crypto';
import { componentCheck, type CheckAction, type CheckAssertion, type CheckStep, type CheckTarget, type ComponentCheck } from './component-check.ts';

// The demo receives no answers. These are observable behaviors, not votes on
// whether the interaction is clear or the proposed component boundary is right.
export interface ReviewTask {
  id: string;
  name: string;
  instruction: string;
  question: string;
  cases: ComponentCheck['cases'];
}
const target = (role: CheckTarget['role'], name: string): CheckTarget => ({role, name});
const read = (target: CheckTarget, property: CheckAssertion['property'], expected: string | boolean): CheckAssertion => ({target, property, expected});
const fill = (target: CheckTarget, value: string): CheckAction => ({kind:'fill', target, value});
const press = (key: string, target?: CheckTarget): CheckAction => ({kind:'press', key, target});
const step = (label: string, action: CheckAction, ...expect: CheckAssertion[]): CheckStep => ({label, action, expect});
function pair(change: CheckStep[], guard: CheckStep[]): ComponentCheck['cases'] {
  return [
    {id:'interaction', kind:'change', title:'확인할 동작', steps:change},
    {id:'preserve', kind:'guard', title:'함께 지킬 동작', steps:guard},
  ];
}
const c = target('spinbutton','섭씨 (°C)'), f = target('spinbutton','화씨 (°F)'), k = target('spinbutton','켈빈 (K)');
const width = target('spinbutton','너비 (px)'), height = target('spinbutton','높이 (px)');
const lock = target('button','가로세로 비율 고정');
const range = target('slider','가로 위치 슬라이더 (px)'), number = target('spinbutton','가로 위치 수치 (px)');
const color = target('textbox','글자색'), email = target('textbox','회신 이메일 (필수)');
const daily = target('radio','매일'), weekly = target('radio','매주');
const mail = target('checkbox','이메일'), sms = target('checkbox','문자 메시지');
const toggle = target('switch','알림 받기');
const running = target('tab','진행 중'), done = target('tab','완료');
const open = target('button','내용 확인'), modal = target('dialog','내용 확인'), close = target('button','닫기');
const add = target('button','추가'), count = target('status','');

export const reviewTasks: ReviewTask[] = [
  {
    id:'unitInputs', name:'단위 변환',
    instruction:'섭씨 25를 −300으로 바꾼 상태입니다. 이전 값 표시를 껐다 켜고, 섭씨를 20으로 고쳐 화씨와 켈빈이 바뀌는지 확인해 보세요.',
    question:'오류가 났을 때 이전 계산값을 이렇게 남겨도 새 결과와 구별되나요?',
    cases:pair([
      step('섭씨 25 입력', fill(c,'25'), read(f,'value','77.00'), read(k,'value','298.15')),
      step('섭씨를 −300으로 변경', fill(c,'-300'), read(c,'invalid',true), read(c,'focused',true),
        read(f,'value','77.00'), read(k,'value','298.15'), read(f,'description','이전 계산값'), read(k,'description','이전 계산값')),
      step('섭씨 20으로 정정', fill(c,'20'), read(c,'valid',true), read(c,'focused',true), read(c,'description',''),
        read(f,'description',''), read(k,'description',''), read(f,'value','68.00'), read(k,'value','293.15')),
    ],[
      step('최솟값도 정상 환산', fill(c,'-273.15'), read(f,'value','-459.67'), read(f,'valid',true), read(k,'value','0.00')),
      step('입력을 지우면 이전 값도 지우기', fill(c,''), read(f,'value',''), read(k,'value',''), read(c,'valid',true)),
    ]),
  },
  {
    id:'dimensionInput', name:'비율 잠금',
    instruction:'너비를 900으로 바꾸고, 잠금을 푼 뒤 한 번 더 바꿔 보세요.',
    question:'어느 값이 함께 바뀌는지 잠금 아이콘만으로 예상할 수 있나요?',
    cases:pair([step('잠근 채 너비 변경', fill(width,'900'), read(height,'value','600'), read(lock,'pressed',true))], [
      step('키보드로 잠금 풀기', press('Space',lock), read(lock,'pressed',false)),
      step('높이는 그대로 유지', fill(width,'900'), read(height,'value','800')),
    ]),
  },
  {
    id:'sliderInput', name:'슬라이더와 숫자',
    instruction:'숫자 칸에 120을 넣어 보고, 슬라이더에서 오른쪽 방향키를 눌러 보세요.',
    question:'범위를 벗어난 숫자를 어떻게 고칠지 바로 알 수 있나요?',
    cases:pair([
      step('범위를 넘어도 슬라이더 보존', fill(number,'120'), read(number,'invalid',true), read(range,'value','-18')),
      step('슬라이더로 오류 해소', press('ArrowRight',range), read(number,'value','-17'), read(number,'valid',true)),
    ],[step('음수 직접 입력', fill(number,'-50'), read(range,'value','-50'))]),
  },
  {
    id:'hexColorInput', name:'색상 입력',
    instruction:'글자색에 #abc를 넣고 Enter를 누르세요. 이어서 #gg를 넣고 입력을 마쳐 보세요.',
    question:'입력 도중과 입력을 마쳤을 때의 오류 안내 시점이 적절한가요?',
    cases:pair([
      step('잘못된 코드 입력', fill(color,'#gg'), read(color,'invalid',true)),
      step('확정할 때 오류 안내', press('Enter'), read(color,'focused',true), read(color,'valid',false)),
    ],[
      step('짧은 코드는 입력 중 그대로', fill(color,'#abc'), read(color,'value','#abc')),
      step('확정할 때만 여섯 자리로 변경', press('Enter'), read(color,'value','#AABBCC'), read(color,'valid',true)),
    ]),
  },
  {
    id:'input', name:'이메일 입력',
    instruction:'이메일에 abc를 입력하고 Tab으로 나갔다가, 돌아와 주소를 고쳐 보세요.',
    question:'오류가 난 이유와 올바른 입력 형식을 알 수 있나요?',
    cases:pair([
      step('이메일 형식 오류', fill(email,'abc'), read(email,'valid',false)),
      step('초점이 나가면 안내 연결', press('Tab'), read(email,'invalid',true), read(email,'description','이메일 주소를 입력하세요. 예: name@example.org')),
    ],[step('정상 주소에는 오류 없음', fill(email,'a@example.org'), read(email,'valid',true), read(email,'invalid',false))]),
  },
  {
    id:'cardRadio', name:'단일 선택 카드',
    instruction:'매일을 선택한 뒤 오른쪽 방향키로 매주로 옮겨 보세요.',
    question:'두 카드 중 하나만 선택할 수 있다는 점이 분명한가요?',
    cases:pair([
      step('매일 선택', press('Space',daily), read(daily,'checked',true)),
      step('방향키로 매주 선택', press('ArrowRight'), read(weekly,'checked',true), read(weekly,'focused',true), read(daily,'checked',false)),
    ],[step('두 번째 카드부터 선택', press('Space',weekly), read(weekly,'checked',true), read(daily,'checked',false))]),
  },
  {
    id:'cardCheckbox', name:'복수 선택 카드',
    instruction:'이메일과 문자 메시지를 모두 선택한 뒤, 한 쪽만 해제해 보세요.',
    question:'여러 개를 고를 수 있고 어디까지 눌러도 되는지 분명한가요?',
    cases:pair([
      step('이메일 선택', press('Space',mail), read(mail,'checked',true)),
      step('문자도 추가', press('Space',sms), read(mail,'checked',true), read(sms,'checked',true)),
    ],[
      step('문자만 선택', press('Space',sms), read(sms,'checked',true)),
      step('문자 해제', press('Space'), read(sms,'checked',false), read(mail,'checked',false)),
    ]),
  },
  {
    id:'toggle', name:'스위치',
    instruction:'알림 받기를 켰다가 다시 꺼 보세요. 키보드 Space로도 바꿀 수 있습니다.',
    question:'설정이 즉시 반영되는지, 지금 켜진 상태인지 알 수 있나요?',
    cases:pair([step('알림 켜기',press('Space',toggle),read(toggle,'checked',true),read(toggle,'focused',true))],[
      step('한 번 켜기',press('Enter',toggle),read(toggle,'checked',true)),
      step('같은 자리에서 끄기',press('Enter'),read(toggle,'checked',false),read(toggle,'focused',true)),
    ]),
  },
  {
    id:'tabs', name:'탭',
    instruction:'진행 중과 완료를 오가며 탭과 본문을 비교해 보세요. 좌우 방향키로도 이동합니다.',
    question:'선택한 탭과 바뀐 내용이 한눈에 연결되나요?',
    cases:pair([step('완료로 이동',press('ArrowRight',running),read(done,'selected',true),read(done,'focused',true),read(target('tabpanel','완료'),'text','완료 목록'))],[
      step('왼쪽 끝에서 순환',press('ArrowLeft',running),read(done,'selected',true)),
      step('처음으로 복귀',press('Home'),read(running,'focused',true),read(done,'selected',false)),
    ]),
  },
  {
    id:'dialog', name:'대화상자',
    instruction:'내용 확인을 열고 Escape로 닫은 뒤 초점이 어디로 돌아가는지 보세요.',
    question:'대화상자를 닫고 작업을 이어가기 쉬운가요?',
    cases:pair([
      step('키보드로 열기',press('Enter',open),read(modal,'visible',true),read(close,'focused',true)),
      step('Escape로 복귀',press('Escape'),read(modal,'visible',false),read(open,'focused',true)),
    ],[
      step('버튼으로 열기',{kind:'click',target:open},read(modal,'visible',true)),
      step('닫기 버튼으로 복귀',press('Enter',close),read(modal,'visible',false),read(open,'focused',true)),
    ]),
  },
  {
    id:'button', name:'버튼',
    instruction:'추가를 한 번 누른 뒤 Enter와 Space로 각각 한 번 더 눌러 보세요.',
    question:'실행 결과와 누른 횟수를 바로 확인할 수 있나요?',
    cases:pair([step('클릭 한 번에 한 개', {kind:'click',target:add},read(count,'text','1개'))],[
      step('Enter 한 번',press('Enter',add),read(count,'text','1개')),
      step('Space 한 번',press('Space'),read(count,'text','2개'),read(add,'focused',true)),
    ]),
  },
];

export function taskCheck(task: ReviewTask, other?: unknown) {
  const fingerprint = createHash('sha256').update(`component-lab/1:${task.id}`).digest('hex');
  const contract = componentCheck(other === undefined ? {schema:'component-check/1', fingerprint, component:task.id,
    width: 390, question:task.question, cases:task.cases} : other, fingerprint);
  if (contract.check.component !== task.id) throw Error('검토할 컴포넌트가 다릅니다.');
  return contract;
}
