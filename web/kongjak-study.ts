const projects='https://kongjak.dev/#projects';
const about='https://kongjak.dev/#about';
export const profile={
  name:'kongjak.dev',noun:'프로젝트',subject:'프로젝트명',color:'#315d91',radii:[4,4,999,5],
  items:['KOIN','Koreatech Board','Local Balance Trip','LineageOS for EF65S','gobuild'],
  details:['Kotlin · Jetpack Compose · MVI','Kotlin · Jetpack Compose · Go · Python','Kotlin · Jetpack Compose · MVI · Hilt · Ktor · Naver Map','AOSP · C++ · Linux','Go · CLI'],
  filters:[],choices:[],info:'공우진이 참여한 프로젝트와 Android 개발 활동, 오픈소스 기여를 소개합니다.',
};
export const screens=[
  {id:'projects',name:profile.name,category:'프로젝트',title:'두 Android 앱의 화면과 개발 역할 비교하기',url:projects,
    desc:'KOIN과 Koreatech Board의 화면을 세 장씩 나란히 놓았습니다. 가운데 화면을 넘기면서 앱 아래에서 맡은 역할과 사용 기술을 비교할 수 있습니다.',
    metrics:['처음 보이는 앱 화면 2장 → 6장','이전·다음 버튼 30px → 44px']},
  {id:'portfolio',name:profile.name,category:'소개와 활동 이력',title:'공우진의 활동 이력과 오픈소스 기여 살펴보기',url:about,
    desc:'소개 글 아래에서 활동 이력과 오픈소스 기여를 나란히 읽습니다. 같은 저장소의 기여를 모으고 GitHub에서 열 수 있는 변경 요청 번호를 표시했습니다.',
    metrics:['활동 기간 글자 크기 10px → 13px','첫 기여 링크의 위치 747px → 452px']},
];
export const usage={
  projects:['button','link','badge','card','carousel'],
  portfolio:['button','link'],
} as const;
export const parts:string[][]=[
  ['kongjak-header','kongjak. 내비게이션','로고에서 포트폴리오 첫 화면으로 이동합니다. 프로젝트·기술 스택·소개·블로그 링크와 밝은 테마, 어두운 테마 전환을 제공합니다.'],
  ['kongjak-timeline','활동 이력','처음 활동한 연도가 최근인 순서로 역할과 소속을 표시합니다. 지금도 맡고 있는 역할에는 ‘현재’와 채운 점을 함께 표시합니다.'],
  ['kongjak-contributions','저장소별 오픈소스 기여','저장소 이름 아래에서 기여 내용을 비교하고 선택한 변경 요청을 GitHub에서 엽니다.'],
];
export const proofs:Record<string,string>={
  projects:`<h2>앱 화면을 가리던 화살표를 아래로 옮겼습니다</h2>
    <p>기존에는 앱마다 화면 한 장만 보이고 오른쪽 아래에 이전·다음 버튼이 겹쳤습니다. KOIN의 하단 메뉴와 Koreatech Board의 내비게이션 일부가 버튼 뒤에 가려졌습니다.</p>
    <div class="measurements"><table><caption>프로젝트 · 1440 × 1220px · 두 앱 모두 첫 번째 화면</caption>
    <thead><tr><th>항목</th><th>기존</th><th>수정 제안</th></tr></thead><tbody>
    <tr><th>앱마다 보이는 화면</th><td>1장</td><td>가운데 1장과 양옆 2장</td></tr>
    <tr><th>넘김 버튼 위치</th><td>이미지 하단과 33px 겹침</td><td>이미지 아래 16px 간격</td></tr>
    <tr><th>각 화살표 버튼</th><td>30 × 30px</td><td>44 × 44px</td></tr>
    <tr><th>앱 설명</th><td>화면 오른쪽 · 13px</td><td>화면 아래 · 15px</td></tr>
    <tr><th>그 밖의 프로젝트 3개</th><td>2개와 1개로 두 줄</td><td>한 줄에 3개</td></tr>
    </tbody></table></div>
    <h3>두 앱의 화면을 따로 넘깁니다</h3>
    <p>가운데에는 원본 첫 화면을 두고, 이전 화면과 다음 화면을 작게 배치했습니다. 화살표를 누르면 가운데 이미지와 화면 이름, 순번만 바뀌고 다른 앱의 선택은 유지됩니다. 프로젝트 제목에는 목적지인 GitHub를 적었습니다.</p>
    <p>2026년 12월 15일 공개 포트폴리오의 앱 이미지 여섯 장과 프로젝트 다섯 개를 사용했습니다. 기술 이름은 선택하거나 지우는 필터가 아니라 각 프로젝트의 사용 기술입니다.</p>
    <p class="source">출처 · <a href="${projects}">kongjak.dev / 프로젝트</a></p>`,
  portfolio:`<h2>이력 옆에서 실제 코드 기여를 찾습니다</h2>
    <p>기존에는 오른쪽 열에 활동 이력 여섯 개를 모두 나열한 뒤 오픈소스 기여 다섯 건이 이어졌습니다. 소개 글을 위로 옮기고 그 아래 왼쪽에는 활동 이력을, 오른쪽에는 오픈소스 기여를 배치했습니다.</p>
    <div class="measurements"><table><caption>소개 · 1440 × 960px · 화면 위쪽에서 측정</caption>
    <thead><tr><th>항목</th><th>기존</th><th>수정 제안</th></tr></thead><tbody>
    <tr><th>첫 활동 이력 시작점</th><td>238px</td><td>407px</td></tr>
    <tr><th>첫 기여 링크 시작점</th><td>747px</td><td>452px</td></tr>
    <tr><th>활동 기간 글자 크기</th><td>10px</td><td>13px</td></tr>
    <tr><th>기여 링크 높이</th><td>약 20px</td><td>52px</td></tr>
    <tr><th>Tempus 기여 3건</th><td>각 줄에 저장소 이름 반복</td><td>한 제목 아래 #887 · #817 · #97</td></tr>
    </tbody></table></div>
    <h3>기간과 변경 내용을 구분하는 기준</h3>
    <p>이력은 첫 연도가 최근인 순서로 정렬했습니다. 원문에 ‘현재’가 있는 세 역할만 점을 채웠고 ‘2025, 2026’처럼 따로 적은 연도는 그대로 뒀습니다. 기여 내역에는 원래 링크에 담긴 변경 요청 번호를 꺼내 적었습니다.</p>
    <p>2026년 12월 15일 공개 소개 기준입니다. 기여 링크는 원래 GitHub 주소를 가리키며 변경 요청의 병합 여부는 표시하지 않습니다.</p>
    <p class="source">출처 · <a href="${about}">kongjak.dev / 소개 · 오픈소스 기여</a></p>`,
};
