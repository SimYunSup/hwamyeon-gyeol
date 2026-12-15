// The server supplies the iframe for native lazy loading. Each component owns its observers.
class ScreenFrame extends HTMLElement {
  private frame!: HTMLIFrameElement;
  private resize?: ResizeObserver;
  private content?: ResizeObserver;

  connectedCallback() {
    this.frame = this.querySelector('iframe')!;
    if (this.frame.inert) {
      this.resize = new ResizeObserver(([{contentRect}]) => {
        if (!contentRect.width) return;
        const scale = contentRect.width / 1080;
        this.frame.width = '1080';
        this.frame.height = String(Math.ceil(contentRect.height / scale));
        this.frame.style.transform = `scale(${scale})`;
      });
      this.resize.observe(this.parentElement!);
      return;
    }
    // scrollHeight includes the frame viewport and cannot shrink after a list collapses.
    this.content = new ResizeObserver(([entry]) => {
      const height = Math.ceil(entry.borderBoxSize[0].blockSize);
      if (height) this.frame.style.height = `${height}px`;
    });
    this.resize = new ResizeObserver(this.visibleBounds);
    this.resize.observe(this.frame);
    this.frame.addEventListener('load', this.attach);
    window.addEventListener('scroll', this.visibleBounds, {passive:true});
    window.addEventListener('resize', this.visibleBounds);
    this.attach();
  }
  disconnectedCallback() {
    this.resize?.disconnect();
    this.content?.disconnect();
    this.frame.removeEventListener('load', this.attach);
    window.removeEventListener('scroll', this.visibleBounds);
    window.removeEventListener('resize', this.visibleBounds);
  }
  private attach = () => {
    this.content!.disconnect();
    const body = this.frame.contentDocument?.body;
    if (body?.firstElementChild) this.content!.observe(body, {box:'border-box'});
    this.visibleBounds();
  };
  // A dialog centers in its iframe, even when most of that iframe is off screen.
  private visibleBounds = () => {
    const root = this.frame.contentDocument?.documentElement;
    if (!root) return;
    const rect = this.frame.getBoundingClientRect();
    const top = Math.max(0, -rect.top);
    const bottom = Math.max(0, rect.bottom - innerHeight);
    const height = rect.height - top - bottom;
    if (height <= 0) return;
    root.style.setProperty('--frame-top', `${top}px`);
    root.style.setProperty('--frame-bottom', `${bottom}px`);
    root.style.setProperty('--frame-height', `${height}px`);
  };
}
customElements.define('gyol-screen-frame', ScreenFrame);
