import {modelExamples,type StudyId} from './model-studies.ts';

export const models={
  astra:{family:'GPT',name:'Astra',version:'6.3'},
  sol:{family:'GPT',name:'Sol',version:'6.2'},
  opus:{family:'Claude',name:'Opus',version:'5.5'},
  fable:{family:'Claude',name:'Fable',version:'5.2'},
} as const;
export type Model=keyof typeof models;
export const modelKeys=Object.keys(models) as Model[];
export function modelLabel(model:Model){
  const {family,name,version}=models[model];
  return family==='GPT'?`${family}-${version} ${name}`:`${family} ${name} ${version}`;
}
const studies=new Set<string>(modelExamples.map(item=>item.id));
export const hasAlternatives=(id:string):id is StudyId=>studies.has(id);
export const modelFor=(id:string,value:string|null):Model=>value&&hasAlternatives(id)&&Object.hasOwn(models,value)?value as Model:'astra';
export const modelQuery=(key:Model)=>key==='astra'?'':`&amp;model=${key}`;
export const afterFile=(key:Model)=>key==='astra'?'after.webp':`after-${key}.webp`;
const standard=['before.webp','after.webp'];
const variants=['before.webp',...modelKeys.map(afterFile)];
export const comparisonFiles=(id:string)=>hasAlternatives(id)?variants:standard;
