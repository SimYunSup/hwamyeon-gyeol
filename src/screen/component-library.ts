import { readFileSync } from 'node:fs';
import * as ds from '../../system/index.ts';
import { createCardChoice } from '../../system/card-choice.ts';
import { tabTarget } from '../../system/tab-target.ts';
import { choiceCode, choiceContract, choiceExamples, contractHTML, type ChoiceExample, type ComponentContract } from './component-contract.ts';
import { mountChoicePreview } from './choice-preview.ts';
import { numberContracts } from './number-contracts.ts';
import { hexColorContract } from './hex-color-contract.ts';
import { compositionExample, compositionTemplate, mountComposition } from './composition-sheet.ts';
import { exampleResult } from './composition-example.ts';
import type { InputDesign } from './input-design.ts';
import type { TaskDesign } from './task-design.ts';
import { createSelection, createSum, taskConfig } from './task-module.ts';
import { sumText } from './sum-study.ts';
import { taskTemplate } from './task-sheet.ts';
import type { ComponentFamily } from './screen-inventory.ts';

const fieldProps: ComponentContract['props'] = [
  ['id','string',null,'레이블·안내·오류와 입력을 연결할 고유 ID'],
  ['label','string',null,'화면에 표시할 이름'],
  ['name','string','id','폼에서 사용하는 이름'],
  ['type',"'text' | 'date' | 'email' | 'search' | 'textarea'",'text','입력 형식'],
  ['hint','string','없음','입력과 연결할 도움말'],
  ['placeholder','string','없음','비어 있을 때의 입력 예시'],
  ['maxLength','number','없음','입력할 수 있는 최대 길이'],
  ['required','boolean','false','입력이 없으면 폼 제출을 막음'],
  ['disabled','boolean','false','편집과 폼 전송에서 제외'],
  ['borderless','boolean','false','상위 영역이 테두리를 제공할 때 사용'],
];
const input = (textarea:boolean) => ({
  title:textarea?'TextArea':'Input',signature:'field(options) → { root, input, setError }',props:fieldProps,
  code:textarea ? `const note = field({
  id: 'note', type: 'textarea',
  label: '추가 요청', maxLength: 200,
  hint: '200자 이내로 입력하세요.',
});
document.body.append(note.root);` : `const email = field({
  id: 'reply', type: 'email',
  label: '회신 이메일', required: true,
});
email.input.onblur = () => {
  if (!email.input.validity.valid)
    email.setError('이메일 주소를 입력하세요. 예: name@example.org');
};
document.body.append(email.root);`,
  reason:textarea?'여러 줄의 텍스트와 입력 한도를 한 입력란에서 읽을 수 있게 했습니다.':'입력 이름과 오류를 같은 입력에 연결해 수정할 위치를 알려 줍니다.',
  boundary:'필수 여부와 오류를 표시할 시점은 화면에서 정합니다. 입력을 고치면 이전 오류가 지워집니다.',
});
const nativeChoice = (multiple:boolean) => {
  const type=multiple?'checkbox':'radio';
  return {
    title:multiple?'Checkbox':'RadioButton', signature:`<input type="${type}">`,
    props:[['name','string',multiple?'없음':null,'폼에서 공유할 이름'],['value','string','on','폼에 담을 값'],
      ['checked','boolean','false','처음에 선택된 상태'],['disabled','boolean','false','편집과 폼 전송에서 제외'],
      ['change','Event','없음','새 선택은 input.checked에서 읽음']],
    code:`<fieldset>\n  <legend>${multiple?'알림 받을 곳':'기본 연락처'}</legend>\n  <label><input type="${type}" name="contact" value="email"> 이메일</label>\n  <label><input type="${type}" name="contact" value="sms"> 문자 메시지</label>\n</fieldset>`,
    reason:multiple?'각 항목의 선택과 해제는 다른 항목에 영향을 주지 않습니다.':'같은 이름을 가진 입력끼리 선택을 한 개로 제한합니다.',
    boundary:'입력과 레이블만 누를 수 있습니다. 주변 행이나 옆의 독립된 링크까지 선택 카드로 만들지 않습니다.',
  } satisfies ComponentContract & {title:string};
};

