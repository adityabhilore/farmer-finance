import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useI18n } from '../i18n';
import { C } from '../theme';
import { Money, T } from './kit';

/** Bills and payments of one shop in date order, like the pages of the shop's own book. */
export function Entries({ bills, only }) {
  const { t, date } = useI18n();
  const rows = bills.flatMap((b) => [
    ...(only === 'payments' ? [] : [{ id: b.id, bill: b, on: b.purchaseDate, paise: b.totalPaise, text: t('bought'), detail: b.items.map((i) => i.productName).join(', ') }]),
    ...b.payments.map((p) => ({ id: p.id, bill: b, on: p.paidOn, paise: p.amountPaise, isPayment: true, text: t('paid'), detail: t(p.method === 'OTHER' ? 'method_OTHER' : p.method) })),
  ]);
  rows.sort((a, b) => b.on.localeCompare(a.on));
  return (
    <View>
      {rows.map((r) => (
        <Pressable key={r.id} accessibilityRole="button" onPress={() => router.push(`/bill/${r.bill.id}`)} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line }}>
          <View style={{ flex: 1 }}>
            <T weight="semi" color={r.isPayment ? C.paid : C.ink}>{r.text}</T>
            <T size={14} color={C.soft} numberOfLines={1}>{`${date(r.on)}, ${r.detail}`}</T>
          </View>
          <Money paise={r.paise} color={r.isPayment ? C.paid : C.ink} />
        </Pressable>
      ))}
    </View>
  );
}
