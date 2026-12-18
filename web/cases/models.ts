import {modelExamples,pairedStudies,type StudyId,type PairedId} from './model-studies.ts';
import {studies as registry,type Example} from './screens-registry.ts';
import {revisionFor} from './revisions.ts';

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
export const isFourWay=(id:string):id is StudyId=>studies.has(id);
export const isPaired=(id:string):id is PairedId=>pairedStudies.some(key=>key===id);
const paired:readonly Model[]=['astra','sol'];
const originals:readonly Model[]=['astra'];
const additions:readonly Model[]=['sol'];
const contributors=new Set<string>();
const mixedCatalog=new Set<string>();
for(const study of Object.values(registry)){
  const mixed=!!revisionFor(study.screens[0].id);
  for(const item of study.screens as Example[]){
    if(item.model!=='sol')continue;
    contributors.add(item.id);
    if(mixed&&!revisionFor(item.id))mixedCatalog.add(item.id);
  }
}
export function screenModels(id:string):readonly Model[]{
  if(isFourWay(id))return modelKeys;
  if(isPaired(id)||revisionFor(id))return paired;
  return contributors.has(id)?additions:originals;
}
export const hasAlternatives=(id:string)=>screenModels(id).length>1;
export function modelFor(id:string,value:string|null):Model{
  const available=screenModels(id);
  return available.find(key=>key===value)??available[0];
}
// A GPT-6 Sol run keeps its recorded version even when another task in
// the same service has a later GPT-6.2 Sol proposal.
export const screenVersion=(id:string,key:Model)=>key==='sol'&&contributors.has(id)?'6':models[key].version;
export const screenLabel=(id:string,key:Model)=>key==='sol'&&contributors.has(id)?'GPT-6 Sol':modelLabel(key);
export const modelQuery=(key:Model)=>key==='astra'?'':`&amp;model=${key}`;
export const afterFile=(key:Model)=>key==='astra'?'after.webp':`after-${key}.webp`;
export const screenFile=(id:string,key:Model)=>hasAlternatives(id)?afterFile(key):'after.webp';
export const comparisonFiles=(id:string)=>['before.webp',...screenModels(id).map(key=>screenFile(id,key))];
// Single-contributor tasks in a mixed catalog still belong to the Sol tab.
export const screenQuery=(id:string,key:Model)=>hasAlternatives(id)||mixedCatalog.has(id)?modelQuery(modelFor(id,key)):'';
