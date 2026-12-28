// A new bill, one question at a time. A tap on a picture answers it and opens the next question.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, BackHandler, Platform, Pressable, StyleSheet, View } from 'react-native';
import { router, Stack, useFocusEffect } from 'expo-router';
import { CATEGORIES, check, farmParts, formatRupees, itemName, itemSchema, METHODS, payInOrder, SHARED, todayIST, toPaise, UNITS } from '@hishob/shared';
import { useLedger, useStore } from '../store/store';
import { useI18n } from '../i18n';
import { C, PAPER } from '../theme';
import { amountOf, BLANK, toSave, useKnownProducts } from './billItems';
import { CropMeter } from './crops';
import { FarmPicture, PayForFarms, PaySplit, SPLIT, SplitFields, toShares, useFarmLabel, useFarmName, useFarmOptions, useGivenLabel } from './FarmChoice';
import { Icon } from './icons';
import { BillFilePicker } from './BillFilePicker';
import { FarmsPicture, PayPicture, ProductPicture, ShopPicture } from './pictures';
import { BigMoney, Button, Choices, DateField, ErrorText, Field, goBack, Heading, Money, Page, styles, T, useTheme } from './kit';
import { usePageWidth } from './pola';
import { Track } from './Track';

const PLACE = { shop: 0, kind: 1, name: 1.2, amount: 1.4, farm: 1.6, basket: 1.8, pay: 2, how: 2.5, check: 3 };
const TITLE = { shop: 'whichShop', kind: 'whatBought', name: 'whatName', amount: 'howMany', farm: 'whichFarm', basket: 'anythingElse', pay: 'howPaid', how: 'howGave', check: 'allRight', leave: 'leaveBill' };
// The usual units of each kind, the most likely first. The rest open with "Other".
const SPRAY = ['BOTTLE', 'LITRE', 'ML'];
const USUAL = { FERTILIZER: ['BAG', 'KG', 'LITRE'], PESTICIDE: SPRAY, INSECTICIDE: SPRAY, FUNGICIDE: ['PACKET', 'KG', 'GRAM'], HERBICIDE: SPRAY, SEED: ['PACKET', 'KG', 'BAG'], EQUIPMENT: ['PIECE', 'KG', 'PACKET'], OTHER: ['PIECE', 'KG', 'PACKET'] };
const GAP = 12;

/** A big picture to tap. */
function Tile({ picture, label, sub, subColor = C.soft, on, onPress, wide }) {
  const theme = useTheme();
  const width = (usePageWidth() - 40 - GAP) / 2;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={sub ? `${label}, ${sub}` : label}
      accessibilityState={{ checked: Boolean(on) }}
      aria-checked={Boolean(on)}
      onPress={onPress}
      style={({ pressed }) => [own.tile, wide ? own.wide : { width }, { borderColor: on || pressed ? theme.primary : C.line, transform: [{ scale: pressed ? 0.97 : 1 }] }]}
    >
      {picture}
      <View style={wide ? { flex: 1 } : { alignItems: 'center' }}>
        <T weight="semi" size={wide ? 21 : 17} numberOfLines={2} style={{ textAlign: wide ? 'left' : 'center', lineHeight: wide ? 28 : 22 }}>{label}</T>
        {sub ? <T size={wide ? 17 : 14} weight="semi" color={subColor} numberOfLines={1}>{sub}</T> : null}
      </View>
      {on ? <View style={[own.tick, { backgroundColor: theme.primary }]}><Icon name="check" size={18} color={C.white} weight={3.4} /></View> : null}
    </Pressable>
  );
}
const Tiles = ({ label, children }) => <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: GAP }}>{children}</View>;

function Round({ sign, label, onPress }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [own.round, { backgroundColor: theme.primary, transform: [{ scale: pressed ? 0.93 : 1 }] }]}>
      {sign === 'plus' ? <Icon name="plus" size={32} color={C.white} weight={3} /> : <View style={{ width: 24, height: 4, borderRadius: 2, backgroundColor: C.white }} />}
    </Pressable>
  );
}

