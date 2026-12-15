const list='https://poclanos.com/album-list/';
const detail='https://poclanos.com/album/brim/';
export const profile={
  name:'포크라노스',noun:'앨범',subject:'앨범명, 아티스트',color:'#243dcd',radii:[99,0,99,0],
  items:['nevergone','Brim','예언 (소년아)','괴로워도, 슬퍼도 . .'],details:['Max Adoubleyou','박지우','해사냥','yangyul'],
  filters:['Electronic','Rock','Pop','R&B/Soul'],choices:['회색','빨강','노랑','파랑'],
  info:'포크라노스에서는 장르나 스타일 한 가지에 표지 색을 더해 앨범을 찾을 수 있습니다.',
};
export const screens=[
  {id:'poclanosalbums',name:'포크라노스',category:'앨범 목록',title:'음악 분류와 표지 색으로 앨범 찾기',url:list,
    desc:'장르와 스타일을 가로로 펴고 색상표를 바로 아래에 뒀습니다. Electronic에 회색을 더해 박지우의 앨범을 찾아보세요.',
    metrics:['첫 표지 위치 681 → 362px','끝까지 보이는 표지 10 → 15장']},
  {id:'poclanosdetail',name:'포크라노스',category:'앨범 상세',title:'Brim의 타이틀곡과 들을 곳 확인하기',url:detail,
    desc:'앨범 표지 옆에서 여덟 곳의 음악 서비스를 이름으로 구분합니다. 타이틀곡 두 곡과 음반 소개를 읽고 관련 앨범으로 이어가세요.',
    metrics:['이름이 보이는 음악 서비스 0 → 8곳','앨범 소개를 여는 동작 1 → 0회']},
];
export const usage={
  poclanosalbums:['button','field','selection','link','cardLink','modal'],
  poclanosdetail:['button','field','link','cardLink','modal','badge','disclosure'],
} as const;
export const controls:Record<string,[string,string,string]>={
  button:['search','검색 열기 버튼','양쪽 화면의 오른쪽 메뉴에 있는 돋보기입니다. 누르면 검색창이 열리고 Esc로 닫으면 버튼으로 돌아갑니다.'],
  field:['field','포크라노스 검색어','두 글자 이상 입력하고 Enter를 누르면 포크라노스의 통합 검색 결과가 새 탭에서 열립니다.'],
  selection:['genre','장르 또는 스타일 선택','목록의 GENRE와 STYLE은 한 가지 분류를 공유합니다. 다른 분류를 누르면 교체하고, 같은 항목을 다시 누르면 해제합니다.'],
  link:['artist','아티스트 이름 링크','앨범 목록과 상세에 있는 아티스트 이름입니다. 박지우의 소개와 발매작을 원문에서 확인합니다.'],
  cardLink:['cover','앨범 표지 링크','목록과 관련 앨범에서 표지와 제목을 눌러 음반 상세를 엽니다. 목록의 아티스트 이름은 별도 링크입니다.'],
  modal:['footer','포크라노스 안내창','두 화면에서 아래쪽 화살표를 누르면 주소와 공식 채널, 홈으로 연결되는 원본 로고가 나타납니다.'],
  badge:['title','타이틀곡 표시','Brim 상세의 연두색 점 옆에 TITLE을 적어 글자로도 구분합니다. 재생 버튼이 아닙니다.'],
  disclosure:['story','앨범 소개','상세의 more를 누르면 보이던 앨범 소개입니다. 짧은 소개를 처음부터 펼쳐 두고 필요할 때 접습니다.'],
};
export const parts:string[][]=[
  ['poclanos-nav','포크라노스 양쪽 메뉴','앨범 목록과 상세의 왼쪽에는 HOME부터 SHOP까지, 오른쪽에는 ALBUM부터 ARCHIVE까지 원래 순서로 둡니다.'],
  ['poclanos-colors','표지 색상표','앨범 목록에서 음악 분류와 별도로 색을 하나 고릅니다. 색이 칠해지지 않았던 베이지와 남색은 이름을 표시합니다.'],
  ['poclanos-stream','음악 서비스 링크','Brim 상세의 멜론 아이콘과 서비스 이름을 보고 해당 앨범으로 이동합니다.'],
  ['poclanos-facts','발매 정보','Brim 상세의 아티스트, 발매일, 장르, 레이블, 음반 형식과 국가를 읽습니다.'],
  ['poclanos-tracks','수록곡 순서','Brim 상세에 실린 네 곡을 원래 순서로 읽습니다. 두 번째와 세 번째 곡에 타이틀 표시가 있습니다.'],
];
export const proofs:Record<string,string>={
  poclanosalbums:`<h2>회색 표지의 전자음악을 찾을 때</h2>
    <p>원래 화면은 왼쪽 절반에 GENRE와 STYLE을 위아래로 쌓고 오른쪽에 색상표 한 줄을 배치합니다. 색상표 아래가 비어 있어도 앨범은 두 분류가 모두 끝난 뒤 시작합니다. 제안에서는 양쪽 세로 메뉴와 다섯 열의 음반 진열을 유지하고 분류마다 가로폭 전체를 씁니다.</p>
    <div class="measurements"><table><caption>앨범 목록 · 1440 × 1250px · 첫 페이지, 분류 선택 전</caption>
    <thead><tr><th scope="col">비교 항목</th><th scope="col">기존</th><th scope="col">수정 제안</th></tr></thead><tbody>
    <tr><th scope="row">첫 표지 위쪽 위치</th><td>681px</td><td>362px</td></tr>
    <tr><th scope="row">첫 앨범 제목 위치</th><td>869px</td><td>582px</td></tr>
    <tr><th scope="row">표지 한 변</th><td>178px</td><td>209px</td></tr>
    <tr><th scope="row">화면 안에 들어오는 표지</th><td>10장</td><td>15장</td></tr>
    </tbody></table></div>
    <h3>장르와 스타일은 둘 중 하나, 표지 색은 따로</h3>
    <p>원본에서 Electronic을 고르고 Chill을 누르면 장르가 스타일로 교체됩니다. 반면 회색을 고르면 Electronic은 유지됩니다. 제안도 같은 방식으로 선택하며, 원래 색상 값이 없던 베이지와 남색은 보이지 않는 원 대신 이름으로 고릅니다.</p>
    <p>미리보기는 첫 페이지 20장의 개별 앨범에 기록된 분류와 색상만 비교합니다. 표지 색은 사진에서 추정하지 않았습니다. 전체 결과와 다음 페이지, 아티스트 소개, 두 글자 이상 입력한 통합 검색은 포크라노스에서 엽니다.</p>
    <p class="source">2026년 12월 15일 관찰 · 한국어 웹 · <a href="${list}">포크라노스 / ALBUM</a> · <a href="${list}?genre=electronic">Electronic 분류</a></p>`,
  poclanosdetail:`<h2>로고만 알아볼 필요 없이 음악 서비스를 고릅니다</h2>
    <p>박지우의 EP Brim은 표지 아래에 여덟 개의 음악 서비스 로고가 있습니다. 아이콘만 있고 이미지 설명도 없어서 익숙하지 않은 서비스는 목적지를 구분하기 어렵습니다. 원래 로고와 앨범별 링크를 그대로 쓰고 옆에 이름을 붙여 수록곡과 같은 열로 옮겼습니다.</p>
    <div class="measurements"><table><caption>Brim 상세 · 1440 × 1160px · 처음 열었을 때</caption>
    <thead><tr><th scope="col">비교 항목</th><th scope="col">기존</th><th scope="col">수정 제안</th></tr></thead><tbody>
    <tr><th scope="row">이름이 표시되는 서비스</th><td>0곳</td><td>8곳</td></tr>
    <tr><th scope="row">첫 음악 서비스 링크 위치</th><td>632px</td><td>206px</td></tr>
    <tr><th scope="row">앨범 소개를 읽기 위한 조작</th><td>more 1회</td><td>없음</td></tr>
    <tr><th scope="row">첫 수록곡 위쪽 위치</th><td>337px</td><td>377px</td></tr>
    <tr><th scope="row">관련 앨범 제목 영역</th><td>740px</td><td>825px</td></tr>
    </tbody></table></div>
    <h3>두 곡에 찍힌 연두색 점</h3>
    <p>원문에서 Old letter와 Brim은 굵은 글씨와 연두색 점으로 구별됩니다. 두 곡에 TITLE을 함께 표시하고, 긴 첫 곡 이름이 잘리지 않도록 곡 번호와 제목을 분리했습니다. 더 보기를 눌러야 읽을 수 있던 짧은 소개도 펼쳐 두었습니다.</p>
    <p>서비스 선택을 앞에 두면서 수록곡은 40px, 관련 앨범은 85px 아래로 내려갔습니다. 이 화면 높이에서는 관련 앨범 다섯 장의 제목과 아티스트까지 보입니다. 외부 음악 서비스로 이동할 때 원문 링크를 사용하며 미리보기에서 음원을 재생하거나 계정에 연결하지 않습니다.</p>
    <p class="source">2026년 12월 15일 관찰 · 한국어 웹 · <a href="${detail}">포크라노스 / 박지우 / Brim</a></p>`,
};
