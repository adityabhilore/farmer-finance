import { useLocalSearchParams } from 'expo-router';
import { correctBill, useStore } from '../../src/store/store';
import { useI18n } from '../../src/i18n';
import { BillForm } from '../../src/ui/BillForm';
import { goBack, Page, T } from '../../src/ui/kit';

export default function CorrectBill() {
  const { t } = useI18n();
  const { id } = useLocalSearchParams();
  const bill = useStore((s) => s.purchases.find((p) => p.id === id && !p.voidedAt));
  if (!bill) return <Page title={t('correctBill')}><T>{t('gone')}</T></Page>;
  async function save(input) {
    const result = await correctBill(id, input);
    if (result.errors) return result;
    goBack(`/bill/${id}`);
  }
  return <BillForm title={t('correctBill')} bill={bill} onSave={save} />;
}
