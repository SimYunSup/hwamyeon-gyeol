import {mkdirSync,copyFileSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {chromium} from 'playwright';
process.chdir(import.meta.dirname);
const source=resolve(process.env.GYOL_IMAGES??'../../화면결-검토');
const cases=[
 {id:'baseball',name:'KBO',title:'순위표에서 팀을 찾는 시간',category:'스포츠 기록',url:'https://www.koreabaseball.com/Record/TeamRank/TeamRankDaily.aspx',desc:'날짜와 시즌을 한 줄에 모아 순위표를 101px 올렸습니다. 승률 열은 경기 수와 구분하고, 팀별 승패를 가로로 따라 읽을 수 있도록 행을 맞췄습니다.',metrics:['팀 이름 12 → 16px','날짜 조작 20 × 22 → 42 × 42px'],source:'02-전환',proof:'03-전환근거'},
 {id:'filter',name:'보드라이프',title:'네 명이 할 게임 찾기',category:'게임 탐색',url:'https://boardlife.co.kr/advanced',desc:'게임의 지원 인원과 추천 인원을 구분했습니다. 체크한 조건은 면으로, 키보드가 머문 곳은 테두리로 표시해 선택 상태와 초점이 겹치지 않게 했습니다.',metrics:['선택 행 20 → 36px','체크박스 경계 대비 1.26 → 4.12'],source:'02-탐색전환',proof:'03-탐색근거'},
 {id:'garden',name:'비밀의 화원',title:'예약할 수 있는 시간만 선명하게',category:'공간 예약',url:'https://www.secretgardenescape.com/reservation.html?k_shopno=3',desc:'마감된 시간이 더 진해 보이던 시간표를 바꿨습니다. 가능한 회차에만 진한 초록을 쓰고, 이미지 한 장이던 진행 순서는 현재 단계를 읽을 수 있는 목록으로 옮겼습니다.',metrics:['예약 가능 글자 대비 3.80 → 7.15','날짜와 조회 높이 48px'],source:'02-전환',proof:'03-근거'},
];
const browser=await chromium.launch();
try{
 const page=await browser.newPage({offline:true});
 const dest='dist';mkdirSync(dest,{recursive:true});
 for(const example of cases){
   const dir=join(dest,example.id);mkdirSync(dir,{recursive:true});
   const from=(stem:string)=>join(source,example.name,stem+'.png');
   const frames=await page.evaluate(async(encoded)=>{
     const image=new Image();image.src='data:image/png;base64,'+encoded;await image.decode();
     const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height/2-48;
     const context=canvas.getContext('2d')!;
     return [48,canvas.height+96].map(offset=>{context.drawImage(image,0,-offset);return canvas.toDataURL('image/webp',.95).split(',')[1]});
   },readFileSync(from(example.source)).toString('base64'));
   for(const [i,key] of ['before','after'].entries())writeFileSync(join(dir,key+'.webp'),Buffer.from(frames[i],'base64'));
   for(const [src,target] of [[example.proof,'proof'],['01-제안','system'],['04-토큰','tokens']])copyFileSync(from(src),join(dir,target+'.png'));
 }
 writeFileSync('cases.json',JSON.stringify(cases.map(({source,proof,...metadata})=>metadata)));
}finally{await browser.close()}
