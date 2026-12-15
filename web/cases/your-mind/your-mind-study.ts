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
    desc:'책방 이름 사이에 책 세 권을 펼쳐 놓았습니다. 전시에서는 표지를 둘러보고, 색인에서는 같은 36권의 제목과 작가, 가격을 한 줄씩 비교하세요.',
    metrics:['표지 중심의 전시와 한 줄 색인 전환','첫 줄의 책값 위치 927~959px → 864px']},
  {id:'edition',name:'유어마인드',category:'책 상세',title:'이규태 산문집의 판형과 속지 살펴보기',url:detail,
    desc:'책을 펼친 듯 왼쪽에는 사진, 오른쪽에는 제목과 글을 놓았습니다. 속지 사진을 골라 확대하고 A4 용지와 책의 크기를 비교할 수 있습니다.',
    metrics:['판형 위치 1,166 → 426px','세로로 이어진 사진 12장 → 한곳에서 선택·확대']},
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
  editions:`<h2>책을 둘러볼 때와 한 권을 찾을 때를 나눴습니다</h2>
    <p>원본은 표지 위에 넓은 여백을 두고 가로로 긴 책과 세로로 긴 책을 한 선반에 나란히 세웠습니다. 이 여유를 없애는 대신 서점 이름 사이에 실제 표지 세 장을 겹쳐 놓았습니다. 마우스를 올리거나 키보드로 이동하면 해당 표지가 맨 앞으로 나옵니다.</p>
    <div class="measurements"><table><caption>BOOKS 첫 페이지 · 1440 × 1230px · 화면 위에서 잰 거리</caption>
    <thead><tr><th scope="col">항목</th><th scope="col">기존</th><th scope="col">수정 제안</th></tr></thead><tbody>
    <tr><th scope="row">첫 줄 제목</th><td>885px</td><td>805px</td></tr>
    <tr><th scope="row">첫 줄 가격</th><td>927px 또는 959px</td><td>네 권 모두 864px</td></tr>
    <tr><th scope="row">두 번째 줄 제목</th><td>1,795px</td><td>1,237px</td></tr>
    <tr><th scope="row">목록 보기</th><td>표지 4열</td><td>전시 4열 또는 색인 1열</td></tr>
    </tbody></table></div>
    <h3>표지의 비율은 남기고 가격 위치를 맞췄습니다</h3>
    <p>그림을 자르지 않고 투명한 테두리만 덜어냈습니다. 제목과 작가 이름을 나누고 같은 줄에서 가장 긴 제목만큼 자리를 비워 네 권의 가격을 나란히 읽을 수 있습니다.</p>
    <p>전시의 첫 화면에는 가격까지 네 권이 보입니다. 제목이나 작가를 찾고 있다면 ‘색인’으로 바꿔 작은 표지와 서지 정보를 한 줄씩 비교할 수 있습니다. 보기를 바꿔도 검색어와 결과 순서가 유지됩니다. 검색 범위는 첫 페이지 36권입니다.</p>
    <p class="source">2026년 12월 15일 관찰 · <a href="${list}">유어마인드 / BOOKS / 첫 페이지</a></p>`,
  edition:`<h2>책의 크기와 속지를 표지 옆에서 확인합니다</h2>
    <p>‘면이 선이 된다는 사실만으로’는 세로 225mm에 232쪽인 산문집입니다. 기존 화면에서 판형과 쪽수는 구매 버튼 아래에 있고, 앞표지 뒤로 사진 열한 장이 길게 이어졌습니다.</p>
    <div class="measurements"><table><caption>책 상세 · 1440 × 1350px · 화면 위에서 잰 거리</caption>
    <thead><tr><th scope="col">항목</th><th scope="col">기존</th><th scope="col">수정 제안</th></tr></thead><tbody>
    <tr><th scope="row">판형</th><td>1,166px</td><td>426px</td></tr>
    <tr><th scope="row">쪽수</th><td>1,226px</td><td>503px</td></tr>
    <tr><th scope="row">사진 탐색</th><td>사진 12장을 세로로 스크롤</td><td>사진 띠에서 선택한 뒤 큰 사진을 눌러 확대</td></tr>
    <tr><th scope="row">첫 관련 상품 이미지</th><td>10,699px</td><td>1,114px</td></tr>
    </tbody></table></div>
    <h3>판형 바로 옆에서 A4와 비교하기</h3>
    <p>사진 위에 있던 ‘크기 비교하기’를 판형 옆으로 옮겼습니다. 210 × 297mm인 A4 용지와 136 × 225mm인 책을 같은 축척으로 그려 나란히 보여 줍니다.</p>
    <p>한 권은 30,000원입니다. 세 권을 고르면 총액이 90,000원이 되어 무료 배송 기준에 도달합니다. 장바구니는 미리보기 안에서만 바뀌며 ‘바로 구매하기’는 책방의 상품 페이지를 엽니다. 외부 간편결제는 재현하지 않았습니다.</p>
    <p class="source">2026년 12월 15일 관찰 · <a href="${detail}">유어마인드 / 면이 선이 된다는 사실만으로 · 이규태</a></p>`,
};
