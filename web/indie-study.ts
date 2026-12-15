const list='https://your-mind.com/product/list.html?cate_no=27';
const detail='https://your-mind.com/product/detail.html?product_no=6212';
export const offlineUrl='https://your-mind.com/yourmind/offline.html';
export const profile={
  name:'유어마인드',noun:'도서',subject:'책 제목 또는 작가',color:'#111111',radii:[50,0,0,0],
  items:['전갈 a의 생애','베를린과 뮌헨의 케밥과 수영장','야들야들 오밀조밀 어찌저찌 흐물흐물 (개정증보판)','The Begonia Isle, 베고니아 섬'],
  details:['김미래, 허지영 · 22,000원','후루룩 · 10,000원','이원희 · 18,000원','이정희 · 20,000원'],
  filters:['새로운 책','재입고','이미지','텍스트'],choices:['BOOKS','GOODS','WORKSHOP'],
  info:'이규태의 산문집은 136 × 225mm, 232쪽입니다. 한 권에 30,000원이며 90,000원 이상 주문 시 무료 배송입니다.',
};
export const screens=[
  {id:'editions',name:'유어마인드',category:'책 목록',title:'표지와 작가, 가격을 비교해 책 고르기',url:list,
    desc:'표지 위의 빈 공간을 덜어내고 작가와 가격을 제목 아래 한 줄에 맞췄습니다. 첫 페이지 36권에서 제목이나 작가를 검색할 수 있습니다.',
    metrics:['첫 제목 위치 885 → 473px','한 화면에서 가격까지 보이는 책 4 → 8권']},
  {id:'edition',name:'유어마인드',category:'책 상세',title:'이규태 산문집의 판형과 속지 살펴보기',url:detail,
    desc:'표지 옆에서 열두 장의 사진을 골라 보고 A4 용지와 책 크기를 비교하세요. 수량을 바꾸면 총액과 무료 배송까지 남은 금액이 바뀝니다.',
    metrics:['판형 위치 1,166 → 276px','세로로 이어진 사진 12장 → 한곳에서 선택']},
];
export const usage={
  editions:['button','link','field','inputGroup','cardLink','pagination','disclosure'],
  edition:['button','link','field','inputGroup','cardLink','disclosure','stepper','modal'],
} as const;
export const parts:string[][]=[
  ['indie-header','유어마인드 책방 메뉴','책방의 집 모양 로고로 홈에 가거나 전체 메뉴에서 책과 문구 분류를 펼칩니다. 검색은 책 목록 첫 페이지 안에서 작가와 제목을 찾습니다.'],
  ['indie-photos','표지와 속지 사진','세로로 이어지던 사진을 한곳에 모은 제안입니다. 작은 사진을 선택하면 해당 장면과 설명, 사진 번호가 바뀝니다.'],
];
export const proofs:Record<string,string>={
  editions:`<h2>같은 네 열에 두 줄의 책값이 보입니다</h2>
    <p>‘전갈 a의 생애’와 ‘베를린과 뮌헨의 케밥과 수영장’은 가로세로 비율이 크게 다릅니다. 원래 표지 파일에는 그림 위에 투명한 여백이 있어서 첫 줄 제목이 화면 위에서 885px 아래에 있었습니다.</p>
    <div class="measurements"><table><caption>BOOKS 첫 페이지 · 1440 × 1230px · 화면 위에서 잰 거리</caption>
    <thead><tr><th scope="col">항목</th><th scope="col">기존</th><th scope="col">수정 제안</th></tr></thead><tbody>
    <tr><th scope="row">첫 줄 제목</th><td>885px</td><td>473px</td></tr>
    <tr><th scope="row">첫 줄 가격</th><td>927px 또는 959px</td><td>네 권 모두 536px</td></tr>
    <tr><th scope="row">두 번째 줄 제목</th><td>1,795px</td><td>878px</td></tr>
    <tr><th scope="row">가격까지 보이는 책</th><td>4권</td><td>8권</td></tr>
    </tbody></table></div>
    <h3>표지의 비율은 남기고 가격 위치를 맞췄습니다</h3>
    <p>그림을 자르지 않고 투명한 테두리만 덜어냈습니다. 제목과 작가 이름을 나누고 같은 줄에서 가장 긴 제목만큼 자리를 비워 네 권의 가격을 나란히 읽을 수 있습니다.</p>
    <p>전체 메뉴 안에 있던 ‘새로운 책’, ‘재입고’ 등의 분류 링크를 목록 위로 꺼냈습니다. 검색창은 첫 페이지 36권만 찾습니다. 책과 분류, 다음 페이지는 실제 책방의 해당 주소로 연결됩니다.</p>
    <p class="source">2026년 12월 15일 관찰 · <a href="${list}">유어마인드 / BOOKS / 첫 페이지</a></p>`,
  edition:`<h2>책의 크기와 속지를 표지 옆에서 확인합니다</h2>
    <p>‘면이 선이 된다는 사실만으로’는 세로 225mm에 232쪽인 산문집입니다. 기존 화면에서 판형과 쪽수는 구매 버튼 아래에 있고, 앞표지 뒤로 사진 열한 장이 길게 이어졌습니다.</p>
    <div class="measurements"><table><caption>책 상세 · 1440 × 1350px · 화면 위에서 잰 거리</caption>
    <thead><tr><th scope="col">항목</th><th scope="col">기존</th><th scope="col">수정 제안</th></tr></thead><tbody>
    <tr><th scope="row">판형</th><td>1,166px</td><td>276px</td></tr>
    <tr><th scope="row">쪽수</th><td>1,226px</td><td>353px</td></tr>
    <tr><th scope="row">사진 탐색</th><td>사진 12장을 세로로 스크롤</td><td>작은 사진 12장 중 선택</td></tr>
    <tr><th scope="row">첫 관련 상품 이미지</th><td>10,699px</td><td>913px</td></tr>
    </tbody></table></div>
    <h3>판형 바로 옆에서 A4와 비교하기</h3>
    <p>사진 위에 있던 ‘크기 비교하기’를 판형 옆으로 옮겼습니다. 210 × 297mm인 A4 용지와 136 × 225mm인 책을 같은 축척으로 그려 나란히 보여 줍니다.</p>
    <p>한 권은 30,000원입니다. 세 권을 고르면 총액이 90,000원이 되어 무료 배송 기준에 도달합니다. 장바구니는 미리보기 안에서만 바뀌며 ‘바로 구매하기’는 책방의 상품 페이지를 엽니다. 외부 간편결제는 재현하지 않았습니다.</p>
    <p class="source">2026년 12월 15일 관찰 · <a href="${detail}">유어마인드 / 면이 선이 된다는 사실만으로 · 이규태</a></p>`,
};