const Edit = ({ label, onPress }) => {
  const { t } = useI18n();
  const theme = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={`${t('edit')}: ${label}`} onPress={onPress} style={own.edit}><T weight="semi" size={16} color={theme.primary}>{t('edit')}</T></Pressable>;
};

/** The farm of one product. A tap changes it. */
function FarmStrip({ item, onPress }) {
  const { t } = useI18n();
  const theme = useTheme();
  const label = useFarmLabel()(toSave(item));
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${t('whichFarm')} ${item.productName}: ${label}`} onPress={onPress} style={[own.strip, { borderColor: item.farm ? theme.bg : theme.primary, backgroundColor: theme.bg }]}>
      {item.farm ? <FarmPicture farmKey={item.farm} size={30} /> : null}
      <T weight="semi" size={16} style={{ flex: 1, lineHeight: 22 }} numberOfLines={2}>{item.farm ? label : t('whichFarm')}</T>
      <T weight="semi" size={16} color={theme.primary}>{t(item.farm ? 'changeFarm' : 'chooseFarm')}</T>
    </Pressable>
  );
}

/** One product of the bill as a row with its picture. */
function ProductRow({ item, size = 56, farm }) {
  const { t } = useI18n();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <ProductPicture category={item.category} size={size} />
      <View style={{ flex: 1 }}>
        <T weight="semi" size={18} style={{ lineHeight: 24 }}>{item.productName}</T>
        <T size={15} color={C.soft} style={{ lineHeight: 21 }}>{`${item.quantity} ${t(item.unit)} × ${formatRupees(toPaise(item.price) ?? 0)}`}</T>
        {farm ? <T size={15} weight="semi" style={{ lineHeight: 21 }}>{farm}</T> : null}
      </View>
      <Money paise={amountOf(item)} size={19} />
    </View>
  );
}

export function BillSteps({ shopId: firstShop, farmId: firstFarm, onSave }) {
  const { t, language } = useI18n();
  const lists = useStore((s) => s.lists);
  const { shopList, bills } = useLedger();
  const known = useKnownProducts();
  const farms = useFarmOptions();
  const farmLabel = useFarmLabel();
  const farmName = useFarmName();
  const givenLabel = useGivenLabel();
  // The pages opened so far. The last one is showing, and Back returns to the one before.
  const [trail, setTrail] = useState([firstShop ? 'kind' : 'shop']);
  const step = trail.at(-1);
  const opened = useRef(0);

  const [shopId, setShopId] = useState(firstShop ?? null);
  const [purchaseDate, setDate] = useState(todayIST());
  const [items, setItems] = useState([]);
  // With one farm there is nothing to ask: everything goes to it.
  const startFarm = firstFarm ?? (farms.length === 1 ? farms[0].id : null);
  const [draft, setDraft] = useState({ ...BLANK, farm: startFarm }); // the product being added or changed; `index` when changed
  const [pay, setPay] = useState(null);
  const [paid, setPaid] = useState('');
  const [forFarms, setForFarms] = useState([]); // whose part a payment of some money is for
  const [method, setMethod] = useState(null);
  const [billNumber, setBillNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [photo, setPhoto] = useState(null);
  const [extras, setExtras] = useState(false);
  const [allUnits, setAllUnits] = useState(false);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const totalPaise = items.reduce((sum, item) => sum + amountOf(item), 0);
  const paidPaise = pay === 'full' ? totalPaise : pay === 'some' ? toPaise(paid) ?? 0 : 0;
  const shop = shopList.find((s) => s.id === shopId);
  const { parts } = farmParts({ items: items.map((i) => ({ ...toSave(i), amountPaise: amountOf(i) })), payments: [] });
  const paidFor = pay === 'some' && parts.length > 1 ? forFarms.filter((key) => parts.some((p) => p.key === key)) : [];
  const { used, extraPaise } = payInOrder(parts, paidFor, paidPaise);
  const chooseFarms = (keys) => { setErrors({}); setForFarms(keys); };

  const show = (change) => { setErrors({}); setTrail(change); };
  const open = (next) => show((all) => [...all, next]);
  /** Goes on to `next`, or straight back to the last page when the farmer came from there to change something. */
  const finish = (next) => show((all) => (all.includes('check') ? all.slice(0, all.indexOf('check') + 1) : [...all, next]));
  /** Ignores a second tap that lands on the next page by accident. */
  const tap = (action) => () => { if (Date.now() - opened.current > 300) action(); };
  const change = (part) => { setErrors({}); setDraft((d) => ({ ...d, ...part })); };

  const unsaved = items.length > 0;
  const back = useCallback(() => {
    setErrors({});
    if (trail.length > 1) setTrail(trail.slice(0, -1));
    else if (unsaved) setTrail([...trail, 'leave']);
    else goBack();
  }, [trail, unsaved]);

  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'android') return undefined;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => listener.remove();
  }, [back]));

  useEffect(() => {
    opened.current = Date.now();
    setAllUnits(false);
    if (Platform.OS !== 'web') AccessibilityInfo.announceForAccessibility(t(TITLE[step]));
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  // Coming back from "New shop": choose the shop that was just added. One added earlier, from the Shops page, does not count.
  const newShopId = useStore((s) => s.newShopId);
  const started = useRef(false);
  useEffect(() => {
    if (newShopId && started.current) {
      setShopId(newShopId);
      finish(items.length ? 'basket' : 'kind');
    }
    started.current = true;
    if (newShopId) useStore.setState({ newShopId: null });
  }, [newShopId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Coming back from "Add farm": the product goes to the farm that was just added.
  const newFarmId = useStore((s) => s.newFarmId);
  const waiting = useRef(false);
  useEffect(() => {
    if (newFarmId && waiting.current && step === 'farm') keepItem({ ...draft, farm: newFarmId });
    waiting.current = true;
    if (newFarmId) useStore.setState({ newFarmId: null });
  }, [newFarmId]); // eslint-disable-line react-hooks/exhaustive-deps

  function begin(part) {
    const last = items.at(-1)?.farm; // most bills are for one farm, so keep the last choice
    setDraft({ ...BLANK, farm: last && last !== SPLIT ? last : startFarm, ...part });
  }
  function keepItem(item) {
    const { index, ...rest } = item;
    setItems(index === undefined ? [...items, rest] : items.map((old, i) => (i === index ? rest : old)));
    show((all) => {
      const at = all.lastIndexOf('basket');
      return at >= 0 ? all.slice(0, at + 1) : [...all.filter((s) => s === 'shop'), 'basket'];
    });
  }
  function doneName(name = draft.productName) {
    if (!name.trim()) return setErrors({ productName: 'required' });
    const before = known.find((k) => k.productName.toLowerCase() === name.trim().toLowerCase());
    setDraft((d) => ({ ...d, productName: name.trim(), ...(before && !d.price && { unit: before.unit, price: before.price }) }));
    open('amount');
  }
  const askFarm = farms.length > 1;
  function doneAmount() {
    const { index: _index, ...item } = draft;
    const { errors: wrong } = check(itemSchema, toSave({ ...item, farm: null }));
    if (wrong) return setErrors(wrong);
    if (askFarm) open('farm');
    else keepItem(draft);
  }
  function doneFarm(choice) {
    if (!toShares(choice, Number(choice.quantity)).ok) return setErrors({ shares: 'splitMismatch' });
    keepItem(choice);
  }
  function remove(index) {
    const left = items.filter((_, i) => i !== index);
    setItems(left);
    if (left.length) return;
    begin({});
    show((all) => [...all.filter((s, i) => i === 0 && s === 'shop'), 'kind']);
  }
  function doneHow(way) {
    setMethod(way);
    if (pay === 'some') {
      const amount = toPaise(paid) ?? 0;
      if (amount <= 0) return setErrors({ paid: 'badAmount' });
      if (amount > totalPaise) return setErrors({ paid: 'moreThanDue' });
      if (paidFor.length && extraPaise) return setErrors({ paid: 'moreThanFarm' });
    }
    finish('check');
  }
  async function save() {
    setBusy(true);
    const result = await onSave({
      shopId, purchaseDate, billNumber, notes, items: items.map(toSave),
      payment: pay === 'later' ? null : { amountPaise: paidPaise, method: method ?? 'CASH', paidOn: purchaseDate, forFarms: used.map((u) => u.key) },
    }, photo);
    if (result?.errors) { setErrors(result.errors); setBusy(false); }
  }

  const footers = {
    name: <Button title={t('goOn')} onPress={tap(() => doneName())} />,
    amount: <Button title={t('goOn')} onPress={tap(doneAmount)} />,
    farm: draft.farm ? <Button title={t('goOn')} onPress={tap(() => doneFarm(draft))} /> : <Button kind="outline" title={t('skipFarm')} onPress={tap(() => doneFarm(draft))} />,
    basket: <Button title={t('thatIsAll')} onPress={tap(() => finish('pay'))} />,
    check: (
      <>
        {[...new Set(Object.entries(errors).map(([key, code]) => (key === 'shopId' ? 'invalidId' : code)))].map((code) => <ErrorText key={code} code={code} />)}
        <Button title={t('saveBill')} onPress={tap(save)} busy={busy} />
      </>
    ),
  };

  const views = {
    shop: () => {
      const last = (id) => { const at = bills.findIndex((b) => b.shopId === id); return at < 0 ? Infinity : at; };
      const choices = shopList.filter((s) => !s.archivedAt).sort((a, b) => last(a.id) - last(b.id) || 0); // the last used shop first
      return (
        <Tiles label={t('whichShop')}>
          {choices.map((s) => (
            <Tile key={s.id} picture={<ShopPicture id={s.id} size={104} />} label={s.name} sub={s.remainingPaise ? t('amountLeft', { amount: formatRupees(s.remainingPaise) }) : null} subColor={C.due} on={s.id === shopId} onPress={tap(() => { setShopId(s.id); finish(items.length ? 'basket' : 'kind'); })} />
          ))}
          <NewTile label={t('newShop')} onPress={tap(() => router.push('/shop/edit'))} />
        </Tiles>
      );
    },

    kind: () => {
      const used = known.filter((k) => !items.some((i) => i.productName === k.productName)).slice(0, 4);
      return (
        <>
          {used.length ? (
            <View style={{ gap: 12 }}>
              <Heading>{t('usedBefore')}</Heading>
              <Tiles label={t('usedBefore')}>
                {used.map((k) => <Tile key={k.productName} picture={<ProductPicture category={k.category} size={72} />} label={k.productName} onPress={tap(() => { begin(k); open('amount'); })} />)}
              </Tiles>
            </View>
          ) : null}
          <View style={{ gap: 12 }}>
            {used.length ? <Heading>{t('somethingNew')}</Heading> : null}
            <Tiles label={t('whatBought')}>
              {CATEGORIES.map((category) => (
                <Tile
                  key={category}
                  picture={<ProductPicture category={category} size={96} />}
                  label={t(category)}
                  on={draft.category === category}
                  onPress={tap(() => { if (draft.index !== undefined) change({ category }); else if (draft.category !== category || known.some((k) => k.productName === draft.productName)) begin({ category, unit: USUAL[category][0] }); open('name'); })}
                />
              ))}
            </Tiles>
          </View>
        </>
      );
    },

    name: () => {
      const typed = draft.productName.trim().toLowerCase();
      const mine = known.filter((k) => k.category === draft.category).map((k) => k.productName);
      const common = lists.filter((i) => i.category === draft.category && !i.hiddenAt).map((i) => itemName(i, language));
      const names = [...new Set([...mine, ...common])].filter((n) => !typed || n.toLowerCase().includes(typed)).slice(0, 8);
      return (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <ProductPicture category={draft.category} size={104} />
            <T display size={24} style={{ flex: 1 }}>{t(draft.category)}</T>
            {draft.index !== undefined ? <Edit label={t(draft.category)} onPress={tap(() => open('kind'))} /> : null}
          </View>
          <Field label={t('productName')} hint={t('nameHint')} value={draft.productName} onChangeText={(productName) => change({ productName })} error={errors.productName} autoFocus={!names.length} returnKeyType="next" onSubmitEditing={() => doneName()} />
          {names.length ? (
            <View style={{ gap: 10 }}>
              <T weight="semi" size={16}>{t('commonNames')}</T>
              <Choices label={t('commonNames')} value={null} onChange={(name) => tap(() => doneName(name))()} options={names.map((n) => ({ value: n, label: n }))} />
            </View>
          ) : null}
        </>
      );
    },

    amount: () => {
      const before = known.find((k) => k.productName === draft.productName);
      const count = Number(draft.quantity) || 0;
      const by = (n) => change({ quantity: String(Math.round(Math.max(n < 0 ? Math.min(count, 1) : 0, count + n) * 1000) / 1000) });
      return (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <ProductPicture category={draft.category} size={80} />
            <T display size={24} style={{ flex: 1 }}>{draft.productName}</T>
            <Edit label={t('productName')} onPress={tap(() => open('name'))} />
          </View>
          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
              <Round sign="minus" label={t('less')} onPress={() => by(-1)} />
              <Field style={{ flex: 1 }} label={t('quantity')} value={draft.quantity} onChangeText={(quantity) => change({ quantity })} keyboardType="decimal-pad" selectTextOnFocus big />
              <Round sign="plus" label={t('more')} onPress={() => by(1)} />
            </View>
            <ErrorText code={errors.quantity} />
            <Choices
              label={t('unit')}
              value={draft.unit}
              onChange={(unit) => (unit === 'OTHER' ? setAllUnits(true) : change({ unit }))}
              options={[...(allUnits ? UNITS : [...new Set([...USUAL[draft.category], draft.unit])]).map((u) => ({ value: u, label: t(u) })), ...(allUnits ? [] : [{ value: 'OTHER', label: t('OTHER') }])]}
            />
          </View>
          <Field label={`${t('pricePerUnit')} (${t(draft.unit)})`} accessibilityLabel={t('pricePerUnit')} prefix="₹" value={draft.price} onChangeText={(price) => change({ price })} error={errors.pricePaise} onSubmitEditing={doneAmount} hint={before ? t('lastPrice', { amount: formatRupees(toPaise(before.price)) }) : null} keyboardType="decimal-pad" big />
          {amountOf(draft) ? (
            <View style={own.sum}>
              <T size={17} color={C.soft}>{`${draft.quantity} ${t(draft.unit)} × ${formatRupees(toPaise(draft.price))}`}</T>
              <BigMoney paise={amountOf(draft)} size={38} />
            </View>
          ) : null}
        </>
      );
    },

    farm: () => (
      <>
        <Tiles label={t('whichFarm')}>
          {farms.map((f) => <Tile key={f.id} picture={<CropMeter crop={f.crop} ratio={1} width={78} />} label={f.name} on={draft.farm === f.id} onPress={tap(() => { setDraft({ ...draft, farm: f.id }); doneFarm({ ...draft, farm: f.id }); })} />)}
          {askFarm ? (
            <>
              <Tile picture={<FarmsPicture kind="all" size={100} />} label={t('sharedAll')} on={draft.farm === SHARED} onPress={tap(() => doneFarm({ ...draft, farm: SHARED }))} />
              <Tile picture={<FarmsPicture kind="split" size={100} />} label={t('split')} on={draft.farm === SPLIT} onPress={() => change({ farm: SPLIT })} />
            </>
          ) : null}
          <NewTile label={t('addFarm')} onPress={tap(() => router.push('/farm/edit'))} />
        </Tiles>
        {draft.farm === SPLIT ? <SplitFields value={{ farm: SPLIT, split: draft.split }} onChange={({ split }) => change({ split })} quantity={Number(draft.quantity) || 0} unit={t(draft.unit)} /> : null}
        <ErrorText code={errors.shares} />
      </>
    ),

    basket: () => (
      <>
        <View style={{ gap: 12 }}>
          {items.map((item, index) => (
            <View key={index} style={own.card}>
              <ProductRow item={item} />
              <FarmStrip item={item} onPress={tap(() => { setDraft({ ...item, index }); open('farm'); })} />
              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
                <Pressable accessibilityRole="button" accessibilityLabel={`${t('removeProduct')}: ${item.productName}`} onPress={tap(() => remove(index))} style={own.edit}><T weight="semi" size={16} color={C.due}>{t('removeProduct')}</T></Pressable>
                <Edit label={item.productName} onPress={tap(() => { setDraft({ ...item, index }); open('amount'); })} />
              </View>
            </View>
          ))}
        </View>
        <View style={styles.between}><T weight="semi" size={19}>{t('total')}</T><Money paise={totalPaise} size={28} /></View>
        {parts.length > 1 ? <View style={{ gap: 4 }}>{parts.map((p) => <View key={p.key} style={styles.between}><T style={{ flex: 1 }}>{farmName(p.key)}</T><Money paise={p.costPaise} size={18} /></View>)}</View> : null}
        <Button kind="outline" icon="plus" title={t('addProduct')} onPress={tap(() => { begin({}); open('kind'); })} />
      </>
    ),

    pay: () => (
      <View accessibilityRole="radiogroup" accessibilityLabel={t('howPaid')} style={{ gap: GAP }}>
        <Tile wide picture={<PayPicture kind="full" size={104} />} label={t('payFull')} sub={formatRupees(totalPaise)} subColor={C.paid} on={pay === 'full'} onPress={tap(() => { setPay('full'); open('how'); })} />
        <Tile wide picture={<PayPicture kind="some" size={104} />} label={t('paySome')} on={pay === 'some'} onPress={tap(() => { setPay('some'); open('how'); })} />
        <Tile wide picture={<PayPicture kind="later" size={104} />} label={t('payLater')} on={pay === 'later'} onPress={tap(() => { setPay('later'); finish('check'); })} />
      </View>
    ),

    how: () => (
      <>
        {pay === 'some' && parts.length > 1 ? <PayForFarms parts={parts} value={paidFor} onChange={chooseFarms} amount={paid} onAmount={(v) => { setErrors({}); setPaid(v); }} most={totalPaise} /> : null}
        {pay === 'some' ? <Field label={t('amountPaid')} hint={`${t('total')}: ${formatRupees(totalPaise)}`} prefix="₹" value={paid} onChangeText={(v) => { setErrors({}); setPaid(v); }} keyboardType="decimal-pad" error={errors.paid} autoFocus={!paid && parts.length < 2} big /> : null}
        {pay === 'some' && parts.length > 1 && paidPaise <= totalPaise ? <PaySplit parts={parts} value={paidFor} onChange={chooseFarms} amountPaise={paidPaise} /> : null}
        <View style={{ gap: 10 }}>
          {pay === 'some' ? <T weight="semi" size={16}>{t('paidBy')}</T> : null}
          <Tiles label={t('paidBy')}>
            {METHODS.map((m) => <Tile key={m} picture={<PayPicture kind={m} size={88} />} label={t(m === 'OTHER' ? 'method_OTHER' : m)} on={method === m} onPress={tap(() => doneHow(m))} />)}
          </Tiles>
        </View>
      </>
    ),

    check: () => {
      const left = totalPaise - paidPaise;
      const status = left <= 0 ? 'PAID' : paidPaise ? 'PARTIAL' : 'UNPAID';
      return (
        <>
          <View style={[own.slip, { backgroundColor: PAPER[status] }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <ShopPicture id={shopId ?? ''} size={56} />
              <T display size={22} style={{ flex: 1 }}>{shop?.name}</T>
              <Edit label={t('stepShop')} onPress={tap(() => open('shop'))} />
            </View>
            <View style={own.tear} />
            <View style={styles.between}><T weight="semi" color={C.soft}>{t('stepProducts')}</T><Edit label={t('stepProducts')} onPress={tap(() => open('basket'))} /></View>
            <View style={{ gap: 10, paddingBottom: 6 }}>{items.map((item, i) => <ProductRow key={i} item={item} size={44} farm={farms.length ? farmLabel(toSave(item)) : null} />)}</View>
            <View style={own.tear} />
            <View style={styles.between}><T weight="semi" color={C.soft}>{t('stepPay')}</T><Edit label={t('stepPay')} onPress={tap(() => open('pay'))} /></View>
            <View style={styles.between}><T weight="semi" size={18}>{t('total')}</T><Money paise={totalPaise} size={24} /></View>
            {paidPaise ? <View style={styles.between}><T size={17}>{`${t('paid')} (${t(method === 'OTHER' ? 'method_OTHER' : method ?? 'CASH')})`}</T><Money paise={paidPaise} size={20} color={C.paid} /></View> : null}
            {used.length ? <T size={15} color={C.soft}>{t('paidFor', { farms: givenLabel(used) })}</T> : null}
            <View style={styles.between}><T weight="bold" size={18}>{t('left')}</T><Money paise={Math.max(0, left)} size={26} color={left > 0 ? C.due : C.paid} /></View>
          </View>
          <DateField label={t('whenBought')} value={purchaseDate} onChange={(d) => { setErrors({}); setDate(d); }} />
          {extras ? (
            <View style={{ gap: 16 }}>
              <View style={{ gap: 6 }}><T weight="semi" size={16}>{t('billPhoto')}</T><BillFilePicker onPick={setPhoto} picked={photo} /></View>
              <Field label={t('billNumber')} value={billNumber} onChangeText={setBillNumber} error={errors.billNumber} />
              <Field label={t('notes')} value={notes} onChangeText={setNotes} error={errors.notes} multiline />
            </View>
          ) : <Button kind="outline" icon="camera" title={t('extras')} onPress={() => setExtras(true)} />}
        </>
      );
    },

    leave: () => (
      <>
        <T size={18}>{t('leaveBillText')}</T>
        <View style={{ gap: 12 }}>{items.map((item, i) => <ProductRow key={i} item={item} />)}</View>
        <View style={{ gap: 12 }}>
          <Button title={t('keepAdding')} onPress={tap(back)} />
          <Button kind="danger" title={t('leaveNow')} onPress={tap(() => goBack())} />
        </View>
      </>
    ),
  };

  return (
    <>
      {/* A swipe would close the whole bill, so it only works before anything is entered. */}
      <Stack.Screen options={{ gestureEnabled: trail.length === 1 && !unsaved }} />
      <Page title={t(TITLE[step])} onBack={back} part={step} footer={footers[step]} track={<Track labels={['stepShop', 'stepProducts', 'stepPay', 'stepCheck'].map((k) => t(k))} at={PLACE[step === 'leave' ? trail.at(-2) : step]} />}>
        {views[step]()}
      </Page>
    </>
  );
}

function NewTile({ label, onPress }) {
  const width = (usePageWidth() - 40 - GAP) / 2;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[own.tile, { width, borderStyle: 'dashed', borderColor: C.ink, backgroundColor: 'transparent', justifyContent: 'center', minHeight: 156 }]}>
      <Icon name="plus" size={40} weight={3} />
      <T weight="semi" size={17} style={{ textAlign: 'center' }}>{label}</T>
    </Pressable>
  );
}

const own = StyleSheet.create({
  tile: { backgroundColor: C.white, borderRadius: 16, borderWidth: 2.5, paddingVertical: 12, paddingHorizontal: 8, alignItems: 'center', gap: 6 },
  wide: { flexDirection: 'row', paddingHorizontal: 16, gap: 18 },
  tick: { position: 'absolute', top: 8, right: 8, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  round: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  edit: { minHeight: 44, minWidth: 56, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  strip: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, marginTop: 10, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 10, borderWidth: 2 },
  sum: { borderTopWidth: 2, borderStyle: 'dashed', borderColor: C.line, paddingTop: 12, alignItems: 'flex-end' },
  card: { backgroundColor: C.white, borderRadius: 14, padding: 12, paddingBottom: 4 },
  slip: { borderRadius: 4, padding: 16, gap: 8 },
  tear: { borderTopWidth: 2, borderStyle: 'dashed', borderColor: '#15301E55' },
});
