export const wordmark = `<svg width="30" height="26" viewBox="0 0 32 28" aria-hidden="true"><path fill="currentColor" d="M0 0h9v28H0zM12 0h8v17h-8zM23 0h9v28h-9z"/><path fill="var(--gyol-page-accent)" d="M12 20h8v8h-8z"/></svg>화면결`;

// A saved report must work off disk without fetching assets or embedding two full fonts.
export function brandReview(template: string, hosted = false) {
  const fonts = hosted ? `
    @font-face {font-family:Paperlogy;src:url('/fonts/Paperlogy-7Bold.woff2') format('woff2');font-weight:700;font-display:swap}
    @font-face {font-family:SUITE;src:url('/fonts/SUITE-Variable.woff2') format('woff2');font-weight:300 900;font-display:swap}` : '';
  return template.replace('<!-- wordmark -->', wordmark).replace('<!-- brand-style -->', `<style>${fonts}
    :root {
      --gyol-page-accent:#2265ad;
      --font-ui:SUITE,'Apple SD Gothic Neo','Malgun Gothic',system-ui,sans-serif;
      --font-heading:Paperlogy,'Paperlogy 7 Bold',var(--font-ui);
      --font-prose:'KoPub Dotum','KoPub돋움체 Medium',var(--font-ui);
    }
    .wordmark {display:inline-flex;align-items:center;gap:9px;white-space:nowrap;color:#1f1f1f;font:700 25px/1 var(--font-heading);letter-spacing:-.055em}
    .wordmark svg {width:1.12em;height:1em}
    @media(max-width:640px){.wordmark {font-size:21px;gap:6px}}
  </style>`);
}
