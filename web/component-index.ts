export const components: {id:string; name:string; group:string; description:string}[] = [
  {id:'button', name:'버튼', group:'동작', description:'누르면 바로 실행할 동작에 씁니다. 한 화면에서 가장 중요한 동작만 채운 버튼으로 강조하세요.'},
  {id:'toggleSwitch', name:'스위치', group:'동작', description:'별도로 저장할 필요 없이 즉시 켜고 끄는 설정에 씁니다. 상태가 바뀌어도 설정 이름은 그대로 둡니다.'},
  {id:'selection', name:'선택 버튼 그룹', group:'동작', description:'여러 버튼 중 하나를 눌러 같은 내용을 다른 방식으로 봅니다. 누른 버튼에 선택 상태가 남습니다.'},

  {id:'field', name:'입력 필드', group:'입력과 선택', description:'이름, 날짜, 이메일처럼 짧은 값을 입력받습니다. 입력 조건과 오류는 해당 칸 바로 아래에 표시합니다.'},
  {id:'inputGroup', name:'입력 그룹', group:'입력과 선택', description:'입력 칸과 관련 동작을 같은 테두리 안에 둡니다. 검색어를 입력하고 Enter를 누르거나 검색 버튼을 누르세요.'},
  {id:'textarea', name:'여러 줄 입력', group:'입력과 선택', description:'메모처럼 긴 글에 씁니다. 입력한 글자 수와 최대 글자 수를 함께 보여 줍니다.'},
  {id:'checkbox', name:'체크박스', group:'입력과 선택', description:'서로 독립적인 항목을 원하는 만큼 선택합니다. 선택한 항목을 다시 누르면 해제됩니다.'},
  {id:'radio', name:'라디오 버튼', group:'입력과 선택', description:'서로 배타적인 선택지를 나란히 보여 줍니다. 다른 항목을 고르면 이전 선택이 해제됩니다.'},
  {id:'select', name:'선택 목록', group:'입력과 선택', description:'현재 값만 표시하고 목록을 펼쳐 다른 값을 고릅니다. 선택지가 많거나 공간이 좁을 때 적합합니다.'},
  {id:'chips', name:'선택 칩', group:'입력과 선택', description:'짧은 선택지를 한눈에 보여 줍니다. 하나만 고르는 조건과 여러 개를 조합하는 조건을 구분하세요.'},
  {id:'removableChip', name:'삭제 가능한 칩', group:'입력과 선택', description:'적용된 필터나 태그를 나열합니다. 칩을 누르면 해당 조건만 해제됩니다.'},
  {id:'stepper', name:'수량 조절기', group:'입력과 선택', description:'정해진 범위에서 수량을 한 단위씩 바꾸거나 숫자로 직접 입력합니다.'},
  {id:'stepSlider', name:'단계 슬라이더', group:'입력과 선택', description:'순서가 있는 값 중 하나를 고릅니다. 손잡이를 끌거나 눈금 이름을 눌러 값을 바꿀 수 있습니다.'},
  {id:'ratingInput', name:'별점 입력', group:'입력과 선택', description:'별 다섯 개 중 하나를 골라 평가합니다. 별 한 개는 2점이며 선택한 점수를 숫자로도 보여 줍니다.'},

  {id:'link', name:'링크', group:'탐색', description:'페이지나 문서의 다른 위치로 이동합니다. 링크 글자만 읽어도 목적지를 알 수 있게 쓰세요.'},
  {id:'cardLink', name:'카드 링크', group:'탐색', description:'카드 전체를 하나의 링크로 만듭니다. 현재 위치와 이동할 곳을 구분해 보여 줍니다.'},
  {id:'linkDropdown', name:'펼침 링크', group:'탐색', description:'이름을 누르면 해당 위치로 이동하고, 옆의 화살표를 누르면 관련 링크 목록이 열립니다.'},
  {id:'tabs', name:'탭', group:'탐색', description:'같은 주제 안에서 한 번에 한 패널만 보여 줍니다. 좌우 방향키로 탭을 옮길 수 있습니다.'},
  {id:'pagination', name:'페이지네이션', group:'탐색', description:'긴 목록을 여러 쪽으로 나눕니다. 번호로 바로 이동하거나 이전·다음 버튼으로 한 쪽씩 넘깁니다.'},
  {id:'stepIndicator', name:'진행 단계', group:'탐색', description:'순서가 정해진 절차에서 마친 단계와 현재 단계를 알려 줍니다. 이동 버튼은 따로 둡니다.'},
  {id:'carousel', name:'캐러셀', group:'탐색', description:'관련 콘텐츠를 한 장씩 또는 묶음으로 넘겨 봅니다. 점을 누르면 원하는 묶음으로 바로 이동합니다.'},

  {id:'badge', name:'배지', group:'정보 표시', description:'상태나 분류를 짧은 글로 표시합니다. 색을 구분하지 않아도 뜻을 알 수 있는 표현을 쓰세요.'},
  {id:'card', name:'카드', group:'정보 표시', description:'하나의 대상에 관한 제목, 설명, 관련 동작을 한 영역에 묶습니다.'},
  {id:'dataTable', name:'데이터 표', group:'정보 표시', description:'기준이 되는 열을 고정해 좁은 화면에서도 같은 항목의 수치를 비교합니다.'},
  {id:'disclosure', name:'접이식 패널', group:'정보 표시', description:'처음에는 제목만 보여 주고 필요할 때 본문을 펼칩니다. 한 번 더 누르면 접힙니다.'},
  {id:'rating', name:'평가 척도', group:'정보 표시', description:'이미 집계한 점수나 등급을 숫자와 기호로 표시합니다.'},

  {id:'tooltip', name:'툴팁', group:'안내와 대화상자', description:'버튼 위에 포인터를 올리거나 키보드로 초점을 옮기면 짧은 설명이 나타납니다. Esc로 닫을 수 있습니다.'},
  {id:'popover', name:'팝오버', group:'안내와 대화상자', description:'버튼 가까이에 보충 정보나 관련 동작을 펼칩니다. 바깥을 누르거나 Esc를 누르면 닫힙니다.'},
  {id:'modal', name:'모달', group:'안내와 대화상자', description:'내용을 자세히 읽거나 이미지를 크게 보는 동안 배경 조작을 잠시 막습니다.'},
  {id:'confirmDialog', name:'확인 대화상자', group:'안내와 대화상자', description:'실행 전에 결과를 설명하고 한 번 더 묻습니다. 취소에 먼저 초점을 두어 실수로 확정하지 않도록 합니다.'},
  {id:'notification', name:'토스트', group:'안내와 대화상자', description:'방금 한 동작의 결과를 잠깐 알립니다. 별도로 닫지 않아도 5초 뒤 사라집니다.'},
  {id:'snackbar', name:'스낵바', group:'안내와 대화상자', description:'동작의 결과와 함께 실행 취소 버튼을 제공합니다. 사용자가 선택할 시간을 두고 메시지를 유지합니다.'},
  {id:'spinner', name:'로딩 표시', group:'안내와 대화상자', description:'남은 시간을 알 수 없는 작업에 씁니다. 무엇을 기다리는지 짧은 문장으로 함께 알려 주세요.'},
];

