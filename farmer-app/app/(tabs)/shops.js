import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useLedger, useStore } from '../../src/store/store';
import { useI18n } from '../../src/i18n';
import { C } from '../../src/theme';
import { CropMeter } from '../../src/ui/crops';
import { TabHeader } from '../../src/ui/TabPage';
import { Button, Money, styles, T, useTheme } from '../../src/ui/kit';

function ShopRow({ shop }) {
  const { t, count } = useI18n();
  const { crop } = useTheme();
  const amounts = [['bought', shop.purchasedPaise, C.ink], ['paid', shop.paidPaise, C.paid]];
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push(`/shop/${shop.id}`)} style={{ flexDirection: 'row', gap: 14, alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1.5, borderBottomColor: C.line }}>
      <CropMeter crop={crop} ratio={shop.purchasedPaise ? shop.paidPaise / shop.purchasedPaise : 0} width={60} />
      <View style={{ flex: 1, gap: 2 }}>
        <T weight="semi" size={18}>{shop.name}</T>
        <View style={styles.between}>
          <T size={15} color={C.soft}>{shop.remainingPaise ? t('left') : count('billCount', shop.billCount)}</T>
          {shop.remainingPaise || !shop.billCount ? <Money paise={shop.remainingPaise} size={23} color={shop.remainingPaise ? C.due : C.soft} /> : <T weight="bold" size={18} color={C.paid}>{t('PAID')}</T>}
        </View>
        <View style={{ flexDirection: 'row', gap: 16, flexWrap: 'wrap' }}>
          {amounts.map(([label, paise]) => (
            <T key={label} size={14} color={C.soft}>{t(label)} <Money paise={paise} size={14} weight="semi" color={C.soft} /></T>
          ))}
        </View>
      </View>
    </Pressable>
  );
}

export default function Shops() {
  const { t } = useI18n();
  const { shopList, totals } = useLedger();
  const here = useStore((s) => s.lastSync);
  const [showHidden, setShowHidden] = useState(false);
  const open = shopList.filter((s) => !s.archivedAt);
  const hidden = shopList.filter((s) => s.archivedAt);
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 48 }}>
      <TabHeader title={t('shops')} />
      <View style={{ paddingHorizontal: 20, gap: 16 }}>
        {open.length ? (
          <View style={[styles.between, { alignItems: 'flex-end' }]}>
            <T style={{ flex: 1 }}>{t('youOwe')}</T>
            <Money paise={totals.remainingPaise} size={28} color={totals.remainingPaise ? C.due : C.paid} />
          </View>
        ) : !here ? null : (
          <View style={{ gap: 8 }}><T display size={26}>{t('noShopsTitle')}</T><T color={C.soft}>{t('noShopsText')}</T></View>
        )}
        <View>{open.map((shop) => <ShopRow key={shop.id} shop={shop} />)}</View>
        <Button kind="outline" icon="plus" title={t('newShop')} onPress={() => router.push('/shop/edit')} />
        {hidden.length ? <Button kind="quiet" title={`${t('hiddenShops')} (${hidden.length})`} onPress={() => setShowHidden(!showHidden)} /> : null}
        {showHidden ? <View>{hidden.map((shop) => <ShopRow key={shop.id} shop={shop} />)}</View> : null}
      </View>
    </ScrollView>
  );
}
