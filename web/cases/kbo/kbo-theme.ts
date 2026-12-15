import {css,unsafeCSS} from 'lit';
import styles from '../../../system/styles.css';
import {createTheme} from '../../../system/theme.ts';
import {profiles} from '../profile-registry.ts';

const {color,radii:[button,field,badge,group]}=profiles.kbo;
export const kboStyles = [unsafeCSS(styles),unsafeCSS(createTheme(color).css),css`
  :host{display:block;container-type:inline-size;text-align:left;min-width:0;word-break:keep-all}
  .ds-root{--ds-brand:${unsafeCSS(color)};--ds-button-radius:${button}px;--ds-field-radius:${field}px;--ds-badge-radius:${badge}px;--ds-group-radius:${group}px;background:var(--ds-surface)}
  h2,h3,p{margin:0} h2,h3{font:var(--ds-title)}
  .note{color:var(--ds-body);font:var(--ds-caption)}
  .row{display:flex;align-items:center;flex-wrap:wrap;gap:var(--ds-space-2)}
`];
