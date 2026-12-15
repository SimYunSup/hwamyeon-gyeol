import './feedback.ts';
import {feedbackViews,type Feedback} from './feedback-model.ts';
import { esc } from './escape.ts';
import type { Study } from './generate.ts';
import { dateStamp, publishedStudy, reportView } from './requests.ts';

const statusText = {
  pending: '승인 대기', running: '분석 중', failed: '분석 실패', ready: '공개 검토 중', published: '공개 완료', rejected: '반려',
};
interface Receipt {
  state: keyof typeof statusText;
  host: string;
  created: number;
  updated: number;
  report: Study | null;
  catalog?: string;
}
interface Entry extends Omit<Receipt, 'report'> {
  seq: number;
  id: string;
  url: string;
  note: string;
}

function element<T extends HTMLElement = HTMLElement>(id: string) {
  return document.getElementById(id) as T;
}

class RequestError extends Error {}

async function api<T>(route: string, body?: object, token?: string): Promise<T> {
  const headers = new Headers();
  if (body) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const response = await fetch(`/api/${route}`, {
    method: body ? 'POST' : 'GET', headers, redirect: 'error', body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    const { error } = await response.json() as { error: string };
    throw new RequestError(error);
  }
  return response.json() as Promise<T>;
}

function message(error: unknown) {
  return error instanceof RequestError ? error.message : '요청을 처리하지 못했습니다. 연결을 확인하고 다시 시도하세요.';
}

class RequestCenter extends HTMLElement {
  private events?:AbortController;
  connectedCallback(){
    this.events=new AbortController();
    const {signal}=this.events;
    const application=this.querySelector<HTMLDialogElement>('#request')!;
    const receipt=this.querySelector<HTMLDialogElement>('#receipt')!;
    const receiptId=this.querySelector<HTMLInputElement>('#receipt-id')!;
    const result=this.querySelector<HTMLElement>('#receipt-result')!;
    const panel=document.getElementById('private');
    if(panel)initOwner(panel,receiptId,result,signal);
const starter = document.querySelector<HTMLFormElement>('#request-starter');
const quickUrl = document.querySelector<HTMLInputElement>('#quick-url');
const requestUrl = this.querySelector<HTMLInputElement>('#request-url')!;
for (const dialog of this.querySelectorAll<HTMLDialogElement>('dialog')) {
  dialog.querySelector<HTMLButtonElement>('.close')!.onclick = () => dialog.close();
}
function openRequest() {
  if (quickUrl) requestUrl.value = quickUrl.value.trim();
  application.querySelector('.request-error')!.textContent = '';
  application.showModal();
}
if (starter && quickUrl) {
  starter.addEventListener('submit',event => {event.preventDefault(); openRequest();},{signal});
  requestUrl.oninput = () => {quickUrl.value = requestUrl.value;};
}
for (const trigger of document.querySelectorAll('#apply, #reports-apply')) trigger.addEventListener('click',openRequest,{signal});
document.querySelector('#lookup')?.addEventListener('click',()=>receipt.showModal(),{signal});
const receiptError = receipt.querySelector<HTMLElement>('.request-error')!;
const form = application.querySelector('form')!;
form.onsubmit = async event => {
  event.preventDefault();
  const submit = form.querySelector('button')!;
  const error = form.querySelector<HTMLElement>('.request-error')!;
  const fields = new FormData(form);
  submit.disabled = true;
  error.textContent = '신청을 보내고 있습니다.';
  try {
    const { id } = await api<{ id: string }>('requests', {
      url: fields.get('url'), note: fields.get('note'),
    });
    form.reset();
    error.textContent = '';
    starter?.reset();
    application.close();
    receiptId.value = id;
    receiptError.textContent = '';
    result.innerHTML = `<strong>신청을 접수했습니다.</strong><p>나중에 진행 상황을 확인하려면 위 접수 번호를 따로 보관하세요. 이 페이지를 닫으면 번호가 사라집니다.</p><button id="copy-receipt">접수 번호 복사</button>`;
    const copy = result.querySelector('button')!;
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(id);
        copy.textContent = '복사했습니다';
      } catch {
        receiptId.select();
        copy.textContent = '선택한 번호를 직접 복사하세요';
      }
    };
    receipt.showModal();
  } catch (cause) {
    error.textContent = message(cause);
  } finally {
    submit.disabled = false;
  }
};

receiptId.oninput = () => {
  result.replaceChildren();
  receiptError.textContent = '';
};
const lookup = receipt.querySelector('form')!;
lookup.onsubmit = async event => {
  event.preventDefault();
  const id = receiptId.value.trim().toLowerCase();
  result.replaceChildren();
  if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id)) {
    receiptError.textContent = '하이픈을 포함한 접수 번호 36자를 확인하세요.';
    return;
  }
  const submit = lookup.querySelector('button')!;
  submit.disabled = true;
  receiptError.textContent = '';
  result.textContent = '조회 중입니다.';
  try {
    const row = await api<Receipt>(`requests/${id}`);
    if (receiptId.value.trim().toLowerCase() !== id) return;
    result.innerHTML = `<strong>${esc(row.host)} · ${statusText[row.state]}</strong>
      <p>신청 ${dateStamp(row.created)} · 마지막 처리 ${dateStamp(row.updated)}</p>
      ${row.report ? reportView(row.report) : ''}`;
  } catch (cause) {
    if (receiptId.value.trim().toLowerCase() !== id) return;
    result.replaceChildren();
    receiptError.textContent = message(cause);
  } finally {
    submit.disabled = false;
  }
};

  }
  disconnectedCallback(){this.events?.abort()}
}
customElements.define('gyol-request-center',RequestCenter);

