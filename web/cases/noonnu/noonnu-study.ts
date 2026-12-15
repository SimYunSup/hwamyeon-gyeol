const list='https://noonnu.cc/index';
const detail='https://noonnu.cc/font_page/694';
export const profile={
  name:'눈누',noun:'폰트',subject:'폰트 이름 또는 디자이너 이름',color:'#ffdc4a',radii:[4,22,4,4],
  items:['프리텐다드','페이퍼로지','G마켓 산스','느좋체'],
  details:['길형진 (orioncactus) · 9가지 굵기 · 가변','이주임 X 김도균 · 9가지 굵기','G마켓 · 3가지 굵기','디셋 · 2가지 굵기'],
  filters:['허용 범위','폰트 형태','폰트 옵션','인기순'],choices:['그리드 뷰','리스트 뷰'],
  info:'프리텐다드의 굵기는 100부터 900까지 아홉 가지입니다. 가변 폰트로는 45부터 930까지 조절할 수 있습니다.',
};
export const screens=[
  {id:'fonts',name:'눈누',category:'무료 폰트',title:'같은 문구로 한글 폰트 24종 비교하기',url:list,
    desc:'굵기 개수와 가변 여부로 후보를 좁히고, 별을 눌러 마음에 든 폰트만 모아 보세요. 세 가지 문구 중 하나를 고르면 모든 예문이 함께 바뀝니다.',
    metrics:['첫 세 줄에 놓인 폰트 11 → 12종','세 번째 줄 끝 1,083 → 929px']},
  {id:'typeface',name:'눈누',category:'폰트 상세',title:'프리텐다드 굵기를 맞추고 사용 범위 확인하기',url:detail,
    desc:'직접 쓴 문구를 아홉 가지 굵기로 비교하고 슬라이더로 중간 굵기를 맞춰 보세요. 옆 표에서 인쇄, 영상, 임베딩 등 용도별 허용 여부를 확인할 수 있습니다.',
    metrics:['굵기 조절 위치 1,129 → 529px','라이선스 표 위치 1,431 → 321px']},
];
export const usage={
  fonts:['link','inputGroup','stepper','checkbox','selection','button','card'],
  typeface:['link','inputGroup','stepper','field','stepSlider','button','dataTable'],
} as const;
export const parts:string[][]=[
  ['fonts-similar','비슷한 폰트','원본의 글꼴 표본 10종을 비교하고 눈누마켓과 무료 폰트 상세로 이동합니다.'],
  ['fonts-webfont','웹폰트로 사용','고정 굵기 9종과 가변 굵기의 CSS를 확인하고 복사합니다.'],
  ['fonts-questions','무슨 폰트?','실제 질문 사진 세 장과 용도별 글꼴 가이드로 연결됩니다.'],
];
export const controls:Record<string,[string,string,string]>={
  link:['nav','눈누 메뉴','눈누 로고는 홈으로, 각 메뉴는 해당 서비스로 연결됩니다. 노란 밑줄은 현재 분류를 표시합니다.'],
  inputGroup:['search','폰트 검색','인기 폰트 24종에서 폰트 이름이나 디자이너 이름을 찾습니다. 목록에서는 카드가 걸러지고 상세에서는 검색 결과가 입력란 아래에 나타납니다.'],
  stepper:['stepper','크기 조절','10~100px 범위에서 한 칸씩 바꾸거나 숫자를 입력합니다. 목록에서는 같은 조절기로 최소 굵기 개수를 정합니다.'],
  checkbox:['variable','가변 폰트 조건','폰트 옵션에 있던 가변 조건을 목록 위에서 바로 켜거나 끕니다.'],
  selection:['view','보기 방식','그리드 뷰와 리스트 뷰 중 한 가지를 선택합니다.'],
  button:['favorite','즐겨찾기 버튼','별을 눌러 이 화면에서만 즐겨찾기를 켜고 끕니다. 목록에서는 별만 표시합니다.'],
  card:['card','무료 폰트 카드','폰트 제목으로 상세를 열거나 예문과 굵기 개수를 비교합니다. 즐겨찾기는 별도로 선택합니다.'],
  field:['phrase','미리보기 문구','한 줄로 입력한 문구가 상세 화면의 모든 굵기에 반영됩니다. 지우면 기본 문구가 돌아옵니다.'],
  stepSlider:['axis','가변 굵기','손잡이를 끌거나 방향키를 눌러 45부터 930까지 한 단계씩 굵기를 바꿉니다.'],
  dataTable:['license','라이선스 요약표','프리텐다드의 용도별 사용 범위와 허용 여부를 나란히 읽습니다. 마지막 행은 OFL 조건입니다.'],
};
export const proofs:Record<string,string>={
  fonts:`<h2>같은 글자를 같은 줄에서 비교합니다</h2>
    <p>기존 첫 줄에서 프리텐다드는 ‘세상에 이런 폰트가’, 페이퍼로지는 ‘멋진 한글 폰트와 영문’, G마켓 산스는 ‘온라인 쇼핑은’으로 시작합니다. 목록 위에 문구를 직접 입력해야 같은 글자를 비교할 수 있었습니다.</p>
    <div class="measurements"><table><caption>무료 폰트 인기순 · 1440 × 1080px · 화면 위에서 잰 거리</caption><thead><tr><th scope="col">항목</th><th scope="col">기존</th><th scope="col">수정 제안</th></tr></thead><tbody>
    <tr><th scope="row">첫 폰트 제목 영역</th><td>151px</td><td>232px</td></tr>
    <tr><th scope="row">두 번째 줄 시작</th><td>467px</td><td>470px</td></tr>
    <tr><th scope="row">세 번째 줄 끝</th><td>1,083px</td><td>929px</td></tr>
    <tr><th scope="row">첫 세 줄의 폰트 수</th><td>11종</td><td>12종</td></tr></tbody></table></div>
    <p>기존 화면은 브라우저에서 상단 광고 아래로 277px 내린 위치입니다. 첫 번째 광고 칸은 비어 있습니다. 위 수치는 각 캡처의 위쪽을 기준으로 합니다. 수정안은 메뉴와 검색을 포함하면서도 세 번째 줄의 굵기 정보까지 한 화면에 담았습니다.</p>
    <h3>비교할 후보만 남기기</h3><p>‘폰트 옵션’ 안에 있던 가변 조건을 굵기 개수 옆으로 꺼냈습니다. 관찰한 인기순 첫 24종에서 가변 조건을 켜면 프리텐다드, 프리젠테이션, 수트, Noto Sans KR이 남습니다. 별을 누른 뒤 ‘즐겨찾기’를 선택하면 표시한 폰트만 볼 수 있습니다. 계정에는 저장하지 않습니다.</p>
    <p>이 목록은 실제 글꼴로 그린 세 가지 고정 예문을 사용합니다. 임의의 문구 입력은 프리텐다드 상세 제안에서 가능합니다. 폰트 이름은 눈누 원본 상세로 연결됩니다.</p>
    <p class="source">2026년 12월 15일 관찰 · <a href="${list}">눈누 / 무료 폰트</a> · <a href="https://noonnu.cc/about">프로젝트눈누 소개</a></p>`,
  typeface:`<h2>가변 굵기를 조절하면서 사용 범위를 읽습니다</h2>
    <p>기존에는 아홉 가지 고정 굵기 아래에 가변 조절기가 있었습니다. 사용 범위를 확인하려면 그 아래의 라이선스 본문을 지나 요약표로 내려가야 했습니다.</p>
    <div class="measurements"><table><caption>프리텐다드 상세 · 1440 × 2060px · 화면 위에서 잰 거리</caption><thead><tr><th scope="col">항목</th><th scope="col">기존</th><th scope="col">수정 제안</th></tr></thead><tbody>
    <tr><th scope="row">가변 굵기 조절기</th><td>1,129px</td><td>529px</td></tr>
    <tr><th scope="row">라이선스 요약표 시작</th><td>1,431px</td><td>321px</td></tr>
    <tr><th scope="row">임베딩 항목</th><td>1,682px</td><td>596px</td></tr>
    <tr><th scope="row">요약표 끝</th><td>1,840px</td><td>736px</td></tr></tbody></table></div>
    <h3>함께 보던 서비스는 바로가기로 연결했습니다</h3><p>비슷한 폰트 10종, 웹폰트 코드와 ‘무슨 폰트?’ 질문을 미리보기 아래로 옮겼습니다. 위쪽 바로가기를 누르면 해당 위치로 이동합니다. 맨 아래에는 눈누마켓과 손글씨, 폰트 도구 및 이용 안내 링크가 있습니다.</p>
    <h3>문구와 크기는 함께, 굵기는 따로</h3><p>비슷한 폰트와 웹폰트 코드가 있던 오른쪽에 요약표를 놓았습니다. 왼쪽에서 문구나 크기를 바꾸면 모든 예문에 반영됩니다. 슬라이더를 움직이면 맨 위의 예문만 바뀌어 고정 굵기와 비교할 수 있습니다. ‘처음으로’를 누르면 기본 문구와 24px, 굵기 400으로 돌아갑니다.</p>
    <p>미리보기에는 실제 프리텐다드 가변 폰트를 사용했습니다. 표는 눈누의 참고 자료이며 최종 조건은 제작자의 라이선스에서 확인하세요. 다운로드 버튼은 원본의 안내 페이지로 연결됩니다.</p>
    <p class="source">2026년 12월 15일 관찰 · <a href="${detail}">눈누 / 프리텐다드</a> · <a href="https://github.com/orioncactus/pretendard/blob/main/LICENSE">제작자 라이선스</a></p>`,
};
