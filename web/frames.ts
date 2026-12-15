// The parent owns vertical scrolling. Measure the document body, not scrollHeight:
// the latter includes the frame viewport and cannot shrink after a list is collapsed.
const frames = document.querySelectorAll<HTMLIFrameElement>('iframe.screen-frame:not([inert])');
// A dialog centers in its iframe, even when most of that iframe is off screen.
function visibleBounds(frame:HTMLIFrameElement){
  const root=frame.contentDocument?.documentElement;
  if(!root)return;
  const rect=frame.getBoundingClientRect();
  const top=Math.max(0,-rect.top);
  const bottom=Math.max(0,rect.bottom-innerHeight);
  const height=rect.height-top-bottom;
  if(height<=0)return;
  root.style.setProperty('--frame-top',`${top}px`);
  root.style.setProperty('--frame-bottom',`${bottom}px`);
  root.style.setProperty('--frame-height',`${height}px`);
}
if(frames.length){
  const update=()=>frames.forEach(visibleBounds);
  window.addEventListener('scroll',update,{passive:true});
  window.addEventListener('resize',update);
}
for (const frame of frames) {
  new ResizeObserver(()=>visibleBounds(frame)).observe(frame);
  const observer = new ResizeObserver(([entry]) => {
    const height = Math.ceil(entry.borderBoxSize[0].blockSize);
    if (height) frame.style.height = `${height}px`;
  });
  function attach() {
    observer.disconnect();
    const body = frame.contentDocument?.body;
    if (body && body.firstElementChild) observer.observe(body, {box:'border-box'});
  }
  frame.addEventListener('load',attach);
  attach();
}
