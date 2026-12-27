// Bill photos and PDFs wait here until there is internet to upload them.
import { File, Paths } from 'expo-file-system';

const EXT = { 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };
/** Copies a picked file out of the cache, which the phone may empty at any time. */
export async function keepPhoto(asset, id) {
  const target = new File(Paths.document, `bill-${id}-${Date.now()}.${EXT[asset.mimeType] ?? 'jpg'}`);
  await new File(asset.uri).copy(target);
  return target.uri;
}
export async function photoForm(uri) {
  const form = new FormData();
  form.append('photo', new File(uri));
  return form;
}
export async function dropPhoto(uri) {
  const file = new File(uri);
  if (file.exists) await file.delete();
}
