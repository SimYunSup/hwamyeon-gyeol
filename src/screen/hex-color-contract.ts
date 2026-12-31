import type { ComponentContract } from './component-contract.ts';

export const hexColorContract: ComponentContract = {
  signature: 'hexColorInput(props: HexColorInputProps) → { element, update }',
  props: [
    ['label', 'string', null, '어떤 색을 바꾸는지 표시합니다.'],
    ['value', 'string', null, '처음 색상. #을 생략하거나 RGB 세 자리로 줄여 쓸 수 있습니다.'],
    ['alpha', 'boolean', 'false', 'RGBA 네 자리와 여덟 자리도 허용합니다. 색을 골라도 투명도는 유지합니다.'],
    ['onChange', '(value: string) => void', '없음', '유효한 색이 바뀌면 #RRGGBB 또는 #RRGGBBAA를 전달합니다. 짧은 코드는 Enter나 초점 이동으로 확정합니다.'],
    ['onInvalid', '(invalid: boolean) => void', '없음', '코드를 다 쓰지 않았거나 올바른 색으로 돌아왔을 때 알립니다. 이전 결과를 현재 값으로 표시하지 마세요.'],
  ],
  code: `import { hexColorInput } from 'hwamyeon-gyeol';
import 'hwamyeon-gyeol/styles.css';

const color = hexColorInput({
  label: '글자색', value: '#2265AD',
  onChange: value => console.log(value),
});
document.body.append(color.element);`,
  reason: '색을 직접 고르거나 HEX 코드를 입력해 한 가지 색을 수정합니다. 둘 중 한쪽이 읽기 전용이라면 양방향 입력이 아닙니다.',
  boundary: '밝기와 불투명도 조절은 사용하는 화면이 맡습니다. alpha는 제안한 옵션이며 원본의 투명도 지원을 뜻하지 않습니다.',
};
