import {profile as poclanos} from './poclanos/poclanos-study.ts';
import {profile as siff} from './siff/siff-study.ts';
import {profile as fonts} from './noonnu/noonnu-study.ts';
import {profile as events} from './dev-event/dev-event-study.ts';
import {profile as outdoors} from './jeju-olle/jeju-olle-study.ts';
import {profile as kongjak} from './kongjak/kongjak-study.ts';
import {profile as indie} from './your-mind/your-mind-study.ts';
import {profile as museum} from './mmca/mmca-study.ts';
import {profile as cinema} from './megabox/megabox-study.ts';
import {profile as travel} from './visit-busan/visit-busan-study.ts';

// Data used by the interactive catalog, independent of the user's selections in the screen preview.
export const profiles = {
  poclanos, siff, fonts, events, outdoors, kongjak, indie, museum, cinema, travel,
  kbo: {
    name:'KBO',noun:'구단',subject:'구단명',color:'#002063',radii:[4,2,0,0],
    items:['LG 트윈스','한화 이글스','SSG 랜더스','삼성 라이온즈','NC 다이노스','KT 위즈','롯데 자이언츠','KIA 타이거즈','두산 베어스','키움 히어로즈'],
    details:['서울 · 1990년 창단','대전 · 1986년 창단','인천 · 2021년 창단','대구 · 1982년 창단','창원 · 2011년 창단','수원 · 2013년 창단','부산 · 1982년 창단','광주 · 2001년 창단','서울 · 1982년 창단','서울 · 2008년 창단'],
    filters:['연고지','창단 연도','우승 기록','상대 전적'],choices:['정규시즌','시범경기','포스트시즌'],
    info:'구단을 선택하면 사무실 주소와 홈페이지, 구단 관계자 정보를 볼 수 있습니다.',
  },
  aladin: {
    name:'알라딘',noun:'도서',subject:'책 제목',color:'#bd1f70',radii:[5,5,3,12],
    items:['듄 1부 : 듄','버지니아 울프 산문선'],
    details:['프랭크 허버트 · 황금가지','버지니아 울프 · 열린책들'],filters:['전자책','종이책','소득공제','대여 가능'],choices:['90일 대여','구매','선물하기'],
    info:'전자책을 대여할 때는 이용 기간을, 구매할 때는 판매가와 적립 금액을 확인하세요.',
  },
  danawa: {
    name:'다나와',noun:'상품',subject:'상품명',color:'#0c57c8',radii:[6,6,3,8],
    items:['210개입','화이트골드 400개입','250개입','280개입','210개입 (2개)','180개입'],
    details:['모카골드 마일드','화이트골드','모카골드 마일드','모카골드 마일드','모카골드 마일드','모카골드 마일드'],
    filters:['배송비 포함','카드 할인','무료배송','멤버십'],choices:['1개월','3개월','6개월'],
    info:'포장 단위와 묶음 수량을 확인한 뒤 배송비를 포함한 판매가를 비교하세요.',
  },
  boardlife: {
    name:'보드라이프',noun:'게임',subject:'게임명',color:'#045023',radii:[999,10,0,20],
    items:['도미니언','캐스캐디아','카탄','스플렌더','아줄','티켓 투 라이드'],details:['2008','2021','1995','2014','2017','2004'],
    filters:['전략','추상 전략','가족','테마'],choices:['2인','3인','4인'],
    info:'지원 인원은 게임이 허용하는 범위이고 추천 인원은 함께 하기 좋은 인원입니다.',
  },
  garden: {
    name:'비밀의 화원',noun:'테마',subject:'테마명',color:'#3e603a',radii:[6,6,0,6],
    items:['아뜰리에','안녕','H.E.L.L.P'],details:['서면점','건대점','시네마틱 혜화'],
    filters:['예약 가능','공포','작업실','테마 선택'],choices:['서면점','건대점','시네마틱 혜화'],
    info:'지점과 날짜를 먼저 고른 뒤 예약 가능한 시간을 선택하세요. 마감된 회차는 선택할 수 없습니다.',
  },
};
export type ProfileId = keyof typeof profiles;
