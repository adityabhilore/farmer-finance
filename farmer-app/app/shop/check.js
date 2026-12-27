import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { explainDifference, formatRupees, toPaise } from '@hishob/shared';
import { useLedger } from '../../src/store/store';
import { useI18n } from '../../src/i18n';
import { C } from '../../src/theme';
import { Entries } from '../../src/ui/Entries';
import { Icon } from '../../src/ui/icons';
import { BillSlip, Field, Heading, Money, Page, T } from '../../src/ui/kit';

/** Puts the farmer's balance next to the shop's and points at the entry that explains the gap. */
export default function CheckBalance() {
  const { t, date } = useI18n();
  const { id } = useLocalSearchParams();
  const { shopList, purchases, payments, bills } = useLedger();
  const [typed, setTyped] = useState('');
  const shop = shopList.find((s) => s.id === id);
  if (!shop) return <Page title={t('checkBalance')}><T>{t('gone')}</T></Page>;
  const said = toPaise(typed);
  const result = said === null ? null : explainDifference(id, said, purchases, payments);
  const gap = result && Math.abs(result.differencePaise);
  const exact = result?.suspects.filter((s) => s.bill) ?? [];
  return (
    <Page title={t('checkBalance')}>
      <Field label={t('shopSays', { shop: shop.name })} value={typed} onChangeText={setTyped} keyboardType="decimal-pad" prefix="₹" autoFocus />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {[['myRecord', shop.remainingPaise], ['shopRecord', said]].map(([label, paise]) => (
          <View key={label} style={{ flex: 1, backgroundColor: C.white, borderRadius: 4, padding: 14 }}>
            <T size={15} color={C.soft}>{t(label)}</T>
            {paise === null ? <T size={26} weight="bold" color={C.soft}>?</T> : <Money paise={paise} size={26} />}
          </View>
        ))}
      </View>
      {result ? (
        gap === 0 ? (
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><Icon name="check" size={34} color={C.paid} weight={3} /><T display size={28} color={C.paid}>{t('matches')}</T></View>
        ) : (
          <View style={{ gap: 16 }}>
            <T display size={24} color={C.due}>{t(result.differencePaise > 0 ? 'shopMore' : 'shopLess', { amount: formatRupees(gap) })}</T>
            <Heading>{t('lookHere')}</Heading>
            {result.suspects.map((s, i) => (
              <View key={i} style={{ gap: 6 }}>
                <T>{t(s.reason, { amount: formatRupees(gap), date: s.bill ? date(s.payment?.paidOn ?? s.bill.purchaseDate) : '' })}</T>
                {s.bill ? <BillSlip bill={s.bill} shopName={shop.name} /> : null}
              </View>
            ))}
            {!exact.length ? <T color={C.soft}>{t('noExactMatch')}</T> : null}
          </View>
        )
      ) : null}
      <View style={{ gap: 6 }}>
        <Heading>{t('everyEntry')}</Heading>
        <Entries bills={bills.filter((b) => b.shopId === id)} />
      </View>
    </Page>
  );
}
