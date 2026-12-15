// The parent owns vertical scrolling. Measure the document body, not scrollHeight:
// the latter includes the frame viewport and cannot shrink after a list is collapsed.
for (const frame of document.querySelectorAll<HTMLIFrameElement>('iframe.screen-frame:not([inert])')) {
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
