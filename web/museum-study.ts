const list='https://www.mmca.go.kr/exhibitions/progressList.do';
const detail='https://www.mmca.go.kr/exhibitions/exhibitionsDetail.do?exhFlag=1&exhId=202601160002037';
export const profile={
  name:'국립현대미술관',noun:'전시',subject:'전시명',color:'#000000',radii:[999,999,999,0],
  items:['읽기의 기술','조지아 오키프와 미국 모더니즘','서도호의 현장들','MMCA 뉴미디어 소장품 특별전 «기술의 노스탤지어»','미술관 길목 프로젝트 : 로와정','개방 수장고: 국립현대미술관 소장품'],
  details:['서울 · 2027-04-11까지','과천 · 2027-03-21까지','서울 · 2027-01-10까지','청주 · 2027-03-14까지','청주 · 2027-06-30까지','청주 · 2028-12-31까지'],
  filters:['서울','과천','덕수궁','청주','어린이미술관'],choices:['최신','조회','전시명'],
  info:'미술관과 전시 구분을 선택한 뒤 전시 기간을 비교하세요. 오디오가이드는 국립현대미술관에서 들을 수 있습니다.',
};
export const screens=[
  {id:'exhibits',name:profile.name,category:'현재 전시',title:'전시 기간을 한 줄에서 비교하기',url:list,
    desc:'포스터 아래로 기간을 옮겨 네 전시의 날짜가 같은 높이에서 시작합니다. 미술관과 전시 구분을 고르거나 작가명으로 검색해 보세요.',
    metrics:['전시 기간 15 → 17px','첫 줄 날짜 높이 차이 85 → 0px']},
  {id:'exhibit',name:profile.name,category:'전시 상세',title:'«읽기의 기술»의 전시 자료 살펴보기',url:detail,
    desc:'전시 포스터와 두 자료의 설명이 잘리지 않게 폭을 조정했습니다. 이미지를 넘기거나 확대하고 전시 장소와 관람료를 확인해 보세요.',
    metrics:['온전히 보이는 이미지 칸 2 → 3개','기간·장소 15 → 18px']},
];
export const usage={
  exhibits:['link','field','button','selection','select','cardLink','badge','pagination'],
  exhibit:['link','button','carousel','modal','disclosure'],
} as const;
export const parts:string[][]=[
  ['museum-header','미술관 상단 메뉴','국립현대미술관의 한글·영문 로고와 관람, 전시, 소장품 등 여섯 메뉴를 한데 모았습니다.'],
  ['museum-card','전시 포스터 카드','포스터와 기간, 미술관, 전시 이름을 차례로 읽고 오디오가이드는 별도 링크로 엽니다.'],
  ['museum-gallery','전시 이미지와 작품 설명','«읽기의 기술» 포스터와 자료를 화면 너비에 따라 한 장에서 세 장씩 넘깁니다. 이미지를 누르면 크게 보입니다.'],
];
export const proofs:Record<string,string>={
  exhibits:`<h2>전시마다 달랐던 기간의 위치를 맞췄습니다</h2>
    <p>기존 목록에서 기간은 소개 문장과 주제어 뒤에 있었습니다. 제목이나 주제어가 두 줄이 되면 날짜도 아래로 밀렸습니다. 첫 줄에서 가장 위에 있던 ‘서도호의 현장들’과 가장 아래에 있던 ‘조지아 오키프와 미국 모더니즘’의 기간은 세로로 85px 떨어져 있었습니다.</p>
    <div class="measurements"><table><caption>첫 줄 네 전시의 기간 시작 위치</caption>
    <thead><tr><th scope="col">전시</th><th scope="col">기존</th><th scope="col">적용 후</th></tr></thead><tbody>
      <tr><th scope="row">읽기의 기술</th><td>1,205px</td><td>915px</td></tr>
      <tr><th scope="row">조지아 오키프와 미국 모더니즘</th><td>1,268px</td><td>915px</td></tr>
      <tr><th scope="row">서도호의 현장들</th><td>1,183px</td><td>915px</td></tr>
      <tr><th scope="row">기술의 노스탤지어</th><td>1,213px</td><td>915px</td></tr>
    </tbody></table></div>
    <p class="context">2026년 12월 15일 · PC 1440 × 1360px · 전체 미술관, 전체 구분, 최신순 · 화면 위쪽에서 날짜 영역까지의 거리</p>
    <h3>포스터 크기는 유지하고 날짜를 먼저 보여 줍니다</h3>
    <p>검색과 필터, 정렬 사이의 여백을 줄여 포스터 시작점을 672px에서 582px로 올렸습니다. 포스터 아래 첫 줄에 기간을 배치하고 글자 크기를 15px에서 17px로 키웠습니다. 기간의 글자색은 #777에서 #333으로, 선택하지 않은 미술관 이름은 #949494에서 #555로 바꿨습니다.</p>
    <p>미리보기는 촬영일의 전시 15건을 담고 있습니다. ‘읽기의 기술’은 상세 미리보기로, 나머지 전시와 오디오가이드는 미술관 원문으로 연결됩니다.</p>
    <p class="source">출처 · <a href="${list}">국립현대미술관 / 현재 전시</a></p>`,
  exhibit:`<h2>세 번째 자료의 표지와 설명이 끝까지 보입니다</h2>
    <p>«읽기의 기술»의 첫 화면에는 전시 포스터와 「최정호체」 원도, 『뿌리깊은나무』 창간호가 나란히 놓입니다. 기존에는 세 번째 칸 500px 중 292px만 보였습니다. 잡지 표지 오른쪽과 디자이너·사진가 정보가 화면 밖에 있었습니다.</p>
    <div class="measurements"><table><caption>같은 전시의 첫 이미지 묶음과 관람 정보</caption>
    <thead><tr><th scope="col">측정 항목</th><th scope="col">기존</th><th scope="col">적용 후</th></tr></thead><tbody>
      <tr><th scope="row">온전히 보이는 이미지 칸</th><td>2개</td><td>3개</td></tr>
      <tr><th scope="row">세 번째 칸의 보이는 폭 / 전체 폭</th><td>292 / 500px</td><td>431 / 431px</td></tr>
      <tr><th scope="row">자료 설명 글자 크기</th><td>15px</td><td>16px</td></tr>
      <tr><th scope="row">기간과 장소 글자 크기</th><td>15px</td><td>18px</td></tr>
      <tr><th scope="row">전시 소개 시작 위치</th><td>1,002px</td><td>969px</td></tr>
    </tbody></table></div>
    <p class="context">2026년 12월 15일 · PC 1440 × 1360px · 이미지 칸은 설명을 포함한 영역이며 폭과 위치는 가장 가까운 픽셀로 반올림했습니다.</p>
    <h3>자료 비율을 유지하고 관람 장소를 강조했습니다</h3>
    <p>가로 1,380px에서 두 간격 44px씩을 뺀 나머지를 세 칸으로 나눴습니다. 사진을 잘라 채우지 않고 설명을 각 자료 아래에 붙였습니다. 제목 아래 기간과 ‘서울 지하 1층 6,7전시실, 전시마당’의 글자색은 #949494에서 #333으로 바꿨습니다.</p>
    <p>미리보기에서는 포스터와 자료 총 12장을 넘겨 보고 이미지를 확대할 수 있습니다. 스크랩은 미리보기 안에서만 바뀌며 예약과 오디오가이드는 미술관에서 열립니다.</p>
    <p class="source">출처 · <a href="${detail.replace('&','&amp;')}">국립현대미술관 / 읽기의 기술</a></p>`,
};
