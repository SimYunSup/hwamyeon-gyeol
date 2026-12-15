const list='https://siff.kr/screen-section/feature-competition/';
const detail='https://siff.kr/films/모종의-탐정/';
export const profile={
  name:'서울독립영화제',noun:'상영작',subject:'작품명 또는 감독',color:'#6f14ff',radii:[0,0,0,12],
  items:['하나하나의 세계','모종의 탐정','베일러','당신을 위한 것은 아닌'],
  details:['장윤미, 이수유 / 2026 / 86min','김미영 / 2026 / 85min','오세현 / 2026 / 96min','신동민 / 2026 / 123min'],
  filters:[],choices:['KR','EN'],info:'서울독립영화제2026 본선 장편경쟁 12편은 각각 세 번씩 상영됐습니다. 〈모종의 탐정〉은 11월 27일과 29일에 GV가 있었습니다.',
};
export const screens=[
  {id:'siffprogram',name:profile.name,category:'본선 장편경쟁',title:'같은 날 상영한 장편과 GV 찾기',url:list,
    desc:'열두 작품의 스틸컷 아래에 상영 시각과 관람 등급, 자막을 붙였습니다. 날짜를 고르면 시작 순서대로 정렬됩니다. 감독이나 게스트가 참석한 회차만 골라 보세요.',
    metrics:['목록에서 확인할 수 있는 상영 시각 0 → 36개','첫 화면에 보이는 작품명 6 → 8개']},
  {id:'sifffilm',name:profile.name,category:'작품 상세',title:'〈모종의 탐정〉의 세 상영관과 GV 비교하기',url:detail,
    desc:'다섯 장의 사진 옆에서 회차별 시각과 상영관을 비교합니다. GV와 자막 표기의 뜻을 확인하고, 아래에서 줄거리와 연출 의도, 프로그램 노트를 이어 읽을 수 있습니다.',
    metrics:['첫 상영일 위치 994 → 418px','줄거리 시작 위치 1,387 → 872px']},
];
export const usage={
  siffprogram:['button','link','selection','inputGroup','modal','cardLink'],
  sifffilm:['button','link','selection','inputGroup','modal','badge','carousel','card'],
} as const;
export const controls:Record<string,[string,string,string]>={
  button:['top','맨 위로 버튼','긴 목록이나 프로그램 노트를 읽은 뒤 위쪽 화살표를 눌러 처음으로 돌아갑니다.'],
  link:['year','역대 영화제 링크','작품 제목 옆에서 서울독립영화제2026(제52회)의 기록으로 이동합니다.'],
  selection:['language','프로그램 언어','KR과 EN 중 한 가지를 고릅니다. 목록은 제목과 감독명, 상세는 상영 정보와 작품 소개까지 바뀝니다.'],
  inputGroup:['search-bar','사이트 검색어 입력','검색어를 넣고 Enter나 돋보기로 서울독립영화제의 전체 검색 결과를 엽니다.'],
  modal:['search','SEARCH 검색창','상단 SEARCH로 검색창을 엽니다. 제목 또는 감독으로 본선 장편경쟁 작품을 미리 찾고 Esc나 닫기 버튼으로 돌아갑니다.'],
  cardLink:['film-link','상영작 링크','스틸컷, 제목, 상영 길이, 감독과 제작 연도를 한 링크로 묶어 영화제의 작품 상세를 엽니다.'],
  badge:['badges','회차별 상영 표기','GV는 감독 또는 게스트와의 만남, 12는 12세 이상, E는 영어자막입니다. 회차에 붙는 읽기 전용 표기입니다.'],
  carousel:['stills','〈모종의 탐정〉 스틸컷','원본 화살표로 다섯 장을 넘깁니다. 보고 싶은 장면을 바로 고를 수 있도록 작은 사진도 추가했습니다.'],
  card:['screening','상영 회차','상영일과 시작·종료 시각, 상영관과 부가 정보를 함께 확인합니다. 프로그램 이름은 해당 날짜의 공식 시간표로 연결됩니다.'],
};
export const parts:string[][]=[
  ['siff-header','제52회 서울독립영화제 메뉴','영화제 로고와 기간 아래에서 주요 메뉴를 탐색합니다. 상단에는 공식 소셜 채널과 SIFF PLUS, ARCHIVE 링크가 있습니다.'],
  ['siff-sections','상영 섹션 탐색','본선 장편경쟁의 현재 위치를 밑줄로 표시합니다. 각 섹션은 영화제의 해당 작품 목록을 엽니다.'],
  ['siff-trailer','공식 예고편','〈모종의 탐정〉 예고편의 원본 표지와 제목을 표시합니다. 재생은 영화제의 YouTube 영상에서 이어집니다.'],
];
export const proofs:Record<string,string>={
  siffprogram:`<h2>11월 28일에 볼 수 있었던 여섯 편을 함께 봅니다</h2>
    <p>제52회 서울독립영화제의 본선 장편경쟁 목록에는 사진과 제목, 감독, 제작 연도, 상영 길이가 있습니다. 하지만 〈하나하나의 세계〉와 〈당신을 위한 것은 아닌〉이 같은 토요일 저녁 8시에 시작했다는 사실은 두 작품의 상세나 상영시간표를 열어야 알 수 있었습니다.</p>
    <div class="measurements"><table><caption>본선 장편경쟁 전체 · 한국어 · 1440 × 1330px</caption>
    <thead><tr><th scope="col">항목</th><th scope="col">기존</th><th scope="col">수정 제안</th></tr></thead><tbody>
    <tr><th scope="row">한 줄의 영화</th><td>3편</td><td>4편</td></tr>
    <tr><th scope="row">첫 화면에서 읽을 수 있는 작품명</th><td>6개</td><td>8개</td></tr>
    <tr><th scope="row">첫 작품명 위치</th><td>635px</td><td>593px</td></tr>
    <tr><th scope="row">목록 전체에 표시한 상영 일정</th><td>없음</td><td>12편 × 3회 = 36회</td></tr>
    </tbody></table></div>
    <h3>날짜와 GV를 함께 고릅니다</h3>
    <p>작품 순서와 스틸컷은 유지했습니다. 새로 제안한 날짜 줄에서 11월 28일을 누르면 여섯 작품이 시작 시각 순으로 나타납니다. ‘GV만 보기’를 더하면 오전 10시 40분의 〈바나나 얼음 땡〉이 빠지고 다섯 편이 남습니다. GV가 없는 12월 1일에는 날짜를 유지한 채 전체 상영으로 돌아갈 수 있습니다.</p>
    <p>작품명은 영화제의 작품 상세로, 상영 시각은 날짜별 시간표로 이어집니다. 관람 등급과 자막 표시는 각 상세에서 가져왔습니다. SEARCH의 미리보기 범위는 이 섹션 열두 편이고, 전체 검색은 영화제 사이트로 연결합니다. 이미 끝난 영화제의 기록으로 예매 가능 여부는 표시하지 않습니다.</p>
    <p class="source">2026년 12월 15일 관찰 · 한국어 웹 · <a href="${list}">서울독립영화제 / 본선 장편경쟁</a> · <a href="https://siff.kr/screening/timetable/#d1128">11월 28일 상영시간표</a></p>`,
  sifffilm:`<h2>세 번의 상영은 장소가 모두 달랐습니다</h2>
    <p>〈모종의 탐정〉은 11월 27일에 CGV압구정 신관 ART2관, 29일에 본관 3관, 12월 3일에 다시 신관 ART1관에서 상영됐습니다. 원본은 사진이 가로로 길게 이어진 뒤 두 회차를 나란히 놓고 세 번째 회차를 다음 줄에 보여 줬습니다.</p>
    <div class="measurements"><table><caption>첫 스틸컷 · 한국어 · 1440 × 1450px · 화면 위에서 잰 거리</caption>
    <thead><tr><th scope="col">항목</th><th scope="col">기존</th><th scope="col">수정 제안</th></tr></thead><tbody>
    <tr><th scope="row">11월 27일 상영일</th><td>994px</td><td>418px</td></tr>
    <tr><th scope="row">12월 3일 상영일</th><td>1,184px</td><td>621px</td></tr>
    <tr><th scope="row">줄거리 제목</th><td>1,387px</td><td>872px</td></tr>
    <tr><th scope="row">프로그램 노트 제목</th><td>2,822px</td><td>1,220px</td></tr>
    </tbody></table></div>
    <h3>사진을 넘겨도 일정과 범례는 그대로입니다</h3>
    <p>영화제의 보라색 바탕에 큰 사진과 상영 일정을 나란히 놓았습니다. 세 회차 모두 12세 이상 관람가에 영어자막이 있지만 GV는 앞의 두 회차에만 있습니다. 표기의 뜻을 일정 아래에 풀어 쓰고 시간표 링크를 각 회차에 남겼습니다.</p>
    <p>화살표를 사진 밖으로 옮기고 다섯 장을 아래에 펼쳤습니다. 줄거리부터 프로그램 노트까지는 왼쪽에, 예고편과 감독 이력, 영화제 초청 이력, 제작진은 오른쪽에 모았습니다. 예고편은 미리보기에서 자동 재생하지 않고 원본 YouTube 영상으로 연결합니다.</p>
    <p class="source">2026년 12월 15일 관찰 · 한국어 웹 · <a href="${detail}">서울독립영화제 / 〈모종의 탐정〉</a></p>`,
};
