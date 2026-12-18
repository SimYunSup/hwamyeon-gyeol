// KoPub 2.0 © 문화체육관광부·한국출판인회의. Server embedding requires separate approval.
// https://www.kopus.org/biz-electronic-font2-2/ — use the original Medium TTF, not a conversion.
export const dotumPath='/fonts/KoPubDotum-Medium.ttf';
export function proseCSS(embedded:boolean){
  return `@font-face {
  font-family:'KoPub Dotum';
  src:local('KoPubDotumMedium'),local('KoPubDotum Medium'),local('KoPub돋움체 Medium')${embedded?`,url('${dotumPath}') format('truetype')`:''};
  font-weight:400;
  font-display:swap;
  unicode-range:U+1100-11FF,U+3130-318F,U+AC00-D7A3,U+4E00-9FFF;
}`;
}