// Only known implementations get a page. A captured region is not an executable component.
const examples: Record<string, ComponentContract & {title:string}> = {
  dimensionInput:{title:'DimensionInput',...numberContracts.dimensionInput},
  sliderInput:{title:'SliderInput',...numberContracts.sliderInput},
  hexColorInput:{title:'HexColorInput',...hexColorContract},
  statusBanner: {
    title:'StatusBanner',signature:'statusBanner({ title, description, action }) → HTMLElement',
    props:[['title','string',null,'현재 상태를 한눈에 구별할 제목'],
      ['description','string',null,'지금 가능한 일이나 제한되는 작업'],
      ['action','HTMLAnchorElement | HTMLButtonElement',null,'이동은 링크로, 현재 화면에서 실행하는 일은 버튼으로 전달']],
    code:`import { statusBanner } from 'hwamyeon-gyeol';\nimport 'hwamyeon-gyeol/styles.css';\n\nconst action = document.createElement('a');\naction.href = '#componentEvidence';\naction.textContent = '사용 근거 보기';\nconst note = statusBanner({\n  title: '검토용 사본',\n  description: '원본에는 변경이 반영되지 않습니다.',\n  action,\n});\ndocument.body.append(note);`,
    reason:'상태와 지금 가능한 일을 연결해, 안내 바로 옆에서 다음 행동을 찾을 수 있게 합니다. 링크만 따로 떼면 왜 이동해야 하는지가 사라집니다.',
    boundary:'어떤 상황에 표시할지와 실제 목적지는 화면이 정합니다. 일반 메뉴, 닫기만 있는 홍보 배너, 여러 경로를 고르는 패널과 다릅니다.',
  },
  cardCheckbox:{title:'CardCheckbox', ...choiceContract('cardCheckbox', choiceExamples.cardCheckbox)},
  cardRadio:{title:'CardRadio', ...choiceContract('cardRadio', choiceExamples.cardRadio)},
  checkbox:nativeChoice(true),radio:nativeChoice(false),input:input(false),textarea:input(true),
  select: {
    title:'Select', signature:'<select> + <option>',
    props:[['name','string','없음','폼 필드 이름'],['value','string','첫 선택지의 값','현재 선택값'],
      ['disabled','boolean','false','변경과 전송에서 제외'],['change','Event','없음','선택 후 값 읽기']],
    code:`<label>표시 순서\n  <select name="sort">\n    <option value="recent">최신순</option>\n    <option value="name">이름순</option>\n  </select>\n</label>`,
    reason:'목록을 닫으면 현재 값 하나만 보여 주고, 펼쳤을 때 선택지를 비교합니다.',
    boundary:'정렬할 데이터와 다시 조회할 시점은 화면에서 결정합니다.',
  },
  toggle: {
    title:'Switch', signature:'toggleSwitch(label, checked, change)',
    props:[['label','string',null,'고정된 설정 이름'],['checked','boolean',null,'처음 켜져 있는지 여부'],['change','(checked: boolean) => void',null,'바뀐 상태 전달']],
    code:`const control = toggleSwitch('알림 받기', false,\n  checked => console.log(checked));\ndocument.body.append(control);`,
    reason:'설정 이름은 유지하면서 켜짐과 꺼짐을 바로 전환합니다.',boundary:'확정 버튼을 누르기 전까지 여러 항목을 고르는 양식과는 다릅니다.',
  },
  tabs: {
    title:'Tabs', signature:'tabs(label, items)',
    props:[['label','string',null,'탭 목록의 이름'],['items','{ label: string; panel: HTMLElement }[]',null,'탭 제목과 연결할 패널의 순서쌍']],
    code:`const items = ['진행 중', '완료'].map(label => {\n  const panel = document.createElement('p');\n  panel.textContent = label + ' 목록';\n  return {label, panel};\n});\ndocument.body.append(tabs('작업', items));`,
    reason:'같은 위치에서 내용만 교체하고 방향키로 탭과 연결된 패널을 함께 바꿉니다.',boundary:'다른 페이지로 이동하기만 하는 링크 목록이라면 탭으로 바꾸지 않습니다.',
  },
  summary: {
    title:'Disclosure', signature:'<details> + <summary>',
    props:[['summary','string',null,'접어도 남는 제목'],['내용','Node | string',null,'펼치면 보이는 본문'],['open','boolean','false','처음부터 펼칠지 여부'],['toggle','Event','없음','열림 상태가 바뀔 때 발생']],
    code:'<details>\n  <summary>작성한 내용은 어떻게 되나요?</summary>\n  이 예시에서는 외부에 전송하지 않습니다.\n</details>',
    reason:'질문은 남기고 같은 자리에서 답변을 열고 닫습니다.',boundary:'설명만 확인하는 동작이므로 대화상자로 작업을 막지 않습니다.',
  },
  dialog: {
    title:'Modal', signature:'modal(options) → HTMLDialogElement',
    props:[['id','string',null,'대화상자와 제목을 연결할 ID'],['title','string',null,'표시 제목'],['content','Node',null,'열었을 때 보여 줄 내용'],['actions','Node','없음','추가 동작'],['presentation',"'standard' | 'media'",'standard','일반 콘텐츠 또는 미디어용 배치']],
    code:`const dialog = modal({\n  id: 'preview', title: '내용 확인',\n  content: document.createTextNode('저장 전 확인입니다.'),\n});\nconst open = button('내용 확인', {\n  onClick: () => dialog.showModal(),\n});\ndocument.body.append(open, dialog);`,
    reason:'열려 있는 동안 뒤의 화면을 잠그고, 닫으면 열었던 곳으로 초점을 돌립니다.',boundary:'입력 검증과 저장, 단계 이동은 안에 들어가는 화면이 담당합니다.',
  },
  CardLink: {
    title:'CardLink',signature:'cardLink(href, content, current?)',
    props:[['href','string',null,'카드의 단일 목적지'],['content','(Node | string)[]',null,'제목과 설명 등 내용'],['current','boolean','false','현재 페이지 여부']],
    code:`const link = cardLink('#componentEvidence', ['사용 근거 보기']);\ndocument.body.append(link);`,
    reason:'전체 카드가 한 목적지로 이동하므로 한 번만 초점을 받습니다.',boundary:'카드 안에 별도 버튼이나 다른 목적지가 있다면 각각 독립된 조작으로 둡니다.',
  },
  link: {
    title:'Link',signature:'<a href="…">',props:[['href','string',null,'이동할 주소 또는 문서 위치'],['textContent','string',null,'목적지 이름']],
    code:'<a href="#componentEvidence">사용 근거 보기</a>',
    reason:'목적지가 있는 이동은 브라우저의 링크 동작을 유지합니다.',boundary:'내용을 바꾸거나 제출하는 명령은 버튼으로 구분합니다.',
  },
  card: {
    title:'Card',signature:'card(...children)',props:[['children','(Node | string)[]','[]','같은 대상에 속하는 내용']],
    code:`const title = document.createElement('strong');\ntitle.textContent = '작업 내역';\nconst summary = document.createElement('p');\nsummary.textContent = '오늘 수정한 문서 2건';\ndocument.body.append(card(title, summary));`,
    reason:'한 항목의 제목과 설명을 묶어 읽게 합니다.',boundary:'영역 자체에 클릭을 부여하지 않습니다. 이동과 선택은 각자의 동작이 있는 부품에 맡깁니다.',
  },
  badge: {
    title:'Badge',signature:'badge(label, tone?)',props:[['label','string',null,'화면에 표시할 상태'],['tone',"'brand' | 'success' | 'danger' | 'neutral' | 'attention'",'brand','상태에 맞는 강조 색상']],
    code:`document.body.append(badge('확인 완료', 'success'));`,
    reason:'상태를 색과 짧은 문구로 함께 읽게 합니다.',boundary:'사용자가 선택하거나 지우는 조건은 이 읽기 전용 표식과 구별합니다.',
  },
  button: {
    title:'Button',signature:'button(label, options?)',props:[['label','string',null,'동작을 설명하는 이름'],
      ['variant',"'primary' | 'outline' | 'soft' | 'ghost' | 'danger'",'primary','강조 수준과 위험 여부'],
      ['size',"'xs' | 'sm' | 'md' | 'lg' | 'xl'",'md','버튼 크기'],['disabled','boolean','false','동작 차단'],
      ['type',"'button' | 'submit' | 'reset'",'button','폼의 기본 동작'],['icon','Element','없음','장식용 아이콘'],['iconOnly','boolean','false','아이콘과 접근 가능한 이름이 모두 필요'],['onClick','(event: MouseEvent) => void','없음','실행할 동작']],
    code:`const count = document.createElement('output');\nlet n = 0;\nconst add = button('추가', {\n  onClick: () => { count.value = ++n + '개'; },\n});\ndocument.body.append(add, count);`,
    reason:'누르는 즉시 명령을 실행합니다. 이동, 선택 상태, 패널 교체와 구분합니다.',boundary:'실행한 결과와 다시 시도할 수 있는 조건은 화면이 정합니다.',
  },
};

