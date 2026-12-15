export const profile={
  name:'비짓부산',noun:'명소',subject:'명소 이름',color:'#006bb3',radii:[25,28,0,12],
  items:['북항친수공원','지그재그아트센터','초량 이바구길','황령산레포츠공원'],details:['자연','문화','역사','공원'],
  filters:['자연','역사','문화','공원'],choices:['최신순','조회순','리뷰순'],
  info:'유형과 이름으로 부산 명소를 찾고 조회 수, 리뷰 수, 좋아요 수를 비교하세요.',
};
export const screens=[
  {id:'places',name:'비짓부산',category:'관광 명소 목록',title:'부산에서 가볼 만한 곳 찾기',url:'https://www.visitbusan.net/index.do?menuCd=DOM_000000201001000000',
    desc:'명소 유형 버튼과 장소 이름을 키우고 사진 목록을 위로 올렸습니다. 미리보기에서는 첫 페이지의 명소 16곳을 유형과 이름으로 찾고 조회순이나 리뷰순으로 정렬할 수 있습니다.',
    metrics:['첫 사진 시작 위치 549 → 457px','유형 버튼 높이 33 → 42px · 명소 이름 17 → 19px']},
  {id:'place',name:'비짓부산',category:'관광 명소 상세',title:'북항친수공원 사진과 이용 정보 살펴보기',url:'https://www.visitbusan.net/index.do?menuCd=DOM_000000201001001000&uc_seq=2857&lang_cd=ko',
    desc:'소개 글 바로 아래에서 공원 이용 시간과 교통편, 주차 요금, 대여 방법을 확인하고 추천 여행지 8곳을 넘겨 볼 수 있습니다. 여행사진 11장은 확대할 수 있고 찜과 좋아요는 미리보기에서만 바뀝니다.',
    metrics:['소개 글 시작 위치 1,978 → 981px','상세정보 버튼 66 × 26 → 234 × 52px']},
];
export const usage={
  places:['button','link','field','inputGroup','selection','cardLink','modal'],
  place:['button','link','field','tabs','modal','carousel'],
} as const;
export const parts:string[][]=[
  ['travel-header','비짓부산 상단 메뉴','여행 메뉴와 검색 옆에 로그인, 마이페이지, 언어 선택을 두고 현재 위치 옆에 글자 크기, 원문 링크 복사, 인쇄를 배치합니다.'],
  ['travel-card','명소 사진과 반응','사진 아래에서 명소 이름과 조회·리뷰·좋아요 수를 확인하고 원문을 엽니다.'],
];
export const proofs:Record<string,string>={
  places:`<h2>유형 버튼을 키우면서 첫 사진을 92px 올렸습니다</h2>
    <p>제목과 검색창 주위의 여백을 덜어내고 네 열의 사진 크기는 유지했습니다. 첫 사진이 더 일찍 보여 같은 화면에서 세 번째 줄의 명소 이름까지 읽을 수 있습니다.</p>
    <div class="measurements"><table><caption>명소 목록 적용 전후 비교</caption><thead><tr><th scope="col">측정 항목</th><th scope="col">기존</th><th scope="col">적용 후</th></tr></thead><tbody>
    <tr><th scope="row">첫 사진 시작 위치</th><td>549px</td><td>457px</td></tr>
    <tr><th scope="row">전체 버튼 높이</th><td>33px</td><td>42px</td></tr>
    <tr><th scope="row">정렬 글자</th><td>14px</td><td>16px</td></tr>
    <tr><th scope="row">명소 이름</th><td>17px</td><td>19px</td></tr>
    </tbody></table></div><p class="context">PC 1440 × 1480px · 명소 전체, 최신순 첫 페이지</p>
    <h3>사진 아래에서 이름과 반응 비교하기</h3><p>짧은 제목도 두 줄 높이를 확보해 조회·리뷰·좋아요 아이콘이 나란히 놓입니다. 제목이 더 길면 카드가 아래로 늘어나도록 했습니다.</p>`,
  place:`<h2>두 번째 사진보다 공원 소개를 먼저 보여 줍니다</h2>
    <p>기존에는 대표 사진과 상세정보의 첫 사진을 모두 지나야 첫 문장이 나왔습니다. 대표 사진은 가로 폭을 유지한 채 위아래를 잘라내고, 첫 문단을 상세정보 탭 바로 아래로 옮겼습니다.</p>
    <div class="measurements"><table><caption>북항친수공원 상세 적용 전후 비교</caption><thead><tr><th scope="col">측정 항목</th><th scope="col">기존</th><th scope="col">적용 후</th></tr></thead><tbody>
    <tr><th scope="row">대표 사진 높이</th><td>658px</td><td>490px</td></tr>
    <tr><th scope="row">찜하기 높이</th><td>25px</td><td>44px</td></tr>
    <tr><th scope="row">상세정보 버튼</th><td>66 × 26px</td><td>234 × 52px</td></tr>
    <tr><th scope="row">첫 문단 시작 위치</th><td>1,978px</td><td>981px</td></tr>
    <tr><th scope="row">소개 글자</th><td>16.32px</td><td>18px</td></tr>
    </tbody></table></div><p class="context">PC 1440 × 1480px · 북항친수공원 상세정보 탭</p>
    <h3>공원을 방문하기 전에</h3><p>소개 첫 문단 아래에 부산시설공단의 이용 시간과 대중교통 안내를 배치했습니다. 주차 요금과 대여 방법은 펼쳐 보고, 비짓부산이 추천한 여행지 8곳은 사진 네 장씩 넘겨 볼 수 있습니다.</p>
    <h3>글자 주변까지 누를 수 있게</h3><p>다섯 탭을 같은 폭으로 유지하면서 글자에만 맞춰져 있던 버튼을 칸 전체로 넓혔습니다. 선택한 탭은 파란 바탕과 흰 글자로 구분합니다.</p>`,
};
