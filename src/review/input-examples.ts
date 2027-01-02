import { button, inputComposition, unitInputs } from '../../system/index.ts';

function withReset(control: {element: HTMLFieldSetElement; reset(): void}) {
  const reset = button('초기화', {variant: 'outline', size: 'sm', onClick: control.reset});
  reset.style.marginTop = 'var(--ds-space-3)';
  control.element.append(reset);
  return control.element;
}

export function inputCompositionExample() {
  const order = inputComposition({
    fields: [
      {id: 'price', label: '단가 (원)', kind: 'number', min: 0, max: null, targets: ['total']},
      {id: 'quantity', label: '수량 (개)', kind: 'number', min: 1, max: 99, targets: ['total']},
    ],
    outputs: [{id: 'total', label: '합계', kind: 'output'}],
  });
  return withReset(order({
    label: '주문 금액',
    values: {price: 12500, quantity: 2},
    render: (_, {price, quantity}) => `${(price * quantity).toLocaleString('ko-KR')}원`,
  }));
}

export function unitInputsExample() {
  const length = unitInputs({
    fields: [
      {id: 'm', label: '미터 (m)', scale: 1, offset: 0, min: 0, step: 0.0001},
      {id: 'cm', label: '센티미터 (cm)', scale: 100, offset: 0, min: 0, step: 0.01},
    ],
    rules: [
      {source: 'm', target: 'cm', format: {digits: 2, trim: true}},
      {source: 'cm', target: 'm', format: {digits: 4, trim: true}},
    ],
  });
  return withReset(length({label: '길이 변환'}));
}
