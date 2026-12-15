import {css} from 'lit';

export const shared = css`
  :host{display:block;min-width:0;color:#1a1a1a;color-scheme:light;font:15px/1.5 system-ui,"Malgun Gothic",sans-serif;letter-spacing:-.025em;word-break:keep-all;font-variant-numeric:tabular-nums}
  :host([hidden]),[hidden]{display:none!important}
  *,*::before,*::after{box-sizing:border-box}
  button,input,select,a{font:inherit;letter-spacing:inherit;color:inherit}
  button,select,input,a{border-radius:var(--gyol-radius,6px)}
  button,select,input{background:white;border:1px solid #87928f;min-width:0}
  button,select,a{cursor:pointer}
  button{font-weight:650;padding:0 14px;min-height:42px}
  button:hover:not(:disabled),a:hover,select:hover{background:var(--soft)}
  button:disabled{cursor:not-allowed;color:#717875;background:#f2f3f0}
  :focus-visible{outline:3px solid var(--gyol-focus,#1055bf);outline-offset:1px}
  h2,h3,p{margin:0} h2{font-size:23px;line-height:1.35} h3{font-size:19px}
  .row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
  .spread{justify-content:space-between}
  .note{font-size:13px;color:#56615e}
  button.primary{background:var(--accent);color:white;border-color:var(--accent)}
  button.primary:hover:not(:disabled){background:var(--accent);filter:brightness(.88)}
`
