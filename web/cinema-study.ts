const list='https://www.megabox.co.kr/movie';
const detail='https://www.megabox.co.kr/movie-detail?rpstMovieNo=26078700';
export const profile={
  name:'메가박스',noun:'영화',subject:'영화명',color:'#503396',radii:[4,8,4,4],
  items:['어벤져스: 둠스데이','듄: 파트 3','실연당한 사람들을 위한 일곱 시 조찬모임','2027 빈 필하모닉 신년음악회'],
  details:['12세 이상 · 2026.12.16','12세 이상 · 2026.12.16','15세 이상 · 2026.12.30','전체 관람가 · 2027.01.01'],
  filters:['개봉작만','MEGA ONLY','필름소사이어티','클래식소사이어티'],choices:['주요정보','실관람평','예고편/스틸컷'],
  info:'예매율 순위에는 개봉 전 영화도 포함됩니다. 관람 등급과 개봉일을 함께 확인하세요.',
};
export const screens=[
  {id:'movies',name:'메가박스',category:'박스오피스',title:'개봉일과 예매율로 영화 고르기',url:list,
    desc:'긴 영화 제목을 두 줄 이상으로 펼치고 예매율을 보라색으로 강조했습니다. 상위 8편에서 영화명을 검색하거나 이미 개봉한 작품만 모아 보세요.',
    metrics:['3위 제목 영역 높이 27 → 50px','보고싶어 버튼 높이 36 → 44px']},
  {id:'movie',name:'메가박스',category:'영화 상세',title:'어벤져스: 둠스데이 관람 정보 확인하기',url:detail,
    desc:'개봉까지 남은 날짜와 줄거리 더보기를 키웠습니다. 감독, 장르와 상영 시간, 관람 등급, 개봉일은 상영 방식과 출연진 사이에 따로 묶었습니다.',
    metrics:['개봉 안내 높이 22 → 30px','상영타입 줄 높이 22.5 → 26px']},
];
export const usage={
  movies:['button','link','field','toggleSwitch','badge','card','modal'],
  movie:['button','link','tabs','badge','disclosure','modal','carousel'],
} as const;
export const parts:string[][]=[
  ['cinema-header','메가박스 내비게이션','중앙의 로고 양옆에 영화·예매·극장과 이벤트·스토어·혜택을 배치합니다.'],
  ['cinema-card','박스오피스 포스터','순위와 등급을 확인하고 포스터를 눌러 영화의 줄거리를 읽습니다.'],
  ['cinema-actions','보고싶어와 예매','관심 작품을 표시하거나 일반 예매와 Dolby Cinema 예매 안내를 구분해 엽니다.'],
  ['cinema-stills','영화 스틸컷','작은 사진을 누르거나 이전·다음 버튼으로 영화 장면을 살펴봅니다.'],
];
export const proofs:Record<string,string>={
  movies:`<h2>세 번째 영화의 제목을 끝까지 읽을 수 있게 했습니다</h2>
    <p>3위 ‘실연당한 사람들을 위한 일곱 시 조찬모임’의 제목은 원래 한 줄에 327px이 필요했지만, 등급 표식 옆에는 200px만 남았습니다. 같은 폭에서 글자를 20px에서 18px로 줄이고 단어 사이에서 줄을 바꿨습니다. 영문 제목이 더 긴 6위는 세 줄까지 이어집니다.</p>
    <div class="measurements"><table><caption>박스오피스 첫 두 줄의 표시 크기</caption>
    <thead><tr><th scope="col">측정 항목</th><th scope="col">기존</th><th scope="col">적용 후</th></tr></thead><tbody>
    <tr><th scope="row">3위 제목 영역 높이</th><td>27px</td><td>50px</td></tr>
    <tr><th scope="row">3위 제목이 영역을 넘는 너비</th><td>127px</td><td>0px</td></tr>
    <tr><th scope="row">1위 예매율 글자 크기</th><td>15px</td><td>16px</td></tr>
    <tr><th scope="row">1위 보고싶어 버튼 높이</th><td>36px</td><td>44px</td></tr>
    <tr><th scope="row">5위 포스터 시작 위치</th><td>873px</td><td>886px</td></tr></tbody></table></div>
    <p class="context">2026년 12월 15일 · PC 1440 × 1440px · 제목이 넘는 너비는 내용 너비에서 표시 영역 너비를 뺀 값입니다. 포스터 위치는 화면 위쪽부터 측정했습니다.</p>
    <h3>개봉일과 예매율을 구분했습니다</h3><p>상위 두 편의 개봉일은 모두 12월 16일이지만 예매율은 각각 82.5%와 13.6%입니다. 예매율만 굵은 보라색으로 표시하고 같은 줄의 버튼 높이를 맞췄습니다. 5위 포스터는 13px 아래로 내려갑니다.</p>
    <p>미리보기의 ‘개봉작만’은 자료를 수집한 날까지 개봉한 5·7·8위만 남깁니다. 순위는 원래 목록의 숫자입니다. 관심 표시는 계정에 저장되지 않으며 예매는 메가박스에서 진행합니다.</p>
    <p class="source">출처 · <a href="${list}">메가박스 / 전체영화 / 박스오피스</a></p>`,
  movie:`<h2>개봉까지 남은 날짜와 상영 정보를 나눠 표시했습니다</h2>
    <p>‘어벤져스: 둠스데이’의 개봉 전날 화면입니다. 포스터와 배경은 그대로 두고 제목 위 ‘예매 D-1’의 글자와 배경을 키웠습니다. 당시 예매율은 1위(82.5%)였지만 누적관객수는 0명이었습니다. 두 수치는 원래처럼 따로 표시합니다.</p>
    <div class="measurements"><table><caption>개봉 안내부터 주요정보까지</caption>
    <thead><tr><th scope="col">측정 항목</th><th scope="col">기존</th><th scope="col">적용 후</th></tr></thead><tbody>
    <tr><th scope="row">예매 D-1 높이</th><td>22px</td><td>30px</td></tr>
    <tr><th scope="row">보고싶어 버튼 높이</th><td>36px</td><td>44px</td></tr>
    <tr><th scope="row">줄거리 더보기 높이</th><td>40px</td><td>44px</td></tr>
    <tr><th scope="row">상영타입 글자 크기</th><td>15px</td><td>16px</td></tr>
    <tr><th scope="row">상영타입 한 줄 높이</th><td>22.5px</td><td>26px</td></tr></tbody></table></div>
    <p class="context">2026년 12월 15일 · PC 1440 × 1260px · 주요정보 탭에서 줄거리를 접은 상태로 측정했습니다.</p>
    <h3>상영 시간과 등급은 옅은 보라색 띠에서 확인합니다</h3><p>여러 자막·음향 방식이 이어지는 상영타입과 긴 출연진 명단 사이에 감독, 장르, 상영 시간 150분, 12세 이상 관람가, 개봉일을 묶었습니다. 줄거리 아래에는 같은 색으로 ‘더보기’ 영역을 표시했습니다.</p>
    <p>미리보기에서 예고편은 원본 영상 링크로 열리며 스틸컷은 여섯 장을 골라 담았습니다. 실관람평은 촬영 당시 0건이었습니다.</p>
    <p class="source">출처 · <a href="${detail}">메가박스 / 어벤져스: 둠스데이 / 주요정보</a></p>`,
};
