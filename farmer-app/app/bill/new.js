import { router, useLocalSearchParams } from 'expo-router';
import { addBill, addPhoto } from '../../src/store/store';
import { BillSteps } from '../../src/ui/BillSteps';

export default function NewBill() {
  const { shop, farm } = useLocalSearchParams();
  async function save(input, photo) {
    const result = await addBill(input);
    if (result.errors) return result;
    if (photo) await addPhoto(result.id, photo).catch(() => {}); // the bill is safe even if the photo is not
    router.replace(`/bill/${result.id}`);
  }
  return <BillSteps shopId={shop} farmId={farm} onSave={save} />;
}
