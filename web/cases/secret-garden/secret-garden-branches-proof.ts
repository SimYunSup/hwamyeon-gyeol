export const desc:string='지점 버튼의 크기와 순서는 유지하고, 전주점만 있던 둘째 줄에 시네마틱 혜화를 함께 배치했습니다.';
export const metrics:string[]=['첫째 줄 6곳 → 5곳','둘째 줄 1곳 → 2곳','버튼 180 × 52px 유지'];
export const proof=`
  <h2>시네마틱 혜화와 전주점을 둘째 줄에 나란히 놓았습니다</h2>
  <p>기존에는 서면점부터 시네마틱 혜화까지 여섯 지점이 첫째 줄에 있고 전주점만 아래에 있었습니다. 체험 화면에서는 지점 목록과 예약 안내 그림의 너비를 줄여, 첫째 줄에는 광주점까지 다섯 곳이 들어갑니다.</p>
  <div class="measurements"><table>
    <caption>지점을 선택하기 전의 예약 화면</caption>
    <thead><tr><th scope="col">측정 항목</th><th scope="col">기존</th><th scope="col">적용 후</th></tr></thead>
    <tbody>
      <tr><th scope="row">첫째 줄 지점 수</th><td>6곳</td><td>5곳</td></tr>
      <tr><th scope="row">둘째 줄 지점 수</th><td>1곳</td><td>2곳</td></tr>
      <tr><th scope="row">지점 버튼 크기</th><td>180 × 52px</td><td>180 × 52px</td></tr>
      <tr><th scope="row">지점명 글자 크기</th><td>19px</td><td>19px</td></tr>
      <tr><th scope="row">예약 안내 그림 너비</th><td>1,140px</td><td>1,045px</td></tr>
    </tbody>
  </table></div>
  <p class="context">2026년 12월 15일 · PC 1440 × 960px · 체험 화면 바깥 여백 16px 포함 · 너비는 픽셀 단위로 반올림</p>
  <p>일곱 지점의 순서와 연결 주소는 같습니다. 체험 화면에서 지점을 누르면 해당 지점의 공식 예약 페이지가 새 탭에서 열립니다.</p>
  <p class="source">출처 · <a href="https://www.secretgardenescape.com/reservation.html">비밀의 화원 / 예약하기 / 지점 선택</a></p>`;
