import {
  button,
  cardLink,
  carousel,
  field,
  linkDropdown,
  modal,
  notification,
  popover,
  selection,
  tabs,
  pagination,
  spinner,
  stepIndicator,
  stepper,
  stepSlider,
  toggleSwitch,
  tooltip,
} from '../../system/index.ts';
import { chipExample } from './chip-example.ts';

export interface PreviewItem {
  name: string;
  image: string;
  description: string;
  url: string;
}

export interface RatingExample {
  label: string;
  source: string;
  control: HTMLElement;
}

export function controlExamples(
  choices: string[],
  links: [string, string][],
  items: PreviewItem[],
  labels?: readonly string[],
  rating?: RatingExample,
  sources: Readonly<Record<string, readonly string[]>> = {},
) {
  const examples: {
    name: string;
    code: string;
    note: string;
    root: HTMLElement;
  }[] = [];
  function add(name: string, code: string, note: string, render: (screens: readonly string[]) => HTMLElement[]) {
    const screens = sources[code];
    if (!screens?.length) return;
    const root = document.createElement('div');
    root.className = 'control-example';
    root.dataset.example = code;
    root.append(...render(screens));
    examples.push({ name, code, note, root });
  }
  function output(text: string) {
    const el = document.createElement('output');
    el.textContent = text;
    return el;
  }
  const memo = sources.Textarea?.length ? field({
    id: 'sample-note',
    type: 'textarea',
    label: '메모',
    maxLength: 80,
    placeholder: '메모를 입력하세요',
  }) : undefined;
  let counter: HTMLOutputElement | undefined;
  add('스위치', 'Switch', '상태를 즉시 전환', () => {
    const state = output(memo ? '켜짐' : '메모 예시 · 5 / 80');
    const control = toggleSwitch('입력 글자 수 표시', true, (checked) => {
      if (counter) {
        state.textContent = checked ? '켜짐' : '꺼짐';
        counter.hidden = !checked;
      } else {
        state.textContent = checked ? '메모 예시 · 5 / 80' : '메모 예시';
      }
    });
    return [control, state];
  });
  if (memo) {
    add('텍스트 영역', 'Textarea', '여러 줄 입력 · 최대 80자', () => {
      const count = output('0 / 80');
      counter = count;
      memo.input.oninput = () => {
        count.textContent = `${memo.input.value.length} / 80`;
      };
      return [memo.root, count];
    });
  }

  add('칩', 'Chip', '선택과 해제 · 같은 값 연동', (screens) => [
    chipExample(choices.length ? choices : screens),
  ]);
  add('수량 조절', 'Quantity toggle', '직접 입력 · 1~10개', () => {
    const quantity = output('2개');
    const quantityControl = stepper({
      label: '수량',
      value: 2,
      min: 1,
      max: 10,
      onChange: (value) => {
        quantity.textContent = value + '개';
      },
    });
    return [quantityControl, quantity];
  });
  let setPageSize: ((size: number) => void) | undefined;
  add('슬라이더', 'Slider', '쪽당 표시할 항목 수', () => {
    const range = stepSlider({
      label: '한 쪽에 표시할 수',
      options: ['1', '2', '3', '4', '5'],
      index: 2,
      onChange: (i) => setPageSize?.(i + 1),
    });
    return [range.root];
  });
  add('페이지네이션', 'Pagination', '화면 범위 변경', () => {
    const list = document.createElement('div');
    list.className = 'example-pages';
    const pages = output('');
    function updatePage(size: number, current: number) {
      function show(n: number) {
        pages.textContent = `전체 15개 중 ${(n - 1) * size + 1}~${Math.min(n * size, 15)}번째`;
      }
      list.replaceChildren(pagination('항목 페이지', Math.ceil(15 / size), current, show));
      show(current);
    }
    setPageSize = (size) => updatePage(size, 1);
    updatePage(3, 2);
    return [list, pages];
  });
  add('툴팁', 'Tooltip', '초점 또는 마우스 · Esc', () => {
    const info = button('글자 수 안내', {
      variant: 'outline',
      onClick: () => (memo?.input ?? info).focus(),
    });
    const tip = tooltip(info, '메모는 80자까지 입력할 수 있습니다.');
    return memo ? [tip, output('선택하면 메모로 이동')] : [tip];
  });
  if (labels?.length) add('단계 표시기', 'Step indicator', '현재 단계 표시', () => {
    const steps = labels;
    const area = document.createElement('div');
    let index = steps.length > 2 ? 1 : 0;
    function refresh() {
      area.replaceChildren(stepIndicator(steps, index));
      prev.disabled = index === 0;
      next.disabled = index === steps.length - 1;
    }
    const prev = button('이전 단계', {
      variant: 'outline',
      onClick: () => {
        index--;
        refresh();
        if (prev.disabled) next.focus();
      },
    });
    const next = button('다음 단계', {
      onClick: () => {
        index++;
        refresh();
        if (next.disabled) prev.focus();
      },
    });
    refresh();
    return [area, prev, next];
  });
  add('스피너', 'Spinner', '처리 중 상태 예시', () => {
    const loading = spinner('진행 중');
    const motion = toggleSwitch('진행 표시', true, (checked) => {
      loading.hidden = !checked;
    });
    return [motion, loading];
  });
  add('토스트', 'Toast', '5초 후 자동 닫힘', () => {
    const toast = notification();
    if (!memo) {
      const show = button('알림 표시', {
        variant: 'outline',
        onClick: () => toast.show('알림을 확인했습니다.'),
      });
      return [show, toast.root];
    }
    const save = button('메모 임시 보관', {
      variant: 'outline',
      onClick: () => {
        memo.input.defaultValue = memo.input.value;
        toast.show('현재 화면에 메모를 보관했습니다.');
      },
    });
    const reset = button('보관한 메모 복원', {
      variant: 'ghost',
      onClick: () => {
        memo.input.value = memo.input.defaultValue;
        memo.input.dispatchEvent(new Event('input'));
        memo.input.focus();
      },
    });
    return [save, reset, toast.root];
  });
  add('스낵바', 'Snackbar', '실행 취소가 있는 알림', () => {
    const snack = notification();
    const note = memo?.input ?? output('메모 예시');
    const remove = button('메모 지우기', {
      variant: 'outline',
      onClick: () => {
        const previous = note.value;
        note.value = '';
        memo?.input.dispatchEvent(new Event('input'));
        if (!memo) remove.disabled = true;
        snack.show('메모를 지웠습니다.', {
          label: '실행 취소',
          run: () => {
            note.value = previous;
            memo?.input.dispatchEvent(new Event('input'));
            remove.disabled = false;
            (memo?.input ?? remove).focus();
          },
        });
      },
    });
    return memo ? [remove, snack.root] : [note, remove, snack.root];
  });
  function destinations(screens: readonly string[]) {
    if (!links.length) return screens.map((name) => {
      const label = document.createElement('span');
      label.textContent = name;
      return label;
    });
    return links.map(([name, url]) => {
      const link = document.createElement('a');
      link.textContent = name;
      link.href = url;
      return link;
    });
  }
  function preview(item: PreviewItem) {
    const image = new Image();
    image.alt = '';
    image.src = item.image;
    const label = document.createElement('span');
    const caption = document.createElement('small');
    caption.textContent = item.description;
    label.append(item.name, caption);
    const link = cardLink(item.url, [image, label]);
    link.classList.add('preview-item');
    return link;
  }
  if (choices.length) add('분할 선택', 'Segmented control', '하나만 선택', () => {
    const selected = output(choices[0]);
    const group = selection('분할 선택', choices, (index) => {
      selected.value = choices[index];
    });
    return [group, selected];
  });
  add('탭', 'Tabs', '연결된 패널 전환 · 방향키 이동', (screens) => {
    const tabItems = destinations(screens).map((link) => {
      const panel = document.createElement('div');
      if (link instanceof HTMLAnchorElement) {
        const address = new URL(link.href);
        panel.append(link, `　${address.hostname}${address.pathname}`);
      } else {
        panel.append('참고 화면 · ', link);
      }
      return { label: link.textContent!, panel };
    });
    return [tabs('화면별 경로', tabItems)];
  });
  if (links.length) {
    add('링크 드롭다운', 'LinkDropdown', '현재 링크와 다른 목적지 펼침 분리', () => [
      linkDropdown('다른 화면 보기', links[0][1], links.map(([name, href]) => ({ name, href }))),
    ]);
  }
  if (items.length || links.length) {
    add('카드 링크', 'CardLink', '카드 전체가 하나의 목적지', () =>
      items.length
        ? items.slice(0, 2).map(preview)
        : links.slice(0, 2).map(([name, href]) => cardLink(href, [name])),
    );
  }
  add('펼침 영역', 'Disclosure', '현재 위치에서 접기와 펼치기', (screens) => {
    const disclosure = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = items[0]?.name ?? '참고 화면';
    disclosure.open = true;
    disclosure.append(summary, items.length ? preview(items[0]) : screens.join(' · '));
    return [disclosure];
  });
  add('캐러셀', 'Carousel', '한 묶음씩 이동 · 처음과 끝', (screens) => {
    const slides = items.length ? items.map(preview) : destinations(screens);
    return [carousel('목록 미리보기', slides, slides.length > 2 ? 2 : 1)];
  });
  add('팝오버', 'Popover', '버튼 옆에 열기 · 바깥 클릭으로 닫기', (screens) => {
    const trigger = button('바로가기 목록', { variant: 'outline' });
    const shortcuts = document.createElement('nav');
    shortcuts.ariaLabel = '바로가기';
    shortcuts.append(...destinations(screens));
    return [trigger, popover(trigger, shortcuts)];
  });
  add('대화상자', 'Dialog', '열림 예시 · 모달에서 초점 복귀', (screens) => {
    const dialog = modal({
      id: 'base-dialog',
      title: '미리보기',
      content: items.length ? preview(items[1] ?? items[0]) : document.createTextNode(screens.join(' · ')),
    });
    const launch = button('대화상자 열기', {
      variant: 'outline',
      onClick: () => {
        if (dialog.open) dialog.close();
        dialog.showModal();
      },
    });
    return [launch, dialog];
  });
  if (rating) add('등급 표시', 'Rating', rating.label, () => [rating.control]);
  return examples;
}
