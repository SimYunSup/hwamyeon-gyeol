const home='https://www.jejuolle.org/trail#/';
const detail=home+'road/01';
export const profile={
  name:'제주올레트레일',noun:'올레길',subject:'코스 번호 또는 지명',color:'#08b2f5',radii:[0,0,0,0],
  items:['시흥-광치기 올레','우도 올레','광치기-온평 올레','온평-표선 올레'],
  details:['1코스 · 15.1km · 4~5시간','1-1코스 · 13.2km · 4~5시간','2코스 · 14.8km · 4~5시간','3코스-A · 20.9km · 6~7시간'],
  filters:['전체','하','중','상'],choices:['주변 관광지','주변 숙박 안내','주변 식당 안내'],
  info:'시흥에서 광치기까지 걷는 1코스는 15.1km입니다. 종달리 옛 소금밭부터 성산갑문 입구까지 4.6km는 휠체어로 갈 수 있습니다.',
};
export const screens=[
  {id:'activities',name:'제주올레트레일',category:'올레길 지도',title:'걸을 시간과 난이도에 맞는 코스 고르기',url:home,
    desc:'지도 옆에서 27개 코스의 거리와 소요시간을 비교하세요. 난이도와 시간을 고르면 해당하는 번호만 지도에 남고, 번호를 누르면 목록에서 그 길을 찾아 줍니다.',
    metrics:['한 번에 보이는 거리·시간 0 → 7개 코스','안전수칙 안내 위치 417 → 149px']},
  {id:'activity',name:'제주올레트레일',category:'1코스 안내',title:'시흥에서 광치기까지 걸을 구간 정하기',url:detail,
    desc:'지도 옆에 시작점과 종점 길찾기를 두었습니다. 경유지 두 곳을 골라 그 사이 거리를 확인하거나 휠체어로 갈 수 있는 4.6km 구간을 바로 선택하세요.',
    metrics:['총 길이·시간·난이도 1,367 → 258px','길찾기 링크 2,989 → 358px']},
];
export const usage={
  activities:['button','link','select','carousel'],
  activity:['button','link','select','carousel','rating','badge','tabs','dataTable','disclosure'],
} as const;
export const controls:Record<string,[string,string,string]>={
  button:['notice','긴급알림 닫기','올레길 지도 위에서 안전수칙 안내 오른쪽의 닫기 버튼으로 알림을 숨깁니다.'],
  link:['map-link','시작점 길찾기 링크','카카오맵 아이콘과 이름을 누르면 1코스 시작점으로 가는 길을 새 창에서 찾습니다.'],
  select:['language','상단 메뉴 언어 선택','KOR과 ENG 중 하나를 선택합니다. 화면 미리보기에서는 상단 메뉴와 연결되는 사이트의 언어가 바뀝니다.'],
  carousel:['gallery','올레길 포토 갤러리','양쪽 화살표로 1코스 사진 15장을 넘깁니다. 올레길 지도 아래에서는 같은 넘김 동작으로 소식 배너 4장을 봅니다.'],
  rating:['difficulty','코스 난이도','1코스 난이도는 중입니다. 원래 안내처럼 별 세 칸 중 두 칸을 채워 표시하며 평점을 입력하는 버튼은 아닙니다.'],
  badge:['passport','패스포트 할인 표식','숙박 안내에서 할인을 제공하는 업체 이름 옆에 붙는 패스포트 그림과 문구입니다.'],
  tabs:['nearby','주변 정보 탭','관광지 사진과 설명, 숙소 또는 식당 목록 중 하나를 표시합니다. 좌우 방향키로 옮길 수 있습니다.'],
  dataTable:['businesses','주변 업체 안내 표','업체명과 주소를 나란히 읽고 패스포트 할인 여부를 확인합니다. 전화번호는 싣지 않았습니다.'],
  disclosure:['routes','코스 전체보기','코스 그림과 번호를 펼쳐 원래 코스 안내로 이동합니다. Esc를 누르면 목록이 닫히고 제목으로 돌아옵니다.'],
};
export const parts:string[][]=[
  ['outdoors-header','제주올레 메뉴','제주올레 로고와 주요 메뉴, 후원 링크입니다. 위쪽의 언어 선택은 미리보기 안에서 메뉴만 한국어나 영어로 바꿉니다.'],
  ['outdoors-map','제주올레 코스 지도','원래 지도의 27개 번호와 손그림입니다. 번호를 누르면 옆 목록의 같은 코스를 보여 주도록 바꾸고 시간과 난이도로 범위를 좁히는 기능을 제안했습니다.'],
];
export const proofs:Record<string,string>={
  activities:`<h2>두 시간 안에 걸을 수 있는 길은 어디일까요?</h2>
    <p>제주올레 지도에는 27개 코스의 번호와 지역별 그림이 있습니다. 원래 지도는 번호 위에 마우스를 올려야 한 코스의 거리와 난이도가 나옵니다. 다음 번호로 옮기면 방금 본 수치가 사라집니다.</p>
    <div class="measurements"><table><caption>제주올레트레일 홈 · 1440 × 1130px · 첫 배너에서 일시정지</caption>
    <thead><tr><th scope="col">항목</th><th scope="col">기존</th><th scope="col">수정 제안</th></tr></thead><tbody>
    <tr><th scope="row">안전수칙 안내 시작</th><td>417px</td><td>149px</td></tr>
    <tr><th scope="row">지도 시작</th><td>407px</td><td>270px</td></tr>
    <tr><th scope="row">조작 없이 거리와 시간이 모두 보이는 코스</th><td>0개</td><td>7개</td></tr>
    <tr><th scope="row">코스별 정보 확인</th><td>번호 위에 포인터를 올린 동안 1개</td><td>선택한 코스가 목록에 남음</td></tr>
    </tbody></table></div>
    <h3>난이도 하, 1~2시간을 고르면 가파도만 남습니다</h3>
    <p>안전수칙 안내는 가로로 흐르지 않게 고정하고 소식 배너 네 장을 지도 아래로 옮겼습니다. 지도에는 원래의 코스 선과 그림을 유지했습니다. 조건에 맞지 않는 번호는 흐리게 표시하고 목록에서는 제외합니다. 선택을 지우려면 ‘전체 보기’를 누르세요.</p>
    <p>번호는 지도와 목록을 연결하고 지명은 제주올레의 코스 안내를 엽니다. 두 갈래로 나뉘는 3코스와 15코스는 홈에 표시된 A 경로 기준으로 비교하며 A와 B 안내로 각각 이동할 수 있습니다.</p>
    <p class="source">2026년 12월 15일 관찰 · <a href="${home}">사단법인 제주올레 / 제주올레트레일 홈</a> · <a href="${home}road/03_A">3코스 A</a> · <a href="${home}road/15_A">15코스 A</a></p>`,
  activity:`<h2>1코스 전체와 휠체어로 갈 수 있는 구간을 구분합니다</h2>
    <p>시흥에서 광치기까지는 15.1km입니다. 원래 화면에서 처음 보이는 것은 지도와 경유지 그림입니다. 4~5시간이 걸린다는 설명은 그 아래, 시작점과 종점 길찾기는 안내소와 우정의 길 소개를 지나야 나옵니다.</p>
    <div class="measurements"><table><caption>시흥 - 광치기 올레 · 1440 × 1220px · 화면 위에서 잰 거리</caption>
    <thead><tr><th scope="col">항목</th><th scope="col">기존</th><th scope="col">수정 제안</th></tr></thead><tbody>
    <tr><th scope="row">길이·소요시간·난이도 값</th><td>1,367px</td><td>258px</td></tr>
    <tr><th scope="row">시작점 길찾기</th><td>2,989px</td><td>358px</td></tr>
    <tr><th scope="row">휠체어 가능 구간 안내</th><td>1,660px</td><td>544px</td></tr>
    <tr><th scope="row">주변 정보 탭</th><td>4,542px</td><td>1,799px</td></tr>
    </tbody></table></div>
    <h3>경유지 사이의 거리를 직접 계산하지 않아도 됩니다</h3>
    <p>원본 경로 그림의 누적 거리 여덟 개를 사용합니다. ‘휠체어 구간’을 누르면 종달리 옛 소금밭(6.5km)부터 성산갑문 입구(11.1km)까지 4.6km가 표시됩니다. ‘전체 코스’를 누르면 15.1km로 돌아옵니다. 전체 코스의 소요시간과 길찾기 목적지는 바뀌지 않습니다.</p>
    <p>지도 앱 링크는 원래 안내의 시작점과 종점을 엽니다. 시흥리 버스정류장에서 출발 지점까지 약 150m 이동하는 거리는 코스 길이에 포함되지 않습니다. 사진은 화살표로 넘기고, 주변 숙박과 식당 표는 연락처를 제외한 업체명과 주소를 보여 줍니다.</p>
    <p class="source">2026년 12월 15일 관찰 · <a href="${detail}">제주올레트레일 / 올레길 / 01코스 시흥 - 광치기 올레</a></p>`,
};
