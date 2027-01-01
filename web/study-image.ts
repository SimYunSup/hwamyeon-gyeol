// Bundling moves large captured images to the same-origin asset store.
export const mediaPath=/^\/study-media\/[a-f0-9]{64}\.(?:png|jpeg|webp)$/;
export function isStudyImage(value:unknown):value is string{
  return typeof value==='string'&&(value.startsWith('data:image/')||mediaPath.test(value));
}
