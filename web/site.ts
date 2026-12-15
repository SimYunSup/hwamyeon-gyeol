import './requests-client.ts';

// Change the component's layout viewport without re-mounting it or losing selections.
const frames = document.querySelectorAll<HTMLElement>('.canvas,.mini');
const tiles = document.querySelector('.tiles');
const previews = document.querySelectorAll<HTMLButtonElement>('[data-preview]');
function fit(frame: HTMLElement) {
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
