import type { ComponentContract } from './component-contract.ts';
import type { DimensionInputProps, SliderInputProps } from '../../system/number-inputs.ts';

export const numberContracts = {
  dimensionInput: {
    signature:'dimensionInput(props: DimensionInputProps) → { element, update }',
    props:[
      ['label','string',null,'두 입력이 바꾸는 대상'],
      ['width','number',null,'너비 · 양의 정수'],
      ['height','number',null,'높이 · 양의 정수'],
      ['unit','string','없음','두 값에 공통으로 표시할 단위'],
      ['locked','boolean','true','잠그면 입력 한쪽을 바꿀 때 다른 쪽도 같은 비율로 계산합니다.'],
      ['max','number','없음','각 변의 최댓값. 반대쪽이 넘을 때도 변경하지 않습니다.'],
      ['disabled','boolean','false','두 입력과 잠금 전환을 함께 비활성화합니다.'],
      ['onChange','(size: { width: number; height: number; locked: boolean }) => void','없음','유효한 값 또는 잠금 상태가 바뀌면 세 값을 함께 전달합니다.'],
      ['onInvalid','(invalid: boolean) => void','없음','입력이 잘못되거나 다시 유효해졌을 때 알립니다.'],
    ],
    code:`import { dimensionInput } from 'hwamyeon-gyeol';
import 'hwamyeon-gyeol/styles.css';

const size = dimensionInput({
  label: '작업 영역', unit: 'px',
  width: 1200, height: 800, locked: true,
  onChange: ({ width, height, locked }) => {
    console.log(width, height, locked);
  },
});
document.body.append(size.element);`,
    reason:'너비와 높이는 두 값입니다. 잠갔을 때만 비율을 지키고, 해제하면 한쪽을 바꿔도 다른 값은 남습니다. 다시 잠글 때는 그때의 비율을 씁니다.',
    boundary:'한쪽을 자동으로 계산해 입력을 막는 방식과 다릅니다. 이미지를 변환하거나 인쇄 면적을 제한하는 일은 사용하는 화면이 맡습니다.',
  },
  sliderInput: {
    signature:'sliderInput(props: SliderInputProps) → { element, update }',
    props:[
      ['label','string',null,'두 입력이 함께 다루는 값의 이름'],
      ['value','number',null,'슬라이더와 숫자 칸이 공유하는 현재 값'],
      ['min','number','0','최솟값. 음수도 사용할 수 있습니다.'],
      ['max','number','100','최댓값'],
      ['step','number','1','최솟값을 기준으로 하는 간격. 예: 0.01'],
      ['unit','string','없음','표시용 단위. 실제 값은 변환하지 않습니다.'],
      ['disabled','boolean','false','슬라이더와 숫자 입력을 함께 비활성화합니다.'],
      ['onChange','(value: number) => void','없음','어느 쪽을 조작하든 유효한 값 하나를 전달합니다.'],
      ['onInvalid','(invalid: boolean) => void','없음','입력이 잘못되거나 오류가 해소됐을 때 알립니다.'],
    ],
    code:`import { sliderInput } from 'hwamyeon-gyeol';
import 'hwamyeon-gyeol/styles.css';

const offset = sliderInput({
  label: '가로 위치', unit: 'px',
  min: -100, max: 100, step: 1, value: -18,
  onChange: value => console.log(value),
});
document.body.append(offset.element);`,
    reason:'드래그로 대략 맞추고 숫자로 정밀하게 고칩니다. 두 조작의 범위·간격·현재값이 같으며 한쪽을 바꾸면 다른 쪽도 바뀝니다.',
    boundary:'옆에 숫자가 표시돼도 읽기 전용이면 일반 슬라이더입니다. 그림자 위치나 품질 같은 이름과 단위, 적용 결과는 호출부가 정합니다.',
  },
} as const satisfies Record<'dimensionInput'|'sliderInput',ComponentContract>;

// The API tables cannot silently omit a newly added public prop.
type PropertyNames<T extends keyof typeof numberContracts> = typeof numberContracts[T]['props'][number][0];
type Complete<T extends never> = T;
export type NumberContractCoverage = Complete<
  Exclude<keyof DimensionInputProps,PropertyNames<'dimensionInput'>> | Exclude<PropertyNames<'dimensionInput'>,keyof DimensionInputProps> |
  Exclude<keyof SliderInputProps,PropertyNames<'sliderInput'>> | Exclude<PropertyNames<'sliderInput'>,keyof SliderInputProps>
>;