// A study supplies the example, not its public vocabulary.
export const partNames = {
  Navigation:'내비게이션', InPageNavigation:'본문 목차', Breadcrumb:'브레드크럼', LanguageMenu:'언어 메뉴',
  ListItem:'목록 항목', DescriptionList:'설명 목록', OrderedList:'순서 목록',
  StepList:'단계 목록', Timeline:'타임라인',
  DatePicker:'날짜 선택기', TimePicker:'시간 선택기', DurationPicker:'기간 선택기',
  ColorPicker:'색상 선택기', RadioGroup:'라디오 그룹',
  CardCheckbox:'카드형 체크박스', CardRadio:'카드형 라디오', RegionMap:'지역 선택 지도', SizeComparison:'크기 비교',
  ImageGallery:'이미지 갤러리',
  VideoThumbnail:'동영상 썸네일', ZoomableImage:'확대 이미지',
  TitleBanner:'제목 배너', Callout:'강조 문구', Legend:'범례',
  TimeList:'시각 목록', Clock:'시계', CodeBlock:'코드 블록', CircularGauge:'원형 게이지',
  ScorePanel:'점수 패널', LineChart:'선 그래프', ComparisonTable:'비교표',
  StatusBanner:'상태 안내 배너', StatusHistoryBar:'상태 이력 막대', DistributionChart:'분포 차트',
  ScoreMeter:'점수 막대', ProgressBar:'진행 막대', ColorSwatch:'색상 견본',
  RouteMap:'노선도', MapMarker:'지도 마커', ScheduleItem:'일정 항목',
  ContentRating:'관람 등급', Metric:'지표', ReactionCounts:'반응 수', Headword:'표제어',
  SearchHighlight:'검색어 강조', DateNavigator:'날짜 탐색기', CrossTable:'교차표',
  MoonPhase:'달의 위상', RiseSetTimes:'출몰 시각', CalendarDay:'달력 날짜 칸', MiniCalendar:'작은 달력',
  AvailabilityCell:'예약 현황 칸', Resize:'화면 크기 조절기',
  Autocomplete:'자동 완성', ShortcutSlot:'바로가기 칸', BilingualText:'번역 문구',
  GroupedBarChart:'묶은 막대그래프', BarChart:'막대그래프',
  ServiceStatus:'서비스 상태', Price:'가격', Avatar:'아바타',
  CompletionCriteria:'이수 조건', IdentityLabel:'이름표', Timestamp:'시각 표시',
} as const;
type Role=keyof typeof partNames|'Button'|'Link'|'CardLink'|'Card'|'Checkbox'|'ToggleGroup'|'Disclosure'|'Tabs'|'DataTable';
export type CatalogPart = [tag:string,role:Role,description:string,sources?:readonly string[]];

