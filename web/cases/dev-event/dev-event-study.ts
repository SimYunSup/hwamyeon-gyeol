const list='https://devevent.app/events';
const detail='https://devevent.app/event/detail/3687';
export const profile={
  name:'데브이벤트',noun:'행사',subject:'행사명, 주최',color:'#0043ff',radii:[12,12,7,12],
  items:['Dot4 연말 밋업','AAIF Daegu: AI Agent Show & Tell','Codex Community Meetup: Seoul','AstraFlow 실습 워크숍: 미니 LLM 게이트웨이 만들기'],
  details:['12.17(목) 13:30 접수 마감','12.16(수) 19:00–20:00','12.19(토) 12:00–16:00','12.23(수) 19:00–21:30'],
  filters:['AI','클라우드','블록체인','교육','기술일반'],choices:['타임라인','캘린더'],
  info:'AWSKRUG 데브옵스 소모임은 12월 17일에 신청과 입금을 마감하고 12월 22일 저녁 7시에 열립니다.',
};
export const screens=[
  {id:'sessionslist',name:'데브이벤트',category:'행사 일정',title:'접수 마감과 실제 행사 시간을 구분해 찾기',url:list,
    desc:'종료된 행사를 뒤로 보내고 일정을 접수 마감과 행사 시간으로 나눴습니다. 날짜별 건수를 보면서 주제, 비용, 참여 방식을 조합해 보세요.',
    metrics:['첫 행사 제목 1,065 → 715px','한 화면에 온전히 보이는 제목 1 → 5개']},
  {id:'sessiondetail',name:'데브이벤트',category:'밋업 상세',title:'신청 기한과 참석일을 따로 달력에 담기',url:detail,
    desc:'AWSKRUG 밋업은 17일에 신청을 마감하고 22일에 열립니다. 두 날짜와 장소, 참가비를 신청 링크 옆에서 확인하고 필요한 일정을 파일로 받으세요.',
    metrics:['개최 일시 1,303 → 409px','참가비 항목 1,489 → 591px']},
];
export const usage={
  sessionslist:['button','field','selection','select','chips','carousel','card','badge'],
  sessiondetail:['button','link','cardLink','badge','modal','popover','dataTable'],
} as const;
export const controls:Record<string,[string,string,string]>={
  button:['bookmark','관심 행사 버튼','북마크를 눌러 관심 행사에 담거나 뺍니다. 목록에서는 아이콘으로, 상세에서는 글자와 함께 표시합니다.'],
  link:['apply','주최 측 신청 링크','데브이벤트에서 신청을 대신 받지 않고 주최자의 밋업 안내를 새 탭에서 엽니다.'],
  field:['search','행사 검색','행사명이나 주최자 이름을 입력합니다. 행사 일정에서는 입력한 글자가 포함된 결과와 날짜별 건수가 바뀝니다.'],
  selection:['view','일정 보기 방식','타임라인과 캘린더 중 하나를 선택합니다. 한 번에 한 가지 보기만 켜집니다.'],
  select:['type','행사 유형','스터디, 대회, 웨비나 등 한 가지 유형으로 좁힙니다. 맨 위의 행사 유형을 고르면 조건이 풀립니다.'],
  chips:['filters','행사 조건','AI와 클라우드를 함께 누른 뒤 온라인과 무료 조건을 더해 보세요. 각 조건을 다시 눌러 하나씩 해제할 수 있습니다.'],
  carousel:['banner','추천 행사 배너','추천 행사 열 건의 제목과 포스터, 일정이 함께 넘어갑니다. 이전과 다음 화살표로 넘기거나 자동 넘김을 멈춥니다.'],
  card:['card','타임라인의 행사','행사명과 주최자를 통해 각 안내로 이동합니다. 관심 표시와 공유는 해당 행사에만 적용합니다.'],
  cardLink:['related','같은 날 마감하는 행사','포스터, 제목, 주최자와 마감 시각을 한 링크로 묶어 다른 행사 상세를 엽니다.'],
  badge:['tags','참가 방식과 분류','진행 방식, 비용, 유형과 주제는 행사에 붙은 읽기 전용 정보입니다. 목록의 조건 선택과 구분합니다.'],
  modal:['poster','행사 포스터 확대','포스터를 크게 보고 닫기나 Esc로 원래 버튼에 돌아옵니다.'],
  popover:['calendar','캘린더에 추가','기존 캘린더 메뉴에서 신청 마감과 밋업 참석을 구분하는 제안입니다. 각각 .ics 파일로 받습니다.'],
  dataTable:['summary','행사 요약 표','일시, 장소, 신청 마감, 정원, 참가비, 주최자를 같은 순서로 읽습니다.'],
};
export const parts:string[][]=[
  ['events-header','데브이벤트 메뉴','행사 일정과 주최자, 다시 보기로 이동합니다. 관심 행사는 해당 미리보기에 담은 일정만 보여 줍니다.'],
  ['events-dates','날짜별 행사 수','요일, 날짜와 건수를 함께 읽고 날짜를 고릅니다. 같은 날을 한 번 더 누르면 선택을 해제합니다.'],
  ['events-share','행사 주소 공유','목록과 상세의 공유 버튼입니다. 다른 앱으로 바로 보내지 않고 복사할 수 있도록 원문 주소를 선택해 줍니다.'],
];
export const proofs:Record<string,string>={
  sessionslist:`<h2>오늘 남은 한 건을 먼저 보여 줍니다</h2>
    <p>12월 15일 밤 10시 33분, 데브이벤트의 첫 날짜에는 여섯 건이 있었습니다. 그중 다섯 건은 이미 접수나 행사가 끝났습니다. 이날 남은 일정은 셀렉트스타 웨비나의 밤 11시 59분 접수 마감이지만, 기존 목록에서는 여섯 번째였습니다.</p>
    <div class="measurements"><table><caption>행사 일정 · 1440 × 1320px · 화면 위에서 잰 거리</caption>
    <thead><tr><th scope="col">항목</th><th scope="col">기존</th><th scope="col">수정 제안</th></tr></thead><tbody>
    <tr><th scope="row">행사 검색창</th><td>637px</td><td>512px</td></tr>
    <tr><th scope="row">첫 행사 제목</th><td>1,065px</td><td>715px</td></tr>
    <tr><th scope="row">셀렉트스타 웨비나 제목</th><td>2,095px</td><td>715px</td></tr>
    <tr><th scope="row">끝까지 보이는 행사 제목</th><td>1개</td><td>5개</td></tr>
    </tbody></table></div>
    <h3>날짜가 무엇을 뜻하는지 먼저 고릅니다</h3>
    <p>‘12월 16일 14:00’은 웨비나의 접수 마감이고, 같은 날 ‘19:00–20:00’은 대구 모임의 진행 시간입니다. 원래도 각 카드에 구분이 있었습니다. 제안에서는 전체 44건을 접수 마감 31건, 행사 시간 8건, 종료 5건으로 나눠 원하는 일정만 볼 수 있습니다. 주제별 모아 보기는 목록 뒤로 옮겼습니다.</p>
    <p>원본에서 AI와 클라우드를 동시에 선택할 수 있었습니다. 미리보기에서도 두 주제 중 하나에 맞는 행사를 모으고 온라인, 무료 같은 다른 조건으로 좁힙니다. 반면 타임라인과 캘린더는 한 번에 하나만 켭니다. 지난 행사 148건은 제목과 주최자 위주로 보여 줍니다.</p>
    <p class="source">2026년 12월 15일 관찰 · 한국어 웹 · <a href="${list}">데브이벤트 / 행사 일정</a> · <a href="https://devevent.app/about">개인 프로젝트 운영 소개</a></p>`,
  sessiondetail:`<h2>17일은 신청 마감, 22일은 밋업입니다</h2>
    <p>AWSKRUG 데브옵스 소모임의 제목에는 12월 22일이 적혀 있지만, 바로 아래 달력 그림에는 17일이 크게 표시됩니다. ‘오프라인 진행’ 옆에는 아래에서 장소를 확인하라는 문구가 있습니다. 실제 시작 시각과 건물 이름을 보려면 발표와 참가 안내를 지나 행사 요약까지 내려가야 했습니다.</p>
    <div class="measurements"><table><caption>밋업 상세 · 1440 × 1660px · 행사 요약 표 각 행의 위쪽 위치</caption>
    <thead><tr><th scope="col">항목</th><th scope="col">기존</th><th scope="col">수정 제안</th></tr></thead><tbody>
    <tr><th scope="row">12월 22일 19:00–21:00</th><td>1,303px</td><td>409px</td></tr>
    <tr><th scope="row">센터필드 EAST 18층</th><td>1,350px</td><td>455px</td></tr>
    <tr><th scope="row">신청과 입금 마감</th><td>1,396px</td><td>500px</td></tr>
    <tr><th scope="row">참가비 10,000원</th><td>1,489px</td><td>591px</td></tr>
    </tbody></table></div>
    <h3>무슨 날을 달력에 넣을지 고릅니다</h3>
    <p>행사 요약을 신청 링크 옆으로 올리고 신청 마감 행에 23시 59분까지 표시했습니다. 원래 캘린더 메뉴는 Apple, Google, Outlook 중 앱을 고르는 방식이었습니다. 제안에서는 신청·입금 마감과 두 시간짜리 밋업 중 필요한 일정의 파일을 받습니다. 참석 일정에는 장소도 담았습니다.</p>
    <p>관심 표시는 미리보기 안에서만 유지됩니다. 공유는 원문 주소를 보여 주며, 신청 링크는 주최 측 안내를 엽니다. 로그인, 신청, 결제나 외부 캘린더 계정 연결은 하지 않습니다.</p>
    <p class="source">2026년 12월 15일 관찰 · 한국어 웹 · <a href="${detail}">데브이벤트 / AWSKRUG 데브옵스 소모임 26번째 밋업</a></p>`,
};
