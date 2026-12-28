import { useCallback, useState } from 'react';
import { BackHandler, Platform, View } from 'react-native';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { farmParts, formatRupees, METHODS, payInOrder, todayIST, toPaise } from '@hishob/shared';
import { addPayment, useLedger } from '../src/store/store';
import { useI18n } from '../src/i18n';
import { C } from '../src/theme';
import { Cleared } from '../src/ui/Cleared';
import { PayForFarms, PaySplit } from '../src/ui/FarmChoice';
import { CropMeter, useRipening } from '../src/ui/crops';
import { FarmScene } from '../src/ui/scene';
import { BillSlip, Button, Choices, DateField, Field, goBack, Page, T, useTheme } from '../src/ui/kit';

const share = (shop) => (shop?.purchasedPaise ? shop.paidPaise / shop.purchasedPaise : 0);

/** After saving, the shop's fruit ripens from the old paid share to the new one. */
function Saved({ amountPaise, before, shop }) {
  const { t } = useI18n();
  const { crop } = useTheme();
  const insets = useSafeAreaInsets();
  const ratio = useRipening(before, share(shop));
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', paddingTop: insets.top }}>
        <FarmScene crop={crop} />
        <View style={{ zIndex: 1 }}><CropMeter crop={crop} ratio={ratio} width={230} /></View>
      </View>
      <View style={{ backgroundColor: C.white, padding: 24, paddingBottom: insets.bottom + 24, gap: 8 }} accessibilityLiveRegion="polite">
        <T display size={28}>{t('paymentSaved', { amount: formatRupees(amountPaise) })}</T>
        <T size={18} weight="semi">{t('shopLeft', { shop: shop.name, amount: formatRupees(shop.remainingPaise) })}</T>
        <Button title={t('done')} onPress={() => goBack()} style={{ marginTop: 10 }} />
      </View>
    </View>
  );
}

export default function Pay() {
  const { t } = useI18n();
  const { bill: id } = useLocalSearchParams();
  const { bills, shopList, totals } = useLedger();
  const bill = bills.find((b) => b.id === id);
  const shop = shopList.find((s) => s.id === bill?.shopId);
  const [amount, setAmount] = useState('');
  const [chosen, setForFarms] = useState([]);
  const [paidOn, setPaidOn] = useState(todayIST());
  const [method, setMethod] = useState('CASH');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState({});
  const [saved, setSaved] = useState(null);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);

  // An amount that is entered but not saved must not get lost without a word.
  const amountPaise = toPaise(amount) ?? 0;
  const unsaved = !saved && amountPaise > 0 && bill?.remainingPaise > 0;
  const back = useCallback(() => {
    if (unsaved) setLeaving((now) => !now);
    else goBack();
  }, [unsaved]);
  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'android' || !unsaved) return undefined;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => listener.remove();
  }, [back, unsaved]));

  if (saved && shop) {
    return shop.remainingPaise
      ? <Saved {...saved} shop={shop} />
      : <Cleared {...saved} shop={shop} all={!totals.remainingPaise} many={totals.shopCount > 1} />;
  }
  if (!id) {
    const open = bills.filter((b) => b.remainingPaise > 0);
    return (
      <Page title={t('recordPayment')}>
        <T display size={24}>{t(open.length ? 'whichBill' : 'noPending')}</T>
        <View style={{ gap: 10 }}>
          {open.map((b) => <BillSlip key={b.id} bill={b} shopName={shopList.find((s) => s.id === b.shopId)?.name} onPress={() => router.setParams({ bill: b.id })} />)}
        </View>
      </Page>
    );
  }
  if (!bill) return <Page title={t('recordPayment')}><T>{t('gone')}</T></Page>;

  const { parts } = farmParts(bill);
  const owing = parts.filter((p) => p.leftPaise);
  const forFarms = chosen.filter((key) => owing.some((p) => p.key === key));
  const { used, extraPaise } = payInOrder(owing, forFarms, amountPaise);
  const type = (v) => { setAmount(v); setErrors({}); };
  const choose = (keys) => { setForFarms(keys); setErrors({}); };

  async function submit() {
    if (forFarms.length && extraPaise) { setLeaving(false); return setErrors({ amountPaise: amountPaise > bill.remainingPaise ? 'moreThanDue' : 'moreThanFarm' }); }
    setBusy(true);
    const before = share(shop);
    const result = await addPayment({ purchaseId: id, amountPaise, method, paidOn, note, forFarms: used.map((u) => u.key) });
    setBusy(false);
    setLeaving(false);
    if (result.errors) return setErrors(result.errors);
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setSaved({ amountPaise, before });
  }
  const rupees = (paise) => formatRupees(paise, { symbol: false }).replace(/,/g, '');
  const due = Math.min(bill.remainingPaise, forFarms.length ? owing.filter((p) => forFarms.includes(p.key)).reduce((sum, p) => sum + p.leftPaise, 0) : bill.remainingPaise);
  const half = Math.round(due / 200) * 100;
  const quick = [{ value: rupees(due), label: t('fullAmount', { amount: formatRupees(due) }) }];
  if (half > 0 && half < due) quick.push({ value: rupees(half), label: t('halfAmount', { amount: formatRupees(half) }) });

  const save = <Button title={amountPaise > 0 ? t('savePaymentOf', { amount: formatRupees(amountPaise) }) : t('savePayment')} onPress={submit} busy={busy} />;

  if (leaving && unsaved) {
    return (
      <Page title={t('notSavedYet')} onBack={back} part="leaving">
        <View accessibilityLiveRegion="polite"><T size={18}>{t('notSavedText', { amount: formatRupees(amountPaise), shop: shop.name })}</T></View>
        <View style={{ gap: 12 }}>
          {save}
          <Button kind="danger" title={t('leaveNow')} onPress={() => goBack()} />
        </View>
      </Page>
    );
  }
  return (
    <Page title={t('recordPayment')} onBack={back} part="form" footer={bill.remainingPaise > 0 ? save : null}>
      {/* A swipe would close the page without asking. */}
      <Stack.Screen options={{ gestureEnabled: !unsaved }} />
      {bill.remainingPaise > 0 ? (
        <>
          <BillSlip bill={bill} shopName={shop.name} />
          {owing.length > 1 ? <PayForFarms parts={parts} value={forFarms} onChange={choose} amount={amount} onAmount={type} most={bill.remainingPaise} /> : null}
          <View style={{ gap: 10 }}>
            <Field label={t('howMuch')} prefix="₹" value={amount} onChangeText={type} error={errors.amountPaise} keyboardType="decimal-pad" autoFocus={owing.length < 2} />
            <Choices label={t('howMuch')} value={amount} onChange={type} options={quick} />
          </View>
          {owing.length > 1 && amountPaise <= bill.remainingPaise ? <PaySplit parts={owing} value={forFarms} onChange={choose} amountPaise={amountPaise} /> : null}
          <View style={{ gap: 8 }}>
            <T weight="semi" size={16}>{t('paidBy')}</T>
            <Choices label={t('paidBy')} value={method} onChange={setMethod} options={METHODS.map((m) => ({ value: m, label: t(m === 'OTHER' ? 'method_OTHER' : m) }))} />
          </View>
          <DateField label={t('whenPaid')} value={paidOn} onChange={setPaidOn} error={errors.paidOn} />
          <Field label={t('notes')} value={note} onChangeText={setNote} error={errors.note} />
        </>
      ) : <T display size={26} color={C.paid}>{t('PAID')}</T>}
    </Page>
  );
}
