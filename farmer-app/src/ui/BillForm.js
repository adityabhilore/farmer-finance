import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { CATEGORIES, UNITS } from '@hishob/shared';
import { useLedger, useStore } from '../store/store';
import { useI18n } from '../i18n';
import { C } from '../theme';
import { amountOf, BLANK, fromSaved, toSave, useKnownProducts } from './billItems';
import { FarmChoice, SPLIT, toShares, useFarmOptions } from './FarmChoice';
import { ProductPicture } from './pictures';
import { Button, Choices, DateField, ErrorText, Field, Heading, Money, Page, styles, T, useTheme } from './kit';

function ProductCard({ item, onChange, onRemove, error, known, askFarm }) {
  const { t } = useI18n();
  const theme = useTheme();
  const set = (key) => (value) => onChange({ ...item, [key]: value });
  const words = item.productName.trim().toLowerCase();
  const matches = known.filter((k) => k.productName.toLowerCase() !== words && k.productName.toLowerCase().includes(words)).slice(0, 4);
  return (
    <View style={{ backgroundColor: C.white, borderRadius: 14, padding: 14, gap: 16 }}>
      <View style={{ gap: 6 }}>
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 }}>
          {CATEGORIES.map((category) => {
            const on = item.category === category;
            return (
              <Pressable key={category} accessibilityRole="radio" accessibilityLabel={t(category)} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => set('category')(category)} style={{ width: '25%', alignItems: 'center', gap: 3 }}>
                <View style={{ width: 64, height: 64, borderRadius: 12, borderWidth: 3, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.bg, borderColor: on ? theme.primary : theme.bg }}>
                  <ProductPicture category={category} size={50} />
                </View>
                <T size={13} weight={on ? 'bold' : 'regular'} style={{ textAlign: 'center', lineHeight: 17 }}>{t(category)}</T>
              </Pressable>
            );
          })}
        </View>
        <ErrorText code={error('category')} />
      </View>
      <View style={{ gap: 8 }}>
        <Field label={t('productName')} value={item.productName} onChangeText={set('productName')} error={error('productName')} />
        {matches.length ? (
          <View style={{ gap: 6 }}>
            <T size={14} color={C.soft}>{t('usedBefore')}</T>
            <Choices scroll label={t('usedBefore')} value={null} onChange={(name) => onChange({ ...item, ...known.find((k) => k.productName === name) })} options={matches.map((m) => ({ value: m.productName, label: m.productName }))} />
          </View>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Field style={{ flex: 2 }} label={t('quantity')} value={item.quantity} onChangeText={set('quantity')} error={error('quantity')} keyboardType="decimal-pad" selectTextOnFocus />
        <Field style={{ flex: 3 }} label={t('pricePerUnit')} prefix="₹" value={item.price} onChangeText={set('price')} error={error('pricePaise')} keyboardType="decimal-pad" />
      </View>
      <Choices scroll label={t('unit')} value={item.unit} onChange={set('unit')} options={UNITS.map((u) => ({ value: u, label: t(u) }))} />
      {askFarm ? <FarmChoice value={{ farm: item.farm, split: item.split }} quantity={Number(item.quantity) || 0} unit={t(item.unit)} error={error('shares')} onChange={(choice) => onChange({ ...item, ...choice })} /> : null}
      <View style={styles.between}>
        {onRemove ? <Pressable accessibilityRole="button" onPress={onRemove} style={{ minHeight: 44, justifyContent: 'center' }}><T weight="semi" color={C.due}>{t('removeProduct')}</T></Pressable> : <View />}
        <Money paise={amountOf(item)} size={22} />
      </View>
    </View>
  );
}

