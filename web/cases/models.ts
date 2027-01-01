import {modelExamples,pairedStudies,type StudyId,type PairedId} from './model-studies.ts';
import {studies as registry,type Example} from './screens-registry.ts';
import {revisionFor} from './revisions.ts';
import runs from '../design-runs.json' with {type:'json'};
import plugin from '../../plugin.json' with {type:'json'};

export const models={
  astra:{family:'GPT',name:'Astra',version:'6.3'},
  sol:{family:'GPT',name:'Sol',version:'6.2'},
  opus:{family:'Claude',name:'Opus',version:'5.6'},
  fable:{family:'Claude',name:'Fable',version:'5.2'},
  neon:{family:'Gemini',name:'Neon',version:'gemini-4-neon-high'},
  helium:{family:'Gemini',name:'Helium',version:'gemini-helium-high'},
} as const;

// Existing four-model implementations have their own exhaustive inventories.
export const modelKeys=['astra','sol','opus','fable'] as const;
export type Model=typeof modelKeys[number];
export type ScreenModel=keyof typeof models;
export const studyModels=['fable','opus','astra','sol','neon','helium'] as const;
export function modelLabel(model:ScreenModel){
  const {family,name,version}=models[model];
  if(family==='Gemini')return `${family} ${name}`;
  return family==='GPT'?`${family}-${version} ${name}`:`${family} ${name} ${version}`;
}
const studies=new Set<string>(modelExamples.map(item=>item.id));
export const isModelStudy=(id:string):id is StudyId=>studies.has(id);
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
export function screenModels(id:string):readonly ScreenModel[]{
  if(latest.has(id))return studyModels;
  if(isModelStudy(id))return modelKeys;
  if(isPaired(id)||revisionFor(id))return paired;
  return contributors.has(id)?additions:originals;
}
export const hasAlternatives=(id:string)=>screenModels(id).length>1;
export function modelFor(id:string,value:string|null):ScreenModel{
  const available=screenModels(id);
  // Display order must not retarget bookmarks without a model parameter.
  return available.find(key=>key===value)??(available.includes('astra')?'astra':available[0]);
}

// Distinguish a new design run from checks of an unchanged, historical design.
const refreshed=new Map<string,{completed:string;pluginVersion?:string}>();
const latest=new Map<string,string>();
for(const run of runs)for(const id of run.screens){
  refreshed.set(`${id}/${run.key}`,run);
  if((latest.get(id)??'')<run.completed)latest.set(id,run.completed);
}
export const modelRunAt=(id:string,key:ScreenModel)=>refreshed.get(`${id}/${key}`)?.completed;

// A newly measured report or a newer model label never dates an earlier design.
export function designLabel(id:string,key:ScreenModel,compact=false){
  const version=refreshed.get(`${id}/${key}`)?.pluginVersion;
  if(!version)return compact?'이전 시안':'이전 시안 · 설계 버전 미기록';
  const previous=version!==plugin.version?'이전 시안 · ':'';
  return `${previous}화면결 v${version}${compact?'':'로 설계'}`;
}
export const latestRunAt=(id:string)=>latest.get(id);
export function screenVersion(id:string,key:ScreenModel){
  if(key==='sol'&&contributors.has(id))return '6';
  if(key==='opus'&&!modelRunAt(id,key))return '5.5';
  return models[key].version;
}
export function screenLabel(id:string,key:ScreenModel){
  const version=screenVersion(id,key);
  if(version===models[key].version)return modelLabel(key);
  return key==='sol'?`GPT-${version} Sol`:`Claude Opus ${version}`;
}
export const modelQuery=(key:ScreenModel)=>key==='astra'?'':`&amp;model=${key}`;
export const afterFile=(key:ScreenModel)=>key==='astra'?'after.webp':`after-${key}.webp`;
export const screenFile=(id:string,key:ScreenModel)=>hasAlternatives(id)?afterFile(key):'after.webp';
export const comparisonFiles=(id:string)=>['before.webp',...screenModels(id).map(key=>screenFile(id,key))];
export const screenQuery=(id:string,key:ScreenModel)=>hasAlternatives(id)||mixedCatalog.has(id)?modelQuery(modelFor(id,key)):'';
