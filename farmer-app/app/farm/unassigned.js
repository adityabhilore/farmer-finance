import { View } from 'react-native';
import { router } from 'expo-router';
import { billsWithoutFarm } from '@hishob/shared';
import { useLedger } from '../../src/store/store';
import { useI18n } from '../../src/i18n';
import { C } from '../../src/theme';
import { BillSlip, Page, T } from '../../src/ui/kit';

/** Bills that still have a product without a farm. Tapping one goes straight to choosing. */
export default function Unassigned() {
  const { t } = useI18n();
  const { bills, shopName } = useLedger();
  const list = billsWithoutFarm(bills);
  return (
    <Page title={t('noFarm')}>
      <T color={C.soft}>{t(list.length ? 'chooseFarmsHelp' : 'allHaveFarm')}</T>
      <View style={{ gap: 10 }}>
        {list.map((bill) => <BillSlip key={bill.id} bill={bill} shopName={shopName(bill.shopId)} onPress={() => router.push(`/bill/farms?id=${bill.id}`)} />)}
      </View>
    </Page>
  );
}
