import {LitElement, css, html, unsafeCSS} from 'lit';
import {styleMap} from 'lit/directives/style-map.js';
import {button, chips, ratingInput, stepper} from '../system/index.ts';
import {createTheme} from '../system/theme.ts';
import styles from '../system/styles.css';

// Keep the catalog controls alive when the user changes the theme.
class GyolKit extends LitElement {
  static properties = {brand:{type:String}, quantity:{state:true}, selected:{state:true}};
  declare brand:string;
  declare quantity:number;
  declare selected:boolean;
  static styles = [unsafeCSS(styles),css`
    :host { display:block; margin:16px 0; }
    .ds-root { padding:clamp(12px,3vw,24px); border-radius:12px; }
    section, .swatch { display:flex; flex-wrap:wrap; align-items:center; gap:10px; }
    section { margin-top:18px; }
    .swatch { font-size:14px; }
    input[type=color] { cursor:pointer; border:0; padding:0; width:36px; height:32px; }
    .ds-choices { min-width:0; }
    code { font:13px/1.5 monospace; overflow-wrap:anywhere; }
  `];
  private choices = chips('variant','버튼 종류',[
    {value:'primary',label:'기본',checked:true},{value:'outline',label:'외곽선'},{value:'soft',label:'옅은 배경'},
  ]);
  private count = stepper({label:'수량', max:10, onChange:n => {
    this.quantity = n;
    this.action.textContent = `${n}개 선택`;
    this.selected = false;
  }});
  private action = button('1개 선택',{onClick:() => {this.selected = true;}});
  private rating = ratingInput('별점');

  constructor() {
    super();
    this.brand = '#292833';
    this.quantity = 1;
    this.selected = false;
    this.choices.onchange = () => {this.action.dataset.variant = this.choices.querySelector<HTMLInputElement>(':checked')!.value;};
  }
  render() {
    const color = /^#[\da-f]{6}$/i.test(this.brand) ? this.brand : '#292833';
    return html`<div class="ds-root" style=${styleMap(createTheme(color).tokens)}>
      <label class="swatch">기준색 <input type="color" .value=${color} @input=${(e:Event) => {this.brand = (e.target as HTMLInputElement).value;}}>
        <code>&lt;gyol-kit brand="${color}"&gt;&lt;/gyol-kit&gt;</code></label>
      ${this.choices}
      <section>${this.count}${this.action}<output>${this.selected ? `${this.quantity}개 선택됨` : ''}</output></section>
      <section>별점 ${this.rating}</section>
    </div>`;
  }
}
customElements.define('gyol-kit',GyolKit);
