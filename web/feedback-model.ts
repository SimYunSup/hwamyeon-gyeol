export const feedbackViews={compare:'전후 비교',live:'미리보기',proof:'변경 근거',catalog:'컴포넌트'};
export const feedbackKinds=['사용성','원본과 다른 점','화면 깨짐','기타'];
export interface Feedback {seq:number; screen:string; view:keyof typeof feedbackViews; label:string; kind:string; note:string; created:number}
