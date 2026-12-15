const list='https://discuss.pytorch.kr/';
const detail=list+'t/pixel-agents-claude-code/12855';
const name='PyTorchKR';
export const profile={
  name,noun:'게시글',subject:'게시글 제목',color:'#0075ad',radii:[4,4,4,4],
  items:['Pixel Agents','ACE Music V1 Flash','P-Accept','SoloSpec'],
  details:['2026.12.15','2026.12.15','2026.12.15','2026.12.14'],
  filters:['공지 사항','읽을거리&정보공유','자유게시판','묻고 답하기'],choices:['카테고리','인기글','최신'],
  info:'파이토치 한국어 커뮤니티의 공개 게시판 7곳에서 최신 글 제목을 검색합니다.',
};
export const screens=[
  {id:'topics',name,category:'모든 게시판',title:'게시판을 바꿔 가며 최신 글 찾기',url:list,
    desc:'각 게시판의 최신 글을 한 표에 모두 나열하는 대신 왼쪽에서 고른 게시판의 글만 오른쪽에 표시합니다. 긴 제목은 줄을 바꿔 끝까지 보여 줍니다.',
    metrics:['게시판 7개를 왼쪽에 모아 표시','읽을거리 12건의 제목을 말줄임 없이 표시']},
  {id:'topic',name,category:'읽을거리&정보공유',title:'Pixel Agents와 다른 도구 비교하기',url:detail,
    desc:'소개 그림 옆에 핵심 요약과 원문 목차를 배치했습니다. 아래 비교표에서 지원 에이전트와 실행 방식을 확인한 뒤 원하는 원문 단락을 열 수 있습니다.',
    metrics:['도구 3종의 비교표를 첫 화면에 표시','설치와 사용 등 원문 7개 단락으로 바로 이동']},
];
export const usage={topics:['link','field'],topic:['link','field']} as const;
export const parts:string[][]=[
  ['pytorchkr-brand','PyTorchKR 로고','파이토치 한국어 커뮤니티의 로고를 누르면 커뮤니티 홈을 엽니다.'],
  ['pytorchkr-board','게시판 이름표','게시판마다 다른 색의 사각형을 이름 앞에 붙입니다. 목록에서 본 색과 이름을 게시글에서도 확인합니다.'],
  ['pytorchkr-directory','게시판별 최신 글','왼쪽에서 게시판을 고르면 오른쪽의 글 제목과 날짜가 바뀝니다. 제목을 누르면 원문이 열립니다.'],
  ['pytorchkr-comparison','에이전트 도구 비교표','세 도구의 표시 방식과 지원 에이전트, 실행 가능 여부를 비교합니다.'],
];
export const proofs:Record<string,string>={
  topics:`<h2>긴 제목을 끝까지 읽고 게시판을 옮길 수 있습니다</h2>
    <p>기존에는 게시판 설명과 글 수 옆의 좁은 칸에 최신 글을 넣었습니다. ‘읽을거리&amp;정보공유’에만 글이 12건이라 다음 게시판은 화면 위에서 628px 아래에 시작했습니다.</p>
    <div class="measurements"><table><caption>파이토치 한국어 커뮤니티 · 2026년 12월 15일 · 1440 × 1200px</caption>
    <thead><tr><th>항목</th><th>기존</th><th>수정 제안</th></tr></thead><tbody>
    <tr><th>게시판 선택</th><td>표 안에 설명과 최신 글을 함께 표시</td><td>게시판 7개와 글 수를 왼쪽에 고정된 순서로 표시</td></tr>
    <tr><th>읽을거리 12건</th><td>제목 한 줄, 긴 제목은 말줄임</td><td>폭 826px의 목록에서 제목 줄 바꿈</td></tr>
    <tr><th>검색 시작</th><td>돋보기를 누르면 입력란이 열림</td><td>상단에 제목 검색란을 항상 표시</td></tr>
    </tbody></table></div>
    <h3>게시판을 고르면 최신 글이 바뀝니다</h3><p>처음에는 ‘읽을거리&amp;정보공유’를 엽니다. ‘묻고 답하기’를 선택하면 질문 7개가 표시됩니다. 원본에 최신 글이 없던 PyTorch Core SIG는 빈 목록으로 안내합니다. 게시판별 글 수는 원본에서 월 단위로 표시된 경우에만 ‘/ 월’을 붙였습니다.</p>
    <p>두 미리보기의 검색 범위는 촬영한 목록의 공개 제목 37건입니다. 제목과 ‘게시판 전체 보기’는 실제 커뮤니티로 연결됩니다.</p>
    <p class="source">출처 · <a href="${list}">PyTorchKR / 모든 게시판</a> · <a href="${list}c/news/14">읽을거리&amp;정보공유</a></p>`,
  topic:`<h2>비교표를 먼저 보고 필요한 단락으로 이동합니다</h2>
    <p>원문에서는 핵심 요약과 그림, 소개를 차례로 지나야 abtop과 Claude HUD를 비교할 수 있었습니다. 제안 화면은 그림 옆에 요약을 두고 바로 아래에 세 도구의 차이를 보여 줍니다.</p>
    <div class="measurements"><table><caption>Pixel Agents 게시글 · 2026년 12월 15일 · 1440 × 1200px, 화면 위에서 잰 거리</caption>
    <thead><tr><th>항목</th><th>기존</th><th>수정 제안</th></tr></thead><tbody>
    <tr><th>도구 비교</th><td>비교 단락 제목 1,824px</td><td>요약 비교표 시작 820px</td></tr>
    <tr><th>설치와 사용</th><td>단락 제목 5,236px</td><td>해당 단락으로 가는 링크 655px</td></tr>
    <tr><th>표의 비교 항목</th><td>5개</td><td>표시 방식·지원 에이전트·실행 여부 3개</td></tr>
    </tbody></table></div>
    <p>이 화면은 게시글 전문이 아니라 공개 글의 요약입니다. ‘도구 비교’를 누르면 상태 수집 방식과 표시 정보까지 담은 원문 표를 볼 수 있습니다. 태그 7개는 같은 태그가 붙은 글 목록으로 연결됩니다.</p>
    <p>기존 화면에서 작성자의 사진과 이름은 가렸습니다. 제안 화면에는 작성자 정보를 싣지 않았습니다.</p>
    <p class="source">출처 · <a href="${detail}">PyTorchKR / Pixel Agents 소개</a> · <a href="${detail}#p-23798-pixel-agents-vs-abtop-claude-hud-3">원문 비교표</a></p>`,
};
