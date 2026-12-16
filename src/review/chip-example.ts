import { chips, removableChip } from '../../system/index.ts';

export function chipExample(labels: readonly string[]) {
  const root = document.createElement('div');
  root.className = 'chip-example';
  const options = chips('filter', '선택형', labels.map((label, i) => ({
    value: label, label, checked: i < 2,
  })), true);
  const applied = document.createElement('fieldset');
  applied.className = 'ds-choices';
  const legend = document.createElement('legend');
  legend.textContent = '해제형';
  const inputs = options.querySelectorAll('input');
  function sync() {
    applied.replaceChildren(legend);
    for (const input of inputs) {
      if (!input.checked) continue;
      const chip = removableChip(input.value, () => {
        const neighbor = chip.nextElementSibling ?? chip.previousElementSibling;
        input.checked = false;
        chip.remove();
        if (neighbor instanceof HTMLButtonElement) neighbor.focus();
        else {
          applied.append('선택한 조건이 없습니다.');
          input.focus();
        }
      });
      applied.append(chip);
    }
    if (!applied.querySelector('button')) applied.append('선택한 조건이 없습니다.');
  }
  options.addEventListener('change', sync);
  sync();
  root.append(options, applied);
  return root;
}
