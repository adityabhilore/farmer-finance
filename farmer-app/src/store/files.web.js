export async function keepPhoto(asset) {
  const blob = await (await fetch(asset.uri)).blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
export async function photoForm(uri) {
  const form = new FormData();
  form.append('photo', await (await fetch(uri)).blob(), 'bill.jpg');
  return form;
}
export const dropPhoto = async () => {};
