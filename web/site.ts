import './requests-client.ts';
import './frames.ts';

document.querySelector('#reset-demo')?.addEventListener('click', () => {
  document.querySelector<HTMLIFrameElement>('#demo iframe')!.contentWindow?.location.reload();
});

// Scale a desktop layout, not the controls inside it. The detail frame stays interactive.
const desktopWidth = 1080;
const observer = new ResizeObserver(entries => {
  for (const {target,contentRect} of entries) {
    if (!contentRect.width) continue;
    const scale = contentRect.width / desktopWidth;
    const iframe = target.querySelector('iframe')!;
    iframe.width = String(desktopWidth);
    iframe.height = String(Math.ceil(contentRect.height / scale));
    iframe.style.transform = `scale(${scale})`;
  }
});
for (const frame of document.querySelectorAll('.canvas,.mini')) observer.observe(frame);
