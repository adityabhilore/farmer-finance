import { useState } from 'react';
import { Linking, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { setShopHidden, useLedger, useStore } from '../../src/store/store';
import { useI18n } from '../../src/i18n';
import { C } from '../../src/theme';
import { CropMeter } from '../../src/ui/crops';
import { BigMoney, BillSlip, Button, goBack, Heading, Money, Page, PaidBar, T, useTheme } from '../../src/ui/kit';
import { Entries } from '../../src/ui/Entries';

export default function Shop() {
  const { t, count } = useI18n();
  const { crop } = useTheme();
  const { id } = useLocalSearchParams();
  const { shopList, bills } = useLedger();
  const purchases = useStore((s) => s.purchases);
  const [showCancelled, setShowCancelled] = useState(false);
  const shop = shopList.find((s) => s.id === id);
  if (!shop) return <Page title={t('shops')}><T>{t('gone')}</T></Page>;
  const own = bills.filter((b) => b.shopId === id);
  const cancelled = purchases.filter((b) => b.shopId === id && b.voidedAt).sort((a, b) => b.purchaseDate.localeCompare(a.purchaseDate));
  const contact = [shop.ownerName, shop.address].filter(Boolean).join(', ');
  return (
    <Page
      title={shop.name}
      footer={!shop.archivedAt ? <Button icon="plus" title={t('addBill')} onPress={() => router.push({ pathname: '/bill/new', params: { shop: id } })} /> : null}
    >
      <View style={{ flexDirection: 'row', gap: 18, alignItems: 'center' }}>
        <CropMeter crop={crop} ratio={shop.purchasedPaise ? shop.paidPaise / shop.purchasedPaise : 0} width={104} />
        <View style={{ flex: 1 }}>
          <T size={16}>{t('left')}</T>
          <BigMoney paise={shop.remainingPaise} size={40} taken={40 + 104 + 18} color={shop.remainingPaise ? C.due : C.paid} />
          {contact ? <T size={15} color={C.soft}>{contact}</T> : null}
          {shop.notes ? <T size={15} color={C.soft}>{shop.notes}</T> : null}
        </View>
      </View>
      <View style={{ gap: 10 }}>
        <Heading right={<Money paise={shop.purchasedPaise} size={21} />}>{t('bought')}</Heading>
        <PaidBar paid={shop.paidPaise} total={shop.purchasedPaise} />
      </View>
      <View style={{ gap: 10 }}>
        {own.length ? <Button kind="outline" icon="scale" title={t('checkBalance')} onPress={() => router.push(`/shop/check?id=${id}`)} /> : null}
        {shop.mobile ? <Button kind="outline" icon="phone" title={`${t('call')} ${shop.mobile}`} onPress={() => Linking.openURL(`tel:${shop.mobile}`)} /> : null}
      </View>
      {own.length ? (
        <View style={{ gap: 10 }}>
          <Heading right={<T size={15} color={C.soft}>{count('billCount', own.length)}</T>}>{t('bills')}</Heading>
          {own.map((bill) => <BillSlip key={bill.id} bill={bill} shopName={shop.name} />)}
        </View>
      ) : null}
      {own.some((b) => b.payments.length) ? (
        <View style={{ gap: 10 }}><Heading>{t('payments')}</Heading><Entries bills={own} only="payments" /></View>
      ) : null}
      {showCancelled ? (
        <View style={{ gap: 10 }}>
          <Heading>{t('cancelledBills')}</Heading>
          {cancelled.map((bill) => <BillSlip key={bill.id} bill={{ ...bill, status: 'CANCELLED' }} shopName={shop.name} />)}
        </View>
      ) : null}
      <View style={{ gap: 6 }}>
        {cancelled.length && !showCancelled ? <Button kind="quiet" title={`${t('cancelledBills')} (${cancelled.length})`} onPress={() => setShowCancelled(true)} /> : null}
        <Button kind="quiet" title={t('editShop')} onPress={() => router.push(`/shop/edit?id=${id}`)} />
        {shop.archivedAt ? <Button kind="quiet" title={t('showShop')} onPress={() => setShopHidden(shop, false)} />
          : shop.remainingPaise === 0 ? <Button kind="quiet" title={t('hideShop')} onPress={async () => { await setShopHidden(shop, true); goBack('/shops'); }} /> : null}
      </View>
    </Page>
  );
}
