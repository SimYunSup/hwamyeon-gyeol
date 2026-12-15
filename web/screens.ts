import * as kongjak from './kongjak-study.ts';
import * as pytorchkr from './pytorchkr-study.ts';
import * as indie from './indie-study.ts';
import * as museum from './museum-study.ts';
import * as cinema from './cinema-study.ts';
import * as travel from './travel-study.ts';

export const studies = {kongjak, pytorchkr, indie, museum, cinema, travel};

// Each list is scoped to a reviewed screen. A component being available in the library
// does not mean it was present in every product. Preserve the service's display units.
export const usage = {
  ...kongjak.usage, ...pytorchkr.usage, ...indie.usage,
  ...museum.usage, ...cinema.usage, ...travel.usage,
  clubs: ['button','card','modal','link','dataTable'],
  baseball: ['button','selection','select','link','dataTable'],
  aladin: ['button','radio','select','tabs','badge','link','rating','modal','dataTable'],
  books: ['field','inputGroup','button','selection','checkbox','badge','link','modal','rating','cardLink'],
  danawa: ['link','button','linkDropdown','toggleSwitch','cardLink','disclosure','dataTable','badge','carousel','tabs','rating'],
  coffee: ['field','checkbox','chips','selection','select','button','link','rating','pagination','toggleSwitch','disclosure','dataTable','modal','badge'],
  filter: ['button','field','inputGroup','radio','checkbox','toggleSwitch','disclosure','link','removableChip'],
  game: ['button','link','badge','rating','ratingInput','card','tabs','toggleSwitch','modal'],
  garden: ['button','link','field','rating'],
  branches: ['link','cardLink','button'],
} as const;

export type ScreenId = keyof typeof usage;
export interface Example {
  id:string;name:string;category:string;title:string;url:string;desc:string;metrics:string[];
  previewOnly?:boolean;
}
export const additional = {
  books:{id:'books',name:'알라딘',category:'도서 목록',title:'베스트셀러에서 책 고르기',
    url:'https://www.aladin.co.kr/shop/common/wbest.aspx?BranchType=1',
    desc:'주간 베스트의 제목과 판매가를 키우고, 책 사이의 간격을 줄였습니다. 같은 화면에서 세 번째 책이 더 많이 보입니다. 미리보기에서는 신간 목록도 살펴볼 수 있습니다.',
    metrics:['제목 17 → 18px · 판매가 14 → 16px','3위 도서 시작 위치 1,211 → 1,139px']},
  coffee:{id:'coffee',name:'다나와',category:'상품 목록',title:'커피믹스 상품 비교',
    url:'https://prod.danawa.com/list/?cate=1623162',
    desc:'커피믹스 목록에서 조건을 바꾸고 상품별 포장 단위와 가격을 비교해 보세요.',metrics:[],previewOnly:true},
  game:{id:'game',name:'보드라이프',category:'게임 상세',title:'게임의 난이도와 추천 인원 확인하기',
    url:'https://boardlife.co.kr/game/6550',
    desc:'게임의 평점과 규칙 난이도를 구분하고, 지원 인원과 실제 추천 인원을 함께 확인해 보세요.',metrics:[],previewOnly:true},
  branches:{id:'branches',name:'비밀의 화원',category:'지점 선택',title:'방문할 지점 찾기',
    url:'https://www.secretgardenescape.com/reservation.html',
    desc:'지점별 안내를 살펴보세요. 테마와 회차는 예약 화면에서 확인할 수 있습니다.',metrics:[],previewOnly:true},
} satisfies Partial<Record<ScreenId,Example>>;
