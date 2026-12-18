import type {Page} from 'playwright';

export const adSlots=[
      'ins.adsbygoogle','[data-ad-slot]','[data-ad-client]','[data-ad-unit]','[data-ad-unit-id]',
      '[id^="div-gpt-ad-"]','[id^="google_ads_iframe_"]','[id^="aswift_"]',
      '[id^="pc-main-ad-div-"]','[id^="right-ad-"]','#ad_timeboard','#ad_premium_area',
      '#whale-banner','#whale-banner-bottom','a[href^="https://siape.veta.naver.com/fxclick"]',
      'iframe[title="right-shopping"][src^="https://recoshopping.naver.com/"]',
      '.ad-slot','.ad_slot','.ad-unit','.ad-container','.ad-banner','.advertisement','.kakao_ad_area',
      'iframe[src^="https://googleads.g.doubleclick.net/"]','iframe[src^="https://tpc.googlesyndication.com/"]',
      ...['광고','advertisement','ad'].flatMap(name=>[
        `iframe[title="${name}" i]`,`iframe[aria-label="${name}" i]`,`aside[aria-label="${name}" i]`,
        `[role="complementary"][aria-label="${name}" i]`,
      ]),
].join(',');

// Opt in only in a disposable capture browser. No network interception, consent
// clicks or broad matches for words like "banner" in service content.
export async function withAdsHidden<T>(page:Page,observe:(excluded:number)=>Promise<T>):Promise<T>{
  const changes=await page.evaluateHandle((slots)=>{
    // Collapse a dedicated slot wrapper as well, but never an arbitrary parent.
    const roots:(Document|ShadowRoot)[]=[document];
    for(const root of roots)for(const el of root.querySelectorAll('*'))if(el.shadowRoot)roots.push(el.shadowRoot);
    const rule=`:is(${slots}), :is(.ad-wrapper,.ad-wrap,.ad_wrapper,[class*="__banner_area___"]):has(> :is(${slots}):only-child) {display:none!important}`;
    const sheet=new CSSStyleSheet();sheet.replaceSync(rule);
    let count=0;
    for(const root of roots){
      for(const el of root.querySelectorAll(slots)){
        if(el.parentElement?.closest(slots)||!el.getClientRects().length)continue;
        count++;
      }
    }
    for(const root of roots)root.adoptedStyleSheets.push(sheet);
    return {count,restore(){for(const root of roots){
      const index=root.adoptedStyleSheets.indexOf(sheet);
      if(index>=0)root.adoptedStyleSheets.splice(index,1);
    }}};
  },adSlots);
  try{
    return await observe(await changes.evaluate(state=>state.count));
  }finally{
    if(!page.isClosed())await changes.evaluate(state=>state.restore());
    await changes.dispose();
  }
}
