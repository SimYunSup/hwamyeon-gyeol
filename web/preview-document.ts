// The screen owns its gutters. Captures and embeds must use the same viewport.
export function previewDocument(content:string,head='') {
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <style>html,body{margin:0;padding:0;background:white}body{display:flow-root}body>:only-child{display:block}</style>
    ${head}</head><body>${content}</body></html>`;
}