type Kit=Pick<typeof ds, 'dimensionInput'|'sliderInput'|'hexColorInput'|'statusBanner'|'cardCheckbox'|'cardRadio'|'button'|'field'|'modal'|'tabs'|'toggleSwitch'|'card'|'badge'|'cardLink'>;
function mountExample(root:HTMLElement, kind:string, kit:Kit, example:ChoiceExample|undefined,
  demo:typeof mountChoicePreview, codeFor:typeof choiceCode) {
  const stage=root.querySelector<HTMLElement>('.api-stage')!;
  if (kind==='cardCheckbox'||kind==='cardRadio') return demo(root,kind,example!,kit,codeFor);
  if (kind==='hexColorInput') {
    stage.append(kit.hexColorInput({label:'글자색',value:'#2265AD'}).element);
  } else if(kind==='dimensionInput'||kind==='sliderInput'){
    const result=document.createElement('output');
    const onInvalid=(invalid:boolean)=>{result.hidden=invalid};
    const input=kind==='dimensionInput'
      ? kit.dimensionInput({label:'작업 영역',width:1200,height:800,unit:'px',onInvalid,onChange:size=>{
        result.value=`${size.width} × ${size.height} px · 비율 ${size.locked?'잠금':'해제'}`;
      }})
      : kit.sliderInput({label:'가로 위치',value:-18,min:-100,max:100,unit:'px',onInvalid,onChange:value=>{
        result.value=`가로 위치 ${value} px`;
      }});
    stage.append(input.element,result);
  } else if (kind==='statusBanner') {
    const action=document.createElement('a');
    action.href='#componentEvidence';
    action.textContent='사용 근거 보기';
    stage.append(kit.statusBanner({title:'검토용 사본',description:'원본에는 변경이 반영되지 않습니다.',action}));
  } else if (kind==='input'||kind==='textarea') {
    const note=kind==='textarea';
    const field=kit.field(note ? {id:'note',type:'textarea',label:'추가 요청',maxLength:200,hint:'200자 이내로 입력하세요.'}
      : {id:'reply',type:'email',label:'회신 이메일',required:true});
    if (!note) field.input.onblur=()=>{if(!field.input.validity.valid)field.setError('이메일 주소를 입력하세요. 예: name@example.org')};
    stage.append(field.root);
  } else if (kind==='toggle') {
    const answer=document.createElement('output');
    stage.append(kit.toggleSwitch('알림 받기',false,on=>{answer.value=on?'켜짐':'꺼짐'}),answer);
  } else if (kind==='button') {
    const count=document.createElement('output');
    let n=0;
    stage.append(kit.button('추가',{onClick:()=>{count.value=++n+'개'}}),count);
  } else if (kind==='badge') stage.append(kit.badge('확인 완료','success'));
  else if (kind==='card') {
    const heading=document.createElement('strong'),summary=document.createElement('p');
    heading.textContent='작업 내역';summary.textContent='오늘 수정한 문서 2건';
    stage.append(kit.card(heading,summary));
  } else if (kind==='CardLink') stage.append(kit.cardLink('#componentEvidence',['사용 근거 보기']));
  else if (kind==='tabs') {
    stage.append(kit.tabs('작업',['진행 중','완료'].map(label=>{
      const panel=document.createElement('p');panel.textContent=label+' 목록';return {label,panel};
    })));
  } else if (kind==='dialog') {
    const dialog=kit.modal({id:'preview',title:'내용 확인',content:document.createTextNode('저장 전 확인입니다.')});
    stage.append(kit.button('내용 확인',{onClick:()=>dialog.showModal()}),dialog);
  }
}

