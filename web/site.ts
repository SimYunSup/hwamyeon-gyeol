import './requests-client.ts';

const frames = document.querySelectorAll<HTMLElement>('.canvas,.mini');
const tiles = document.querySelector('.tiles');
const previews = document.querySelectorAll<HTMLButtonElement>('[data-preview]');
function fit(frame: HTMLElement) {
  if (!frame.clientWidth) return;
  const width = tiles?.classList.contains('narrow') ? 390 : 850;
  const component = frame.firstElementChild as HTMLElement;
  component.style.setProperty('--zoom',String(Math.min(1, frame.clientWidth / width)));
}
const observer = new ResizeObserver(entries => {
  for (const entry of entries) fit(entry.target as HTMLElement);
});
for (const frame of frames) observer.observe(frame);
function selectPreview(view: string) {
  for (const button of previews) button.setAttribute('aria-pressed', String(button.dataset.preview === view));
  tiles?.classList.toggle('narrow', view === 'narrow');
  for (const frame of frames) fit(frame);
}
if (tiles && matchMedia('(max-width: 640px)').matches) selectPreview('narrow');
for (const button of previews) button.onclick = () => selectPreview(button.dataset.preview!);
for (const tile of document.querySelectorAll('.tile')) {
  const buttons = tile.querySelectorAll<HTMLButtonElement>('[data-screen]');
  for(const button of buttons) button.onclick=()=>{
    for(const option of buttons) option.setAttribute('aria-pressed',String(option===button));
    for(const panel of tile.querySelectorAll<HTMLElement>('[data-id]')) panel.hidden=panel.dataset.id!==button.dataset.screen;
  };
}
