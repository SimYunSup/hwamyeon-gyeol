import {proof as aladin} from './aladin/aladin-proof.ts';
import {proof as books} from './aladin/aladin-books-proof.ts';
import {proof as danawa} from './danawa/danawa-proof.ts';
import {studies} from './screens-registry.ts';
import {proof as coffee} from './danawa/danawa-coffee-proof.ts';
import {proof as game} from './boardlife/boardlife-game-proof.ts';
import {proof as branches} from './secret-garden/secret-garden-branches-proof.ts';

type Comparison = [label: string, before: string, after: string];

function table(headings: string[], rows: string[][], caption: string) {
  return `<table><caption>${caption}</caption>
    <thead><tr>${headings.map(title => `<th scope="col">${title}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(([label, ...values]) => `<tr><th scope="row">${label}</th>${values.map(value => `<td>${value}</td>`).join('')}</tr>`).join('')}</tbody>
  </table>`;
}

function comparison(rows: Comparison[]) {
  return `<div class="measurements">${table(['측정 항목', '기존', '적용 후'], rows, '적용 전후 비교')}</div>`;
}

const sheets: Record<string, string> = {
  aladin, books, danawa, coffee, game, branches,
  baseball: `
    <h2>조회 조건을 한 줄에 모아 순위표를 101px 올렸습니다</h2>
    <p>일자별·연도별 전환, 날짜 이동, 시즌 선택이 세 줄에 흩어져 있었습니다. 위쪽 여백을 줄이고 팀명과 경기 수를 더 크게 표시했습니다.</p>
    ${comparison([
      ['순위표 시작 위치', '504px', '403px'],
      ['팀명 글자 크기', '12px', '16px'],
      ['경기 수 글자 크기', '12px', '15px'],
      ['표 머리글 대비', '7.27:1', '15.14:1'],
      ['달력 버튼 크기', '20 × 22px', '42 × 42px'],
    ])}
    <p class="context">PC 1320 × 1410px · 2026년 11월 8일 정규시즌 기준</p>
    <h3>어느 날짜의 순위인지 확인하기</h3>
    <p>현재 탭인 ‘일자별’을 남색으로 채우고, 날짜 바로 아래에 순위 집계 기준일을 표시했습니다. 날짜 이동 버튼과 시즌 선택 상자도 달력 버튼과 같은 높이로 맞췄습니다.</p>
    <h3>한 팀의 기록을 가로로 읽기</h3>
    <p>순위와 팀명은 굵게 표시하고 행마다 배경색을 번갈아 넣었습니다. 승률 열에만 옅은 색을 더해 승·패·무 기록과 구분했습니다. 아래 팀 간 승패표에서는 같은 방식으로 마지막 합계 열을 강조했습니다.</p>
    <div class="records" role="region" aria-label="팀 순위 예시 가로 스크롤" tabindex="0">${table(
      ['순위', '팀명', '경기', '승', '패', '무', '승률', '게임차', '최근 10경기', '연속', '홈', '방문'],
      [['1', '삼성', '144', '83', '58', '3', '0.589', '8', '4승0무6패', '4패', '43-1-29', '40-2-29'],
       ['2', 'KT', '144', '90', '49', '5', '0.647', '0', '9승1무0패', '10승', '45-2-24', '45-3-25']],
      '비교 화면에 표시된 첫 두 팀의 기록')}
    </div>
    <h3>세 순위표의 공통 구조</h3>
    <p>세 표 모두 순위부터 방문 기록까지 같은 12개 열을 씁니다.</p>
    ${table(['기존 순위표', '팀 수', '팀명 크기', '행 높이'], [
      ['일자별', '10팀', '12px', '36px'], ['연도별', '10팀', '12px', '36px'], ['퓨처스리그 북부리그', '6팀', '13px', '34px'],
    ], '기존 화면의 표 규격')}
    <p>두 표의 본문 240칸과 순서, 탭 링크 4개, 시즌 선택지 2개를 적용 전후로 대조했습니다. 적용 후에는 <kbd>Enter</kbd>로 달력이 열리는지도 확인했습니다.</p>
    <p class="source">출처 · <a href="https://www.koreabaseball.com/Record/TeamRank/TeamRankDaily.aspx">KBO 기록·순위 / 팀 순위 / 일자별</a></p>`,
  filter: `
    <h2>선택한 4인과 키보드가 머문 5인을 구분했습니다</h2>
    <p>추천 인원에서 4인을 선택하고 <kbd>Tab</kbd>을 누르면 5인으로 이동합니다. 기존 화면에서는 4인에 체크 표시만 남고 키보드가 어디에 있는지는 보이지 않았습니다.</p>
    ${comparison([
      ['선택 행 높이', '20px', '36px'], ['글자 크기', '13px', '15px'], ['빈 체크박스 테두리 대비', '1.26:1', '4.12:1'],
    ])}
    <h3>선택과 이동에 서로 다른 표시 쓰기</h3>
    <p>선택한 4인에는 초록색 체크와 배경을 남기고, 키보드 초점이 있는 5인은 파란 테두리로 둘렀습니다. 다른 항목으로 이동해도 선택한 인원은 바뀌지 않습니다.</p>
    <figure class="focus-example">
      <div><strong>✓ 4인</strong><span>선택한 조건</span></div>
      <div><strong>5인</strong><span>현재 키보드 위치</span></div>
      <figcaption>4인을 선택한 뒤 Tab 키를 한 번 누른 상태</figcaption>
    </figure>
    <h3>게임 인원과 추천 인원 나누기</h3>
    <p>게임이 지원하는 인원은 ‘최소 3명’, ‘최대 4명’처럼 입력칸에 기준을 붙였습니다. 추천 인원은 1인부터 7인까지 한 열에 늘어놓는 대신 두 열로 배치했습니다.</p>
    <h3>검색 결과와 초기화 확인</h3>
    <p>검색 결과에는 ‘30~60분’, ‘4인 추천’, ‘인원 3~4명’이 각각 표시됐습니다. 결과에서 필터를 다시 열고 초기화하자 시간·인원·추천 조건이 모두 해제됐습니다.</p>
    ${table(['게임', '순위', '평점', '카페 / 모임'], [
      ['도미니언 (2008)', '63', '7.892', '14 / 16'], ['캐스캐디아 (2021)', '107', '7.754', '13 / 14'],
    ], '세 조건을 적용한 실제 검색 결과 중 두 게임')}
    <p class="context">당시 쇼핑 가격 범위 · 도미니언 14,000~40,000원, 캐스캐디아 28,000~40,000원</p>
    <p class="source">출처 · <a href="https://boardlife.co.kr/advanced">보드라이프 / 게임 탐색</a></p>`,
  garden: `
    <h2>예약할 수 있는 시간에만 진한 초록을 썼습니다</h2>
    <p>기존에는 마감된 시간이 오히려 더 진하게 보였습니다. 예약 가능한 회차를 먼저 알아볼 수 있도록 색을 바꾸고, 마감된 회차도 시간을 읽을 수 있도록 글자와 배경의 대비를 높였습니다.</p>
    ${comparison([['예약 가능 글자 대비', '3.80:1', '7.15:1'], ['예약 마감 글자 대비', '2.04:1', '6.17:1']])}
    <p class="context">서면점 회차에 실제로 쓰인 글자색과 배경색 기준</p>
    <h3>일곱 지점을 한 줄에 배치</h3>
    <p>기존에는 마지막 지점인 전주점만 다음 줄로 내려갔습니다. 지점 순서를 그대로 두고 한 줄에 정리한 뒤 선택한 지점에만 장미 표시를 남겼습니다.</p>
    <h3>날짜 선택과 예약 내역 확인 구분</h3>
    <p>날짜 선택 등 기본 조작 영역의 높이를 48px로 맞췄습니다. ‘예약내역확인/취소’는 배경을 채우지 않고 테두리만 둘러 회차 선택보다 덜 강조했습니다.</p>
    <h3>마감된 회차는 건너뛰기</h3>
    <p>별도 회차 전용 요소를 만들지 않고 기존 버튼에 시간과 예약 상태를 함께 표시했습니다. 마감 버튼은 비활성화해 클릭할 수 없고 키보드로 이동할 때도 건너뜁니다.</p>
    <p>포스터와 지점 순서, 예약 단계는 유지했습니다. 선택한 날짜와 테마는 기존 예약 화면에서 다음 단계로 전달합니다.</p>
    <p class="context">2026년 12월 15일 확인 범위 · 지점 선택, 서면점, 건대점, 시네마틱 혜화, 아뜰리에 단독, 예약 확인</p>
    <p class="source">출처 · <a href="https://www.secretgardenescape.com/reservation.html?k_shopno=3">비밀의 화원 / 테마 예약</a></p>`,
  clubs: `
    <h2>구단명에서 우승 기록까지 한 덩어리로 읽기</h2>
    <p>기존 표에서는 팀명을 찾은 뒤 창단 연도와 연고지를 지나 오른쪽 끝에서 우승 연도를 확인해야 했습니다. 구단별로 엠블럼과 이름을 먼저 두고 같은 영역 안에 연고지와 창단 연도, 우승 기록을 모았습니다.</p>
    ${comparison([['구단명 글자 크기','12px','18px'],['상세 정보 열기','구단명 링크','구단 영역 전체'],['구단 배치','한 줄에 한 팀','넓은 화면 두 팀 · 좁은 화면 한 팀']])}
    <h3>역대 기록의 범위를 그대로 표시</h3>
    <p>SSG·KIA·두산의 우승 기록 옆에는 각각 SK·해태·OB 시절을 포함한다는 설명을 남겼습니다. 우승 연도가 여러 줄이어도 자르지 않습니다.</p>
    <h3>상세 정보를 읽고 원래 구단으로 돌아오기</h3>
    <p>구단을 선택하면 사무실 주소, 홈페이지와 구단 관계자 정보가 대화상자로 열립니다. 닫기 버튼이나 <kbd>Esc</kbd>로 닫으면 선택했던 구단으로 돌아옵니다.</p>
    <p class="source">출처 · <a href="https://www.koreabaseball.com/Kbo/League/TeamInfo.aspx">KBO 리그 / 구단 소개</a></p>`,
};

for (const study of Object.values(studies)) Object.assign(sheets, study.proofs);

export function reasons(id: string): string {
  return Object.hasOwn(sheets, id) ? `<article class="reasons">${sheets[id]}</article>` : '';
}
