import { useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useLedger, useStore } from '../../src/store/store';
import { useI18n } from '../../src/i18n';
import { C } from '../../src/theme';
import { TabHeader } from '../../src/ui/TabPage';
import { BillSlip, Button, Choices, Field, Money, T, useTheme } from '../../src/ui/kit';

export default function Bills() {
  const { t } = useI18n();
  const theme = useTheme();
  const { bills, shops, shopName } = useLedger();
  const here = useStore((s) => s.lastSync);
  const tab = useLocalSearchParams().tab === 'paid' ? 'paid' : 'pending';
  const [shopId, setShopId] = useState(null);
  const [search, setSearch] = useState('');

  const groups = useMemo(() => {
    const words = search.trim().toLowerCase();
    const shown = bills.filter(
      (b) =>
        (!shopId || b.shopId === shopId) &&
        (!words || `${b.billNumber ?? ''} ${b.items.map((i) => i.productName).join(' ')}`.toLowerCase().includes(words)),
    );
    return { pending: shown.filter((b) => b.status !== 'PAID'), paid: shown.filter((b) => b.status === 'PAID') };
  }, [bills, shopId, search]);
  const list = groups[tab];
  const sums = {
    pending: groups.pending.reduce((s, b) => s + b.remainingPaise, 0),
    paid: groups.paid.reduce((s, b) => s + b.totalPaise, 0),
  };

  return (
    <FlatList
      data={list}
      keyExtractor={(b) => b.id}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: 48 }}
      ListHeaderComponent={
        <TabHeader title={t('bills')}>
          <View accessibilityRole="tablist" style={{ flexDirection: 'row' }}>
            {[['pending', 'pending', C.due], ['paid', 'PAID', C.paid]].map(([key, label, color]) => (
              <Pressable key={key} accessibilityRole="tab" aria-selected={tab === key} accessibilityState={{ selected: tab === key }} onPress={() => router.setParams({ tab: key })} style={{ flex: 1, paddingVertical: 8, borderBottomWidth: tab === key ? 5 : 1.5, borderBottomColor: tab === key ? theme.primary : C.line }}>
                <T weight={tab === key ? 'bold' : 'semi'} size={17}>{`${t(label)} (${groups[key].length})`}</T>
                <Money paise={sums[key]} size={21} color={color} />
              </Pressable>
            ))}
          </View>
          {bills.length > 5 ? <Field label={t('searchBills')} value={search} onChangeText={setSearch} returnKeyType="search" /> : null}
          {shops.length > 1 ? (
            <Choices scroll label={t('shops')} value={shopId} onChange={setShopId} options={[{ value: null, label: t('allShops') }, ...shops.map((s) => ({ value: s.id, label: s.name }))]} />
          ) : null}
        </TabHeader>
      }
      renderItem={({ item }) => <View style={{ paddingHorizontal: 20, paddingBottom: 10 }}><BillSlip bill={item} shopName={shopName(item.shopId)} /></View>}
      ListEmptyComponent={!here ? null : (
        <View style={{ padding: 20, gap: 14 }}>
          <T size={18}>{t(search.trim() ? 'noMatch' : tab === 'paid' ? 'noPaid' : 'noPending')}</T>
          {!bills.length ? <Button icon="plus" title={t('addBill')} onPress={() => router.push('/bill/new')} /> : null}
        </View>
      )}
    />
  );
}