const publicCodes:Record<string,string>={
  toggleSwitch:'Switch', selection:'ToggleGroup', field:'Input', textarea:'TextArea', radio:'RadioButton',
  chips:'ChipGroup', stepSlider:'Slider', notification:'Toast',
};
export const componentCode=(id:string)=>publicCodes[id]??id[0].toUpperCase()+id.slice(1);

export const componentId=(code:Role)=>code==='ToggleGroup'?'selection':code[0].toLowerCase()+code.slice(1);

const groups:Partial<Record<keyof typeof partNames,string>>={
  StatusBanner:'안내와 대화상자',
  Navigation:'탐색',InPageNavigation:'탐색',Breadcrumb:'탐색',LanguageMenu:'탐색',DateNavigator:'탐색',ShortcutSlot:'탐색',
  CardCheckbox:'입력과 선택',CardRadio:'입력과 선택',RegionMap:'입력과 선택',SizeComparison:'데이터 시각화',
  Autocomplete:'입력과 선택',RadioGroup:'입력과 선택',DatePicker:'입력과 선택',TimePicker:'입력과 선택',
  DurationPicker:'입력과 선택',ColorPicker:'입력과 선택',Resize:'동작',
  LineChart:'데이터 시각화',BarChart:'데이터 시각화',GroupedBarChart:'데이터 시각화',DistributionChart:'데이터 시각화',
  CircularGauge:'데이터 시각화',StatusHistoryBar:'데이터 시각화',
  ScoreMeter:'데이터 시각화',ProgressBar:'데이터 시각화',Legend:'데이터 시각화',RouteMap:'데이터 시각화',
  ImageGallery:'이미지와 미디어',VideoThumbnail:'이미지와 미디어',ZoomableImage:'이미지와 미디어',
  Avatar:'이미지와 미디어',TitleBanner:'이미지와 미디어',
};
export function componentRole(id:string){
  const common=components.find(item=>item.id===id);
  if(common)return common;
  const code=componentCode(id) as keyof typeof partNames;
  if(!Object.hasOwn(partNames,code))throw new Error(`등록되지 않은 컴포넌트: ${code}`);
  return {id,name:partNames[code],group:groups[code]??'정보 표시',description:''};
}
