import * as coffee from './danawa/danawa-coffee-proof.ts';
import * as game from './boardlife/boardlife-game-proof.ts';
import * as branches from './secret-garden/secret-garden-branches-proof.ts';
import * as poclanos from './poclanos/poclanos-study.ts';
import * as siff from './siff/siff-study.ts';
import * as fonts from './noonnu/noonnu-study.ts';
import * as events from './dev-event/dev-event-study.ts';
import * as outdoors from './jeju-olle/jeju-olle-study.ts';
import * as kongjak from './kongjak/kongjak-study.ts';
import * as indie from './your-mind/your-mind-study.ts';
import * as museum from './mmca/mmca-study.ts';
import * as cinema from './megabox/megabox-study.ts';
import * as travel from './visit-busan/visit-busan-study.ts';

export const studies = {poclanos, siff, fonts, indie, events, outdoors, kongjak, museum, cinema, travel};

// Each list is scoped to a reviewed screen. A component being available in the library
// does not mean it was present in every product. Preserve the service's display units.
export const usage = {
  ...poclanos.usage, ...siff.usage,
  ...fonts.usage, ...events.usage, ...outdoors.usage,
  ...kongjak.usage, ...indie.usage,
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
  comparisonScope?:{label:string;selector:string};
}
export const additional = {
  books:{id:'books',name:'알라딘',category:'도서 목록',title:'베스트셀러에서 책 고르기',
    url:'https://www.aladin.co.kr/shop/common/wbest.aspx?BranchType=1',
    desc:'주간 베스트의 제목과 판매가를 키우고, 책 사이의 간격을 줄였습니다. 같은 화면에서 세 번째 책이 더 많이 보입니다. 미리보기에서는 신간 목록도 살펴볼 수 있습니다.',
    metrics:['제목 17 → 18px · 판매가 14 → 16px','3위 도서 시작 위치 1,211 → 1,139px']},
  coffee:{id:'coffee',name:'다나와',category:'상품 목록',title:'커피믹스 상품 비교',
    url:'https://prod.danawa.com/list/?cate=1623162',
    desc:coffee.desc,metrics:coffee.metrics},
  game:{id:'game',name:'보드라이프',category:'게임 상세',title:'게임의 난이도와 추천 인원 확인하기',
    url:'https://boardlife.co.kr/game/6550',
    desc:game.desc,metrics:game.metrics,comparisonScope:{label:'인원·플레이 시간·연령·난이도',selector:'.specs'}},
  branches:{id:'branches',name:'비밀의 화원',category:'지점 선택',title:'방문할 지점 찾기',
    url:'https://www.secretgardenescape.com/reservation.html',
    desc:branches.desc,metrics:branches.metrics},
} satisfies Partial<Record<ScreenId,Example>>;
