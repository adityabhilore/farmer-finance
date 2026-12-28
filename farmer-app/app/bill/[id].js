import { useState } from 'react';
import { Image, Linking, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { farmParts, formatRupees, payInOrder, withBalances } from '@hishob/shared';
import { addPhoto, cancelEntry, photoSource, setPaymentFarms, useLedger, useStore } from '../../src/store/store';
import { useI18n } from '../../src/i18n';
import { C, PAPER } from '../../src/theme';
import { FarmParts, PaySplit, useFarmLabel, useGivenLabel } from '../../src/ui/FarmChoice';
import { ProductPicture } from '../../src/ui/pictures';
import { BillFilePicker } from '../../src/ui/BillFilePicker';
import { Button, ErrorText, Field, Heading, Money, Page, styles, T } from '../../src/ui/kit';

const TEETH = Array.from({ length: 24 }, () => 'l8.333 10 8.333-10').join('');
const TornEdge = ({ color }) => (
  <Svg width="100%" height={12} viewBox="0 0 400 12" preserveAspectRatio="none" style={{ marginTop: -1 }}>
    <Path d={`M0 0${TEETH}z`} fill={color} />
  </Svg>
);

function Stamp({ text, color }) {
  return (
    <View pointerEvents="none" style={{ alignSelf: 'flex-end', borderWidth: 4, borderColor: color, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 2, transform: [{ rotate: '-9deg' }], opacity: 0.85, marginVertical: 6 }}>
      <T display size={26} color={color}>{text}</T>
    </View>
  );
}

function CancelBox({ onCancel, onClose, title }) {
  const { t } = useI18n();
  const [reason, setReason] = useState('');
  const [error, setError] = useState(null);
  return (
    <View style={{ backgroundColor: C.white, borderRadius: 14, padding: 16, gap: 12 }}>
      <T weight="bold" size={18}>{title}</T>
      <T size={15} color={C.soft}>{t('cancelWhy')}</T>
      <Field label={t('reason')} value={reason} onChangeText={setReason} error={error} />
      <Button kind="danger" title={title} onPress={async () => setError((await onCancel(reason)).errors?.reason ?? null)} />
      <Button kind="quiet" title={t('keep')} onPress={onClose} />
    </View>
  );
}

/** Which farm a saved payment was for. */
function PaymentFarms({ bill, payment, onClose }) {
  const { t } = useI18n();
  const [keys, setKeys] = useState(payment.forFarms ?? []);
  const [error, setError] = useState(null);
  const { parts } = farmParts({ ...bill, payments: bill.payments.filter((p) => p.id !== payment.id) });
  const chosen = keys.filter((key) => parts.some((p) => p.key === key && p.leftPaise));
  const choose = (next) => { setKeys(next); setError(null); };
  async function save() {
    const { used, extraPaise } = payInOrder(parts, chosen, payment.amountPaise);
    if (chosen.length && extraPaise) return setError('moreThanFarm');
    await setPaymentFarms(payment.id, used.map((u) => u.key));
    onClose();
  }
  return (
    <View style={{ gap: 12, paddingBottom: 10 }}>
      <T weight="semi" size={18}>{t('payForFarm')}</T>
      <T size={15} color={C.soft}>{t('payForFarmHint')}</T>
      <FarmParts parts={parts} value={chosen} onChange={choose} />
      <PaySplit parts={parts} value={chosen} onChange={choose} amountPaise={payment.amountPaise} />
      <ErrorText code={error} />
      <Button title={t('save')} onPress={save} />
      <Button kind="quiet" title={t('keep')} onPress={onClose} />
    </View>
  );
}

function BillPhoto({ bill, canChange }) {
  const { t } = useI18n();
  const [url, setUrl] = useState(null);
  const [error, setError] = useState(null);
  const [waiting, setWaiting] = useState(false);
  const [changing, setChanging] = useState(false);
  const [busy, setBusy] = useState(false);
  async function show() {
    setBusy(true);
    setError(null);
    setWaiting(false);
    try {
      const photo = await photoSource(bill);
      if (photo.isPdf && photo.waiting) setWaiting(true);
      else if (photo.isPdf) await Linking.openURL(photo.url);
      else setUrl(photo.url);
    } catch (e) {
      setError(e.status === 0 ? 'photoOffline' : 'SERVER_ERROR');
    }
    setBusy(false);
  }
  async function save(asset) {
    try {
      await addPhoto(bill.id, asset);
      setChanging(false);
      setWaiting(false);
      setUrl(null); // the picture on the page may be the old one
      setError(null);
    } catch {
      setError('SERVER_ERROR');
    }
  }
  return (
    <View style={{ gap: 10 }}>
      <Heading>{t('billPhoto')}</Heading>
      {url ? <Image source={{ uri: url }} accessibilityLabel={t('billPhoto')} resizeMode="contain" style={{ width: '100%', aspectRatio: 0.75, backgroundColor: C.white }} />
        : bill.hasPhoto ? <Button kind="outline" icon={bill.isPdf ? 'file' : 'image'} title={t(bill.isPdf ? 'seePdf' : 'seePhoto')} onPress={show} busy={busy} /> : null}
      {waiting ? <View accessibilityLiveRegion="polite"><T size={16}>{t('pdfWaiting')}</T></View> : null}
      <ErrorText code={error} />
      {changing ? <T>{t('changeFileWhy')}</T> : null}
      {!bill.hasPhoto || changing ? <BillFilePicker onPick={save} /> : null}
      {bill.hasPhoto && canChange ? <Button kind="quiet" title={t(changing ? 'keepFile' : 'changeFile')} onPress={() => setChanging(!changing)} /> : null}
    </View>
  );
}

export default function Bill() {
  const { t, date } = useI18n();
  const { id } = useLocalSearchParams();
  const { shopName, payments, farms } = useLedger();
  const farmLabel = useFarmLabel();
  const givenLabel = useGivenLabel();
  const raw = useStore((s) => s.purchases.find((p) => p.id === id));
  const allHistory = useStore((s) => s.history);
  const [cancelling, setCancelling] = useState(null);
  const [choosing, setChoosing] = useState(null); // the payment whose farm is being chosen
  if (!raw) return <Page title={t('bill')}><T>{t('gone')}</T></Page>;

  const cancelled = Boolean(raw.voidedAt);
  const [bill] = withBalances([{ ...raw, voidedAt: null }], payments);
  const history = allHistory.filter((h) => h.purchaseId === id).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const { parts, openPaise, given } = farmParts(bill);
  const byFarm = !cancelled && farms.length > 0 && parts.length > 1;
  const method = (m) => t(m === 'OTHER' ? 'method_OTHER' : m);
  const paper = PAPER[cancelled ? 'CANCELLED' : bill.status];
  const cancel = (kind, entryId) => async (reason) => {
    const result = await cancelEntry(kind, entryId, reason);
    if (!result.errors) setCancelling(null);
    return result;
  };
  const describe = (h) => t(`h${h.entity}_${h.action}`, {
    amount: formatRupees(h.after?.totalPaise ?? h.after?.amountPaise ?? h.before?.amountPaise ?? 0),
    before: formatRupees(h.before?.totalPaise ?? 0),
    after: formatRupees(h.after?.totalPaise ?? 0),
  });

  return (
    <Page
      title={shopName(bill.shopId)}
      footer={!cancelled && bill.remainingPaise > 0 ? <Button title={t('recordPayment')} onPress={() => router.push(`/pay?bill=${id}`)} /> : null}
    >
      <View>
        <View style={{ backgroundColor: paper, padding: 18, gap: 12, borderTopLeftRadius: 4, borderTopRightRadius: 4 }}>
          <View>
            <T weight="semi">{t('boughtOn', { date: date(bill.purchaseDate) })}</T>
            {bill.billNumber ? <T size={15} color={C.soft}>{t('billNo', { n: bill.billNumber })}</T> : null}
          </View>
          <View style={{ borderTopWidth: 2, borderStyle: 'dashed', borderColor: '#15301E55' }} />
          {bill.items.map((item, i) => (
            <View key={i} style={[styles.between, { alignItems: 'flex-start' }]}>
              <ProductPicture category={item.category} size={48} />
              <View style={{ flex: 1 }}>
                <T weight="semi">{item.productName}</T>
                <T size={14} color={C.soft}>{`${item.quantity} ${t(item.unit)} × ${formatRupees(item.pricePaise)}`}</T>
                {farms.length ? <T size={14} weight="semi">{farmLabel(item)}</T> : null}
              </View>
              <Money paise={item.amountPaise} />
            </View>
          ))}
          <View style={{ borderTopWidth: 2, borderStyle: 'dashed', borderColor: '#15301E55' }} />
          <View style={styles.between}><T weight="semi" size={19}>{t('total')}</T><Money paise={bill.totalPaise} size={24} /></View>
          <View style={styles.between}><T>{t('paid')}</T><Money paise={bill.paidPaise} size={19} color={C.paid} /></View>
          {!cancelled && bill.remainingPaise ? <View style={styles.between}><T weight="bold" size={19}>{t('left')}</T><Money paise={bill.remainingPaise} size={28} color={C.due} /></View> : null}
          {cancelled ? <Stamp text={t('CANCELLED')} color={C.soft} /> : bill.status === 'PAID' ? <Stamp text={t('PAID')} color={C.paid} /> : null}
          {bill.originalTotalPaise !== bill.totalPaise ? <T size={15}>{t('originalTotal', { amount: formatRupees(bill.originalTotalPaise) })}</T> : null}
          {bill.notes ? <T size={15}>{bill.notes}</T> : null}
          {cancelled ? <T size={15}>{raw.voidReason}</T> : null}
        </View>
        <TornEdge color={paper} />
        {farms.length && !cancelled ? <Button kind="quiet" title={t('chooseFarmsItems')} onPress={() => router.push(`/bill/farms?id=${id}`)} style={{ marginTop: 6 }} /> : null}
      </View>

      {byFarm ? (
        <View style={{ gap: 10 }}>
          <Heading>{t('byFarm')}</Heading>
          <FarmParts parts={parts} />
          {openPaise ? <T size={16}>{t('openPayment', { amount: formatRupees(openPaise) })}</T> : null}
        </View>
      ) : null}

      <View style={{ gap: 8 }}>
        <Heading>{t('payments')}</Heading>
        {!bill.payments.length ? <T color={C.soft}>{t('noPayments')}</T> : null}
        {bill.payments.map((p) => (
          <View key={p.id} style={{ gap: 10, borderBottomWidth: 1, borderBottomColor: C.line, paddingBottom: 6 }}>
            <View style={styles.between}>
              <View style={{ flex: 1 }}>
                <T weight="semi">{date(p.paidOn)}</T>
                <T size={14} color={C.soft}>{[method(p.method), p.note].filter(Boolean).join(', ')}</T>
                {byFarm && given.has(p.id) ? <T size={15} weight="semi">{t('paidFor', { farms: givenLabel(given.get(p.id)) })}</T> : null}
              </View>
              <Money paise={p.amountPaise} size={20} color={C.paid} />
            </View>
            {cancelling === p.id ? <CancelBox title={t('cancelPayment')} onClose={() => setCancelling(null)} onCancel={cancel('payments', p.id)} />
              : choosing === p.id ? <PaymentFarms bill={bill} payment={p} onClose={() => setChoosing(null)} /> : (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 24 }}>
                  {byFarm && bill.remainingPaise > 0 ? <Button kind="quiet" title={t(p.forFarms?.length ? 'changePaidFor' : 'chooseFarm')} onPress={() => { setCancelling(null); setChoosing(p.id); }} style={{ minHeight: 44, paddingHorizontal: 0 }} /> : null}
                  <Button kind="quiet" title={t('cancelPayment')} onPress={() => setCancelling(p.id)} style={{ minHeight: 44, paddingHorizontal: 0 }} />
                </View>
              )}
          </View>
        ))}
      </View>

      {!cancelled || bill.hasPhoto ? <BillPhoto bill={bill} canChange={!cancelled} /> : null}

      <View style={{ gap: 10 }}>
        <Heading>{t('history')}</Heading>
        {history.map((h) => (
          <View key={h.id} style={{ borderLeftWidth: 3, borderLeftColor: C.line, paddingLeft: 12 }}>
            <T>{describe(h)}</T>
            {h.reason ? <T size={15}>{`“${h.reason}”`}</T> : null}
            <T size={14} color={C.soft}>{date(new Date(Date.parse(h.createdAt) + 19800000).toISOString().slice(0, 10))}</T>
          </View>
        ))}
      </View>

      {!cancelled ? (
        <View style={{ gap: 10 }}>
          <Button kind="outline" title={t('correctBill')} onPress={() => router.push(`/bill/edit?id=${id}`)} />
          {cancelling === 'bill' ? <CancelBox title={t('cancelBill')} onClose={() => setCancelling(null)} onCancel={cancel('purchases', id)} />
            : <Button kind="quiet" title={t('cancelBill')} onPress={() => setCancelling('bill')} />}
        </View>
      ) : null}
    </Page>
  );
}
