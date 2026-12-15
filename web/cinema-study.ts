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
    desc:'포스터 옆에 제목과 개봉 상태, 예매율, 날짜를 모았습니다. 개봉작만 남겨도 원래 박스오피스 순위를 확인할 수 있습니다.',
    metrics:['한 줄에 세로형 4편 → 가로형 2편','개봉 여부를 날짜 대신 문구로 표시']},
  {id:'movie',name:'메가박스',category:'영화 상세',title:'어벤져스: 둠스데이 관람 정보 확인하기',url:detail,
    desc:'줄거리 아래 흩어져 있던 상영 시간과 관람 등급, 개봉일을 예매 버튼 바로 위에 모았습니다. 상영 방식의 긴 목록은 필요할 때 펼쳐 보세요.',
    metrics:['상영 시간·관람 등급·개봉일을 첫 화면으로 이동','일반 예매와 Dolby Cinema 예매를 제목 아래 배치']},
];
export const usage={
  movies:['button','link','field','toggleSwitch','badge','card','modal'],
  movie:['button','link','tabs','badge','disclosure','modal','carousel'],
} as const;
export const parts:string[][]=[
  ['cinema-header','메가박스 내비게이션','중앙의 로고 양옆에 영화·예매·극장과 이벤트·스토어·혜택을 배치합니다.'],
  ['cinema-card','박스오피스 영화 카드','포스터 옆에서 개봉 상태와 예매율을 비교하고 포스터를 눌러 줄거리를 읽습니다.'],
  ['cinema-facts','관람 정보','예매 전에 상영 시간, 관람 등급, 개봉일을 한 줄에서 확인합니다.'],
  ['cinema-stills','영화 스틸컷','작은 사진을 누르거나 이전·다음 버튼으로 영화 장면을 살펴봅니다.'],
];
export const proofs:Record<string,string>={
  movies:`<h2>포스터 아래에서 찾던 정보를 바로 옆에 놓았습니다</h2>
    <p>예매율 1위와 2위는 모두 아직 개봉하지 않은 작품입니다. 기존 목록에서는 날짜를 오늘과 대조해야 했습니다. 이제 등급 옆에 ‘개봉 예정’ 또는 ‘개봉작’을 표시합니다.</p>
    <div class="measurements"><table><caption>박스오피스 상위 8편 · 1440px 화면</caption>
    <thead><tr><th>항목</th><th>기존</th><th>수정 제안</th></tr></thead><tbody>
    <tr><th>배치</th><td>포스터 4열</td><td>가로 카드 2열</td></tr>
    <tr><th>영화명</th><td>한 줄 말줄임</td><td>제목 끝까지 줄 바꿈</td></tr>
    <tr><th>예매율과 개봉일</th><td>가로 한 줄</td><td>항목별 한 줄</td></tr>
    <tr><th>줄거리</th><td>포스터에 마우스를 올리면 표시</td><td>포스터의 ‘줄거리 보기’를 눌러 열기</td></tr>
    </tbody></table></div>
    <h3>한 줄에 보이는 포스터 수를 줄인 이유</h3><p>3위 제목은 원래 한 줄에 327px이 필요했지만 등급 옆에는 200px만 남았습니다. 포스터를 작게 하고 제목과 예매 버튼을 옆으로 옮겨 긴 제목도 전부 표시합니다.</p>
    <p>2026년 12월 15일 기준 ‘개봉작만’을 켜면 5·7·8위가 남습니다. 미리보기는 상위 8편으로 한정되며 실제 예매나 계정 저장은 하지 않습니다.</p>
    <p class="source">출처 · <a href="${list}">메가박스 / 전체영화 / 박스오피스</a></p>`,
  movie:`<h2>150분짜리 영화인지 예매 전에 확인합니다</h2>
    <p>기존 화면에서는 포스터 아래에 예매 버튼이 먼저 나오고, 상영 시간은 줄거리와 긴 상영 방식 목록을 지나 화면 위에서 약 1,000px 아래에 있었습니다.</p>
    <div class="measurements"><table><caption>영화 상세 · 1440 × 1260px</caption>
    <thead><tr><th>항목</th><th>기존</th><th>수정 제안</th></tr></thead><tbody>
    <tr><th>상영 시간</th><td>장르 뒤에 표기</td><td>관람 정보 첫 항목 · 150분</td></tr>
    <tr><th>등급과 개봉일</th><td>감독·장르와 같은 줄</td><td>예매 바로 위 · 12세 이상, 2026.12.16</td></tr>
    <tr><th>예매 위치</th><td>오른쪽 포스터 아래</td><td>제목과 관람 정보 아래</td></tr>
    <tr><th>전체 상영 방식</th><td>줄거리 직후 항상 노출</td><td>출연진 아래에서 펼치기</td></tr>
    </tbody></table></div>
    <p>포스터는 왼쪽으로 옮겼습니다. 오른쪽에서 영화명과 장르, 예매율, 관람 조건을 읽은 다음 일반 예매와 Dolby Cinema 중 하나를 고를 수 있습니다. 상영관 로고는 그대로 남겼습니다.</p>
    <p>2026년 12월 15일 촬영 당시 개봉 전이라 실관람평은 0건입니다. 예고편은 원본 링크로 열리고 스틸컷은 여섯 장을 넘겨 볼 수 있습니다.</p>
    <p class="source">출처 · <a href="${detail}">메가박스 / 어벤져스: 둠스데이 / 주요정보</a></p>`,
};
