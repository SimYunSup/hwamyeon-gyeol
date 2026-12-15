export const metrics:string[] = ['상세 보기 화살표 0개 → 3개', '난이도 점수 32px', '첫 판 예상 90~180분'];
export const desc:string = '인원·시간·난이도에 화살표를 붙여 눌러 볼 수 있는 항목을 구분했습니다. 플레이 시간을 누르면 준비와 룰 설명을 포함한 한 판 시간을 확인할 수 있습니다.';
export const proof = `
  <h2>네 가지 조건 중 더 볼 수 있는 세 곳에 화살표를 붙였습니다</h2>
  <p>인원과 플레이 시간, 난이도는 누르면 상세 정보가 열립니다. 연령은 읽기만 하는 항목이라 화살표를 넣지 않았습니다. 난이도는 연두색 바탕에 점수를 크게 쓰고 바로 아래에 룰 설명 시간을 두었습니다.</p>
  <div class="measurements"><table>
    <caption>오딘을 위하여 · 기본 조건 한 줄 비교</caption>
    <thead><tr><th scope="col">측정 항목</th><th scope="col">기존</th><th scope="col">적용 후</th></tr></thead>
    <tbody>
      <tr><th scope="row">한 줄에 보이는 조건</th><td>4개</td><td>4개</td></tr>
      <tr><th scope="row">상세 보기 화살표</th><td>0개</td><td>3개</td></tr>
      <tr><th scope="row">별도 배경으로 강조한 조건</th><td>없음</td><td>난이도 3.71 / 5</td></tr>
    </tbody>
  </table></div>
  <p class="context">원본 부품 캡처 · 2026년 12월 14일 22:43 한국 시각에 저장한 보드라이프 비로그인 화면입니다. 두 화면 모두 PC 1440 × 1000px에서 인원·플레이 시간·연령·난이도 부분만 1049 × 97px로 비교했습니다.</p>
  <h3>첫 판과 다음 판에 필요한 시간 계산하기</h3>
  <p>‘30-120분’을 누르면 플레이 시간에 준비·정리 30분과 룰 설명 30분을 더해 90~180분으로 표시합니다. 이미 규칙을 안다면 ‘룰 설명 포함’을 꺼서 60~150분으로 볼 수 있습니다.</p>
  <p class="source">출처 · <a href="https://boardlife.co.kr/game/6550">보드라이프 / 오딘을 위하여 / 게임정보</a></p>`;