/** Corrects a saved bill. Everything is on one page and a reason is needed. */
export function BillForm({ title, bill, onSave }) {
  const { t } = useI18n();
  const { shops } = useLedger();
  const known = useKnownProducts();
  const newShopId = useStore((s) => s.newShopId);
  const [shopId, setShopId] = useState(bill.shopId);
  const [purchaseDate, setDate] = useState(bill.purchaseDate);
  const [items, setItems] = useState(() => bill.items.map(fromSaved));
  const askFarm = useFarmOptions(...items).length > 1;
  const [billNumber, setBillNumber] = useState(bill.billNumber ?? '');
  const [notes, setNotes] = useState(bill.notes ?? '');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  // An error goes away as soon as the farmer changes that part of the form.
  const fixing = (key, setValue) => (value) => {
    setValue(value);
    setErrors((all) => Object.fromEntries(Object.entries(all).filter(([k]) => k !== 'form' && !k.startsWith(key))));
  };

  // Coming back from "New shop": choose the shop that was just added.
  useEffect(() => {
    if (!newShopId) return;
    setShopId(newShopId);
    setErrors(({ shopId: _fixed, form: _note, ...rest }) => rest);
    useStore.setState({ newShopId: null });
  }, [newShopId]);

  const totalPaise = items.reduce((sum, item) => sum + amountOf(item), 0);
  const open = shops.filter((s) => !s.archivedAt || s.id === shopId);

  async function submit() {
    const unfinished = items.findIndex((i) => !toShares(i, Number(i.quantity) || 0).ok);
    if (unfinished >= 0) return setErrors({ [`items.${unfinished}.shares`]: 'splitMismatch', form: 'fixAbove' });
    setBusy(true);
    const result = await onSave({ shopId, purchaseDate, billNumber, notes, reason, items: items.map(toSave) });
    if (result?.errors) {
      setErrors({ ...result.errors, form: 'fixAbove' });
      setBusy(false);
    }
  }

  return (
    <Page
      title={title}
      footer={
        <>
          <ErrorText code={errors.form} />
          <View style={[styles.between, { gap: 16 }]}>
            <View><T size={14} color={C.soft}>{t('total')}</T><Money paise={totalPaise} size={26} style={{ lineHeight: 32 }} /></View>
            <Button title={t('saveBill')} onPress={submit} busy={busy} style={{ flex: 1, maxWidth: 260 }} />
          </View>
        </>
      }
    >
      <View style={{ gap: 10 }}>
        <Heading>{t('whichShop')}</Heading>
        {open.length ? <Choices label={t('whichShop')} value={shopId} onChange={fixing('shopId', setShopId)} options={open.map((s) => ({ value: s.id, label: s.name }))} /> : null}
        <Button kind="outline" icon="plus" title={t('newShop')} onPress={() => router.push('/shop/edit')} />
        <ErrorText code={errors.shopId && 'invalidId'} />
      </View>
      <DateField label={t('whenBought')} value={purchaseDate} onChange={fixing('purchaseDate', setDate)} error={errors.purchaseDate} />
      <View style={{ gap: 12 }}>
        <Heading>{t('whatBought')}</Heading>
        {items.map((item, index) => (
          <ProductCard
            key={index}
            item={item}
            known={known}
            askFarm={askFarm}
            error={(key) => errors[`items.${index}.${key}`]}
            onChange={(next) => {
              setItems(items.map((old, i) => (i === index ? next : old)));
              const changed = Object.keys(next).filter((k) => next[k] !== item[k]).map((k) => `items.${index}.${k === 'price' ? 'pricePaise' : k}`);
              setErrors((all) => Object.fromEntries(Object.entries(all).filter(([k]) => k !== 'form' && k !== 'items' && !changed.includes(k) && !k.startsWith(`items.${index}.shares`))));
            }}
            onRemove={items.length > 1 ? () => fixing('items', setItems)(items.filter((_, i) => i !== index)) : null}
          />
        ))}
        <ErrorText code={errors.items} />
        <Button kind="outline" icon="plus" title={t('addProduct')} onPress={() => {
            const { farm } = items.at(-1); // most bills are for one farm, so keep the last choice
            setItems([...items, { ...BLANK, farm: farm === SPLIT ? null : farm }]);
          }} />
      </View>
      <View style={{ gap: 16 }}>
        <Field label={t('billNumber')} value={billNumber} onChangeText={setBillNumber} error={errors.billNumber} />
        <Field label={t('notes')} value={notes} onChangeText={setNotes} error={errors.notes} multiline />
        <Field label={t('reason')} hint={t('reasonHint')} value={reason} onChangeText={fixing('reason', setReason)} error={errors.reason} />
      </View>
    </Page>
  );
}