function initOwner(panel: HTMLElement,receiptId:HTMLInputElement,result:HTMLElement,signal:AbortSignal) {
const review = element<HTMLDialogElement>('review');
review.querySelector<HTMLButtonElement>('.close')!.onclick=()=>review.close();
const queue = element('queue');
const notice = element('owner-status');
const reviewContent = element('review-content');
const reviewError = review.querySelector<HTMLElement>('.request-error')!;
const publish = element<HTMLButtonElement>('publish');
const studies = element('studies');
interface Session {
  token: string;
  cursors: number[];
  rows: Entry[];
  busy: boolean;
  timer?: number;
}
let owner: Session | undefined;
const inbox=element('feedback-list');
const more=element<HTMLButtonElement>('feedback-more');
const refresh=element<HTMLButtonElement>('feedback-refresh');
let cursor=0;
async function loadFeedback(append=false){
  const session=owner;
  if(!session || refresh.disabled)return;
  more.disabled=refresh.disabled=true;
  try{
    const rows=await api<Feedback[]>(`admin/feedback${append?`?before=${cursor}`:''}`,undefined,session.token);
    if(session!==owner)return;
    if(!append)inbox.replaceChildren();
    for(const row of rows){
      const item=document.createElement('article');
      item.className='request-entry';
      item.innerHTML=`<strong>${esc(row.label)} · ${feedbackViews[row.view]} · ${esc(row.kind)}</strong> ${dateStamp(row.created)}<p>${esc(row.note)}</p>`;
      inbox.appendChild(item);
    }
    if(!inbox.children.length)inbox.textContent='접수된 피드백이 없습니다.';
    cursor=rows.at(-1)?.seq??0;
    more.hidden=rows.length<30;
  }catch(error){
    if(session===owner)notice.textContent=message(error);
  }finally{
    if(session===owner)more.disabled=refresh.disabled=false;
  }
}
more.onclick=()=>loadFeedback(true);
refresh.onclick=()=>loadFeedback();

function retryable(row: Entry) {
  return row.state === 'failed' || (row.state === 'running' && Date.now() / 1000 > row.updated + 120);
}

function entry(row: Entry, index: number) {
  const state = row.state;
  return `<article class="request-entry" data-index="${index}">
    <div class="head"><strong>${esc(row.host)}</strong><span>${statusText[state]}</span></div>
    <small>신청 ${dateStamp(row.created)} · 마지막 처리 ${dateStamp(row.updated)} · ${esc(row.id)}</small>
    ${row.url ? `<p dir="ltr">${esc(row.url)}</p>` : ''}${row.note ? `<p><bdi>${esc(row.note)}</bdi></p>` : ''}
    <div class="request-actions">
      ${state === 'pending' ? '<button class="primary" data-action="approve">승인 후 분석</button>' : ''}
      ${retryable(row) ? '<button data-action="approve">분석 재시도</button>' : ''}
      ${state === 'ready' || state === 'published' ? '<button data-action="inspect">분석 결과 검토</button>' : ''}
      ${state === 'published' ? '<button data-action="withdraw">공개 철회</button>' : ''}
      ${['pending', 'failed', 'ready'].includes(state) ? '<button data-action="reject">반려</button>' : ''}
    </div>
  </article>`;
}

function renderQueue(session: Session) {
  const { rows, cursors } = session;
  queue.innerHTML = rows.map(entry).join('');
  notice.textContent = rows.length ? '' : cursors.length === 1 ? '접수된 신청이 없습니다.' : '더 이상 신청이 없습니다.';
  element('owner-pages').hidden = cursors.length === 1 && rows.length < 50;
  element('owner-prev').hidden = cursors.length === 1;
  element('owner-next').hidden = rows.length < 50;
  element('owner-page').textContent = `${cursors.length}페이지`;
}

async function manage(action: string, index = -1) {
  const session = owner;
  if (!session || session.busy) return;
  const { rows, token, cursors } = session;
  const row = rows[index];
  if (action === 'reject' && !confirm(`${row.host} 신청을 반려하고 주소·메모·분석 결과를 삭제할까요?`)) return;
  if (action === 'withdraw' && !confirm(`${row.host} 분석 결과를 비공개로 전환할까요?`)) return;
  session.busy = true;
  window.clearTimeout(session.timer);
  session.timer = undefined;
  reviewError.textContent = '';
  publish.disabled = true;
  notice.textContent = '처리 중입니다.';
  queue.inert = true;
  try {
    if (action === 'inspect') {
      const study = await api<Study>(`admin/${row.id}`, undefined, token);
      if (session !== owner) return;
      notice.textContent = '';
      reviewContent.innerHTML = `<strong>${esc(row.host)}</strong>${reportView(study)}`;
      publish.hidden = row.state !== 'ready';
      publish.onclick = () => manage('publish', index);
      review.showModal();
    } else if (['approve', 'publish', 'withdraw', 'reject'].includes(action)) {
      await api(`admin/${row.id}/${action}`, {}, token);
      if (session !== owner) return;
      review.close();
      if (action === 'reject') row.url = row.note = '';
      if (receiptId.value.toLowerCase() === row.id) result.replaceChildren();
      if (action === 'withdraw') {
        for (const study of studies.children) {
          if (study.getAttribute('data-study') === row.id) { study.remove(); break; }
        }
      }
      const updated = await api<Receipt>(`requests/${row.id}`);
      if (session !== owner) return;
      row.state = updated.state;
      row.updated = updated.updated;
      if (action === 'publish' && updated.report) {
        studies.insertAdjacentHTML('afterbegin', publishedStudy(row.id, updated.host, updated.updated, updated.report,updated.catalog));
      }
      renderQueue(session);
      notice.textContent = `${row.host} · ${statusText[row.state]}`;
    } else {
      const before = action === 'next' ? rows.at(-1)!.seq : cursors.at(action === 'prev' ? -2 : -1)!;
      const page = await api<Entry[]>(before ? `admin?before=${before}` : 'admin', undefined, token);
      if (session !== owner) return;
      if (action === 'next') cursors.push(before);
      if (action === 'prev') cursors.pop();
      session.rows = page;
      renderQueue(session);
      if (action === 'next' || action === 'prev') panel.scrollIntoView();
    }
  } catch (cause) {
    if (session !== owner) return;
    (review.open ? reviewError : notice).textContent = message(cause);
    return;
  } finally {
    if (session === owner) {
      session.busy = false;
      queue.inert = false;
      publish.disabled = false;
    }
  }
  if (!review.open) scheduleUpdates(session);
}

// Refresh only active analyses. A manual action supersedes an outstanding poll.
function scheduleUpdates(session: Session) {
  const active = session.rows.filter(row => row.state === 'running' && !retryable(row));
  if (!active.length) return;
  const timer = window.setTimeout(async () => {
    try {
      for (const row of active) {
        const updated = await api<Receipt>(`requests/${row.id}`);
        if (owner !== session || session.timer !== timer) return;
        row.state = updated.state;
        row.updated = updated.updated;
        if (row.state !== 'running' || retryable(row)) {
          const index = session.rows.indexOf(row);
          queue.children[index].outerHTML = entry(row, index);
          notice.textContent = `${row.host} · ${statusText[row.state]}`;
        }
      }
      scheduleUpdates(session);
    } catch (cause) {
      if (owner === session && session.timer === timer) notice.textContent = message(cause);
    }
  }, 5000);
  session.timer = timer;
}

queue.onclick = event => {
  const button = (event.target as Element).closest<HTMLButtonElement>('button[data-action]');
  if (button) void manage(button.dataset.action!, Number(button.closest<HTMLElement>('[data-index]')!.dataset.index));
};
element('owner-prev').onclick = () => manage('prev');
element('owner-next').onclick = () => manage('next');
element('owner-refresh').onclick = () => manage('refresh');
review.onclose = () => {
  reviewContent.replaceChildren();
  publish.onclick = null;
  if (owner && !owner.busy) scheduleUpdates(owner);
};

function endSession() {
  window.clearTimeout(owner?.timer);
  owner = undefined;
  inbox.replaceChildren();
  more.hidden=true;
  more.disabled=refresh.disabled=false;
  cursor=0;
  queue.inert = false;
  review.close();
  queue.replaceChildren();
  notice.textContent = '';
  element('owner-pages').hidden = true;
  panel.hidden = true;
}

element('owner-exit').onclick = endSession;
function openOwner() {
  if (!location.hash.startsWith('#owner/')) return;
  const key = location.hash.slice('#owner/'.length);
  history.replaceState(history.state, '', location.pathname + location.search);
  endSession();
  panel.hidden = false;
  panel.scrollIntoView();
  if (!/^[a-f0-9]{64}$/.test(key)) {
    notice.textContent = '관리자 전용 링크를 확인하세요.';
    return;
  }
  owner = { token: key, cursors: [0], rows: [], busy: false };
  void loadFeedback();
  void manage('refresh');
}
window.addEventListener('hashchange', openOwner,{signal});
window.addEventListener('pagehide', endSession,{signal});
signal.addEventListener('abort',endSession,{once:true});
openOwner();
}
