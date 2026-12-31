import type { ReviewTask } from './review-tasks.ts';

export type LabItem = Omit<ReviewTask, 'cases'> & {revision: string; checkId: string};
type Verdict = 'keep' | 'change' | 'hold';
interface Judgment {
  schema: 'component-judgment/1';
  component: string;
  revision: string;
  checkId: string;
  verdict: Verdict | null;
  note: string;
  updatedAt: string;
}

// Serialized into the review web. No fetch, beacon, polling, or server-side
// copy. The only inputs kept are the reviewer's explicit decisions and notes.
export function mountJudgments(items: LabItem[]) {
  const labels = {keep:'유지', change:'수정 필요', hold:'보류'};
  const prefix = 'gyol:component-review:1:';
  const byId = (id: string) => document.getElementById(id)!;
  const list = byId('list');
  const picker = byId('picker') as HTMLSelectElement;
  const frame = document.querySelector('iframe')!;
  const meter = document.querySelector('progress')!;
  const votes = Array.from(document.querySelectorAll<HTMLInputElement>('input[name=verdict]'));
  const note = byId('note') as HTMLTextAreaElement;
  const saved = byId('saved');
  const dialog = document.querySelector('dialog')!;
  const next = byId('next') as HTMLButtonElement;
  const back = byId('back') as HTMLButtonElement;
  const reset = byId('resetVote');
  const records = byId('records');
  const entries = new Map<string, Judgment[]>();
  const blocked = new Set<string>();
  const unsaved = new Set<string>();
  let current = items[0];
  let observer: ResizeObserver | undefined;
  function read(item: LabItem) {
    try {
      const data = JSON.parse(localStorage.getItem(prefix + item.id) ?? '[]');
      if (!Array.isArray(data) || !data.every(row => row?.schema === 'component-judgment/1' &&
        row.component === item.id && typeof row.revision === 'string' && /^[a-f0-9]{64}$/.test(row.revision) &&
        typeof row.checkId === 'string' && /^[a-f0-9]{64}$/.test(row.checkId) &&
        (row.verdict === null || typeof row.verdict === 'string' && Object.hasOwn(labels, row.verdict)) &&
        typeof row.note === 'string' && row.note.length <= note.maxLength && typeof row.updatedAt === 'string' &&
        Number.isFinite(Date.parse(row.updatedAt)))) {
        blocked.add(item.id);
        return;
      }
      entries.set(item.id, data);
      blocked.delete(item.id);
    } catch (error) {
      if (!(error instanceof SyntaxError || error instanceof DOMException)) throw error;
      blocked.add(item.id);
    }
  }
  function active(item: LabItem) {
    return entries.get(item.id)?.find(r => r.revision === item.revision && r.checkId === item.checkId);
  }
  function status() {
    const row = active(current);
    saved.toggleAttribute('data-error', blocked.has(current.id) || unsaved.has(current.id));
    const message = blocked.has(current.id) ? '기존 기록을 읽을 수 없어 덮어쓰지 않았습니다. 저장소 설정을 확인하세요.' :
      unsaved.has(current.id) ? '저장할 수 없습니다. 이 창을 닫기 전에 메모를 따로 보관하세요.' :
      row ? '이 브라우저에 저장됨 · ' + new Date(row.updatedAt).toLocaleTimeString('ko-KR', {hour:'2-digit',minute:'2-digit'}) : '아직 기록하지 않았어요.';
    if (saved.textContent !== message) saved.textContent = message;
    reset.hidden = !row?.verdict;
  }
  function refresh() {
    let count = 0;
    items.forEach((item,i) => {
      const row = active(item);
      const button = list.children[i] as HTMLButtonElement;
      if (item === current) button.setAttribute('aria-current','true');
      else button.removeAttribute('aria-current');
      button.dataset.verdict = row?.verdict ?? '';
      const state = blocked.has(item.id) || unsaved.has(item.id) ? '저장 오류' : row?.verdict ? labels[row.verdict] :
        row?.note ? '메모' : entries.get(item.id)?.length ? '재검토' : '';
      button.querySelector('small')!.textContent = state;
      picker.options[i].textContent = `${i + 1}. ${item.name}${state ? ` · ${state}` : ''}`;
      if (row?.verdict && !unsaved.has(item.id) && !blocked.has(item.id)) count++;
    });
    meter.value = count;
    byId('progress').textContent = `${count} / ${items.length}`;
    status();
  }
  function save() {
    const {id,revision,checkId} = current;
    const verdict = votes.find(v => v.checked)?.value as Verdict | undefined;
    const existing = active(current);
    const errorBefore = unsaved.has(id);
    const history = (entries.get(id) ?? []).filter(r => r !== existing);
    if (verdict || note.value) history.unshift({schema:'component-judgment/1', component:id, revision, checkId,
      verdict:verdict ?? null, note:note.value, updatedAt:new Date().toISOString()});
    entries.set(id,history);
    if (!blocked.has(id)) {
      try {
        if (history.length) localStorage.setItem(prefix + id, JSON.stringify(history));
        else localStorage.removeItem(prefix + id);
        unsaved.delete(id);
      } catch (error) {
        if (!(error instanceof DOMException)) throw error;
        unsaved.add(id);
      }
    }
    // Typing in the same note should not redraw navigation on every keystroke.
    if (existing?.verdict !== (verdict ?? null) || !!existing?.note !== !!note.value || errorBefore !== unsaved.has(id)) refresh();
    else status();
  }
  function showVote() {
    const row = active(current);
    for (const radio of votes) radio.checked = radio.value === row?.verdict;
    note.value = row?.note ?? '';
    const prior = entries.get(current.id)?.find(r => r !== row);
    const old = byId('previousVote');
    old.hidden = !prior;
    old.textContent = prior ? `이전 버전 · ${prior.verdict ? labels[prior.verdict] : '메모'}${prior.note ? ' — ' + prior.note : ''}` : '';
  }
  function preview() {
    observer?.disconnect();
    frame.title = current.name + ' 조작 예시';
    frame.contentWindow!.location.replace(`/demo/${current.id}`);
  }
  frame.onload = () => {
    const content = frame.contentDocument?.querySelector('main');
    if (!content) return;
    observer?.disconnect();
    observer = new ResizeObserver(() => {
      frame.style.height = `${Math.ceil(content.getBoundingClientRect().height) + 2}px`;
    });
    observer.observe(content);
  };
  function select(item: LabItem, focus: boolean) {
    current = item;
    const i = items.indexOf(item);
    picker.value = item.id;
    byId('task').textContent = item.name;
    byId('identity').textContent = item.id;
    byId('question').textContent = item.question;
    byId('instructions').textContent = item.instruction;
    back.disabled = i === 0;
    next.textContent = i === items.length - 1 ? '내 판단 확인' : '다음 →';
    preview();
    showVote();
    refresh();
    if (focus) {
      byId('task').focus({preventScroll:true});
      byId('review').scrollIntoView({block:'nearest'});
    }
  }
  function go(item: LabItem) {
    if (current === item) {
      byId('task').focus();
      return;
    }
    // A queued hashchange would let a quick decision land on the old task.
    history.pushState(null, '', `#component-${item.id}`);
    select(item,true);
  }
  function showRecords() {
    records.replaceChildren();
    for (const item of items) {
      for (const row of entries.get(item.id) ?? []) {
        const li = document.createElement('li');
        li.dataset.component = item.id;
        li.dataset.revision = row.revision;
        li.dataset.checkId = row.checkId;
        li.dataset.verdict = row.verdict ?? '';
        li.dataset.current = String(active(item) === row);
        const title = document.createElement('button');
        title.textContent = `${item.name} · ${row.verdict ? labels[row.verdict] : '메모만'}${active(item) === row ? '' : ' (이전 버전)'}`;
        title.onclick = () => { dialog.close(); go(item); };
        const text = document.createElement('p');
        text.textContent = row.note;
        const time = document.createElement('time');
        time.dateTime = row.updatedAt;
        time.textContent = new Date(row.updatedAt).toLocaleString('ko-KR');
        li.append(title,text,time);
        records.append(li);
      }
    }
    byId('empty').hidden = !!records.childElementCount;
    if (!dialog.open) dialog.showModal();
  }
  meter.max = items.length;
  for (const [i,item] of items.entries()) {
    read(item);
    const b = document.createElement('button');
    const index = document.createElement('span');
    index.textContent = String(i + 1).padStart(2,'0');
    b.append(index,item.name,document.createElement('small'));
    b.onclick = () => go(item);
    list.append(b);
    picker.add(new Option(item.name,item.id));
  }
  for (const radio of votes) radio.onchange = save;
  note.oninput = save;
  reset.onclick = () => { for (const radio of votes) radio.checked = false; save(); votes[0].focus(); };
  picker.onchange = () => go(items[picker.selectedIndex]);
  byId('showRecords').onclick = showRecords;
  byId('restart').onclick = preview;
  back.onclick = () => go(items[items.indexOf(current) - 1]);
  next.onclick = () => {
    const after = items[items.indexOf(current) + 1];
    if (after) go(after);
    else showRecords();
  };
  window.addEventListener('storage', event => {
    const item = items.find(t => event.key === prefix + t.id);
    if (!item || unsaved.has(item.id)) return;
    read(item);
    if (current === item) showVote();
    refresh();
    if (dialog.open) showRecords();
  });
  function openHash(focus: boolean) {
    const item = items.find(t => location.hash === `#component-${t.id}`);
    if (item || !focus || !location.hash) select(item ?? items[0], focus);
    if (location.hash === '#judgments') showRecords();
  }
  window.addEventListener('hashchange', () => openHash(true));
  openHash(false);
}