// The executable code comes only from this module and the bundled system, never from captured markup.
export function componentLibrary(families:readonly Pick<ComponentFamily,'kind'>[], choices:typeof choiceExamples=choiceExamples,
    designs:InputDesign[]=[], tasks:TaskDesign[]=[]) {
  const available = new Set(families.map(f=>f.kind));
  const compositions = Object.fromEntries(designs.map(d => [d.id, compositionExample(d)]));
  const proposals = tasks.map(taskTemplate).join('') + designs.map(d => compositionTemplate(d, compositions[d.id])).join('');
  const verified = tasks.filter(d => d.replay?.status === 'match');
  const configs = Object.fromEntries(verified.map(d => [d.id, taskConfig(d)]));
  const templates=proposals+Object.entries(examples).filter(([kind])=>available.has(kind)).map(([kind,spec])=>{
    const native=['link','summary','select','checkbox','radio'].includes(kind);
    const details=choices!==choiceExamples && (kind==='cardCheckbox'||kind==='cardRadio') ? choiceContract(kind,choices[kind]) : spec;
    return `<template data-component="${kind}" data-title="${spec.title}">${contractHTML(details,native?spec.code:'')}</template>`;
  }).join('');
  const styles=['../../system/styles.css','./component-sheet.css'].map(path=>readFileSync(new URL(path,import.meta.url),'utf8')).join('\n');
  if (!templates) return {templates,styles,runtime:'null'};
  const runtime=`(() => {
    const createCardChoice=${createCardChoice}, button=${ds.button}, tabTarget=${tabTarget};
    let tabSetId=0;
    const sliderInput=${ds.sliderInput};
    const kit={dimensionInput:${ds.dimensionInput},sliderInput,
      ${available.has('hexColorInput') ? `hexColorInput:${ds.hexColorInput},` : ''}
      statusBanner:${ds.statusBanner},cardCheckbox:${ds.cardCheckbox},cardRadio:${ds.cardRadio},button,field:${ds.field},modal:${ds.modal},
      tabs:${ds.tabs},toggleSwitch:${ds.toggleSwitch},card:${ds.card},cardLink:${ds.cardLink},badge:${ds.badge}};
    const examples=${JSON.stringify(choices).replaceAll('<','\\u003c')};
    ${designs.length || verified.some(d=>d.study.kind==='sum') ? `const compose=${ds.inputComposition};` : ''}
    ${tasks.length ? `const taskIds=${JSON.stringify(tasks.map(d=>d.id))},configs=${JSON.stringify(configs).replaceAll('<','\\u003c')};
    const createSum=${createSum},sumText=${sumText},createSelection=${createSelection};` : ''}
    ${designs.length ? `const compositions=${JSON.stringify(compositions).replaceAll('<','\\u003c')};
    const mountComposition=${mountComposition}, result=${exampleResult},
      convert=${designs.some(d => d.conversion) ? ds.unitInputs : 'null'};` : ''}
    return (root,kind)=>{
      ${tasks.length ? `if (taskIds.includes(kind)) {
        const config=configs[kind];
        if (!config) return;
        const demo=config.kind==='sum'?createSum(config,compose,sumText):createSelection(config,kit.cardCheckbox);
        const stage=root.querySelector('.api-stage'), reset=stage.querySelector('button');
        stage.classList.add('task-preview');
        reset.before(demo.element);
        reset.onclick=demo.reset;
        return;
      }` : ''}
      ${designs.length ? 'if (Object.hasOwn(compositions,kind)) return mountComposition(root,compositions[kind],compose,result,convert);' : ''}
      return (${mountExample})(root,kind,kit,examples[kind],${mountChoicePreview},${choiceCode});
    };
  })()`;
  return {templates,styles,runtime};
}
