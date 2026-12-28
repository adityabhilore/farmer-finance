import { Pressable, StyleSheet, View } from 'react-native';
import { formatRupees, NO_FARM, payInOrder, SHARED, splitIsRight, toPaise } from '@hishob/shared';
import { useLedger } from '../store/store';
import { useI18n } from '../i18n';
import { C } from '../theme';
import { CropMeter } from './crops';
import { Icon } from './icons';
import { FarmsPicture } from './pictures';
import { Choices, ErrorText, Field, StatusTag, T, useTheme } from './kit';

export const SPLIT = 'SPLIT';
export const NO_CHOICE = { farm: null, split: {} };

/** Saved product -> what the form shows. */
export function choiceOf({ shares = [], isShared }) {
  if (isShared) return { farm: SHARED, split: {} };
  if (!shares.length) return NO_CHOICE;
  if (shares.length === 1) return { farm: shares[0].farmId, split: {} };
  return { farm: SPLIT, split: Object.fromEntries(shares.map((s) => [s.farmId, String(s.quantity)])) };
}

/** What the form shows -> what is saved. `ok` is false while a split does not add up. */
export function toShares({ farm, split }, quantity) {
  if (farm === SHARED) return { shares: [], isShared: true, ok: true };
  if (!farm || !(quantity > 0)) return { shares: [], isShared: false, ok: farm !== SPLIT };
  if (farm !== SPLIT) return { shares: [{ farmId: farm, quantity }], isShared: false, ok: true };
  const shares = Object.entries(split).map(([farmId, text]) => ({ farmId, quantity: Number(text) || 0 })).filter((s) => s.quantity > 0);
  return { shares, isShared: false, ok: shares.length > 0 && splitIsRight({ shares, isShared: false }, quantity) };
}

/** Farms that can be picked: those in use now, plus any already chosen on this product. */
export function useFarmOptions(...choices) {
  const { farms } = useLedger();
  const used = new Set(choices.flatMap((c) => [c.farm, ...Object.keys(c.split)]));
  return farms.filter((f) => !f.archivedAt || used.has(f.id));
}

/** One quantity box for each farm, and how much is still to divide. */
export function SplitFields({ value, onChange, quantity, unit }) {
  const { t } = useI18n();
  const farms = useFarmOptions(value);
  const given = farms.reduce((sum, f) => sum + (Number(value.split[f.id]) || 0), 0);
  const left = Math.round((quantity - given) * 1000) / 1000;
  return (
    <View style={{ gap: 10, paddingTop: 4 }}>
      {farms.map((f) => (
        <Field
          key={f.id}
          label={`${f.name} (${unit})`}
          value={value.split[f.id] ?? ''}
          onChangeText={(text) => onChange({ ...value, split: { ...value.split, [f.id]: text } })}
          keyboardType="decimal-pad"
        />
      ))}
      <T size={15} weight="semi" color={left === 0 ? C.paid : C.soft}>
        {left === 0 ? t('splitDone') : left > 0 ? t('splitLeft', { n: left, unit }) : t('splitOver', { n: -left, unit })}
      </T>
    </View>
  );
}

export function FarmChoice({ value, onChange, quantity, unit, error, label }) {
  const { t } = useI18n();
  const farms = useFarmOptions(value);
  const options = farms.map((f) => ({ value: f.id, label: f.name }));
  if (farms.length > 1) options.push({ value: SHARED, label: t('sharedAll') }, { value: SPLIT, label: t('split') });
  return (
    <View style={{ gap: 8 }}>
      <T weight="semi" size={16}>{label ?? t('whichFarm')}</T>
      <Choices
        label={label ?? t('whichFarm')}
        value={value.farm}
        options={options}
        onChange={(farm) => onChange({ ...value, farm: farm === value.farm ? null : farm })}
      />
      {value.farm === SPLIT ? <SplitFields value={value} onChange={onChange} quantity={quantity} unit={unit} /> : null}
      <ErrorText code={error} />
    </View>
  );
}

/** The name of a farm, of all farms together, or of products without a farm. */
export function useFarmName() {
  const { t } = useI18n();
  const { farms } = useLedger();
  return (key) => (key === SHARED ? t('sharedAll') : key === NO_FARM ? t('noFarm') : farms.find((f) => f.id === key)?.name ?? '');
}
export function FarmPicture({ farmKey, size }) {
  const { farms } = useLedger();
  const farm = farms.find((f) => f.id === farmKey);
  if (farm) return <CropMeter crop={farm.crop} ratio={1} width={size} />;
  if (farmKey === SHARED || farmKey === SPLIT) return <FarmsPicture kind={farmKey === SPLIT ? 'split' : 'all'} size={size * 1.2} />;
  return <T weight="bold" size={size * 0.8} color={C.soft} style={{ width: size, textAlign: 'center' }}>?</T>;
}

/** The parts of a bill by farm, each with what is left to pay. With `onChange` the farmer picks the ones a payment is for, in the order they are paid. */
export function FarmParts({ parts, value, onChange, error }) {
  const { t } = useI18n();
  const theme = useTheme();
  const name = useFarmName();
  return (
    <View style={{ gap: 8 }}>
      {parts.map(({ key, costPaise, paidPaise, leftPaise }) => {
        const on = Boolean(value?.includes(key));
        const inside = (
          <>
            <View style={{ width: 44, alignItems: 'center' }}><FarmPicture farmKey={key} size={38} /></View>
            <View style={own.words}>
              <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 110 }}>
                <T weight="semi" size={18}>{name(key)}</T>
                {paidPaise && leftPaise ? <T size={14} color={C.soft}>{t('partPaid', { amount: formatRupees(paidPaise) })}</T> : null}
              </View>
              {leftPaise ? <T weight="semi" size={18} color={C.due}>{t('amountLeft', { amount: formatRupees(leftPaise) })}</T> : <><T size={16} color={C.soft}>{formatRupees(costPaise)}</T><StatusTag status="PAID" size={16} /></>}
            </View>
            {onChange && leftPaise ? <View style={[own.box, on && { backgroundColor: theme.primary, borderColor: theme.primary }]}>{!on ? null : value.length > 1 ? <T weight="bold" size={17} color={C.white} style={{ lineHeight: 22 }}>{value.indexOf(key) + 1}</T> : <Icon name="check" size={18} color={C.white} weight={3.4} />}</View> : null}
          </>
        );
        return onChange && leftPaise ? (
          <Pressable
            key={key} accessibilityRole="checkbox" aria-checked={on} accessibilityState={{ checked: on }} accessibilityLabel={`${name(key)}, ${t('amountLeft', { amount: formatRupees(leftPaise) })}`}
            onPress={() => onChange(on ? value.filter((k) => k !== key) : [...value, key])}
            style={[own.part, { borderColor: on ? theme.primary : C.line }]}
          >
            {inside}
          </Pressable>
        ) : <View key={key} style={[own.part, own.still]}>{inside}</View>;
      })}
      <ErrorText code={error} />
    </View>
  );
}
const owed = (parts, keys) => parts.filter((p) => keys.includes(p.key)).reduce((sum, p) => sum + p.leftPaise, 0);

/** Picking farms for a new payment fills in the amount, unless the farmer typed another one. */
export function PayForFarms({ parts, value, onChange, amount, onAmount, most }) {
  const { t } = useI18n();
  const wanted = (keys) => Math.min(owed(parts, keys), most);
  function pick(keys) {
    const typed = toPaise(amount) ?? 0;
    if (!typed || typed === wanted(value)) onAmount(keys.length ? formatRupees(wanted(keys), { symbol: false }).replace(/,/g, '') : '');
    onChange(keys);
  }
  return (
    <View style={{ gap: 8 }}>
      <T weight="semi" size={18}>{t('payForFarm')}</T>
      <T size={15} color={C.soft}>{t('payForFarmHint')}</T>
      <FarmParts parts={parts} value={value} onChange={pick} />
    </View>
  );
}

/** Which farm gets how much of a payment, shown before it is saved. Asks when money is over and more than one farm could get it. */
export function PaySplit({ parts, value, onChange, amountPaise }) {
  const { t } = useI18n();
  const name = useFarmName();
  const { used, extraPaise } = payInOrder(parts, value, amountPaise);
  if (!amountPaise || !value.length || (value.length === 1 && used.length === 1 && !extraPaise)) return null;
  const others = parts.filter((p) => p.leftPaise && !value.includes(p.key));
  if (extraPaise && !others.length) return null; // more than the whole bill
  return (
    <View accessibilityLiveRegion="polite" style={own.split}>
      <T weight="semi" size={17}>{t('payDivided', { amount: formatRupees(amountPaise) })}</T>
      {used.map((u) => {
        const leftPaise = parts.find((p) => p.key === u.key).leftPaise - u.amountPaise;
        return (
          <View key={u.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 34, alignItems: 'center' }}><FarmPicture farmKey={u.key} size={28} /></View>
            <View style={{ flex: 1 }}>
              <T weight="semi" size={17}>{name(u.key)}</T>
              {leftPaise ? <T size={15} color={C.due}>{t('amountLeft', { amount: formatRupees(leftPaise) })}</T> : <StatusTag status="PAID" size={15} />}
            </View>
            <T weight="semi" size={19} color={C.paid}>{formatRupees(u.amountPaise)}</T>
          </View>
        );
      })}
      {extraPaise ? (
        <View style={{ gap: 8, paddingTop: 4 }}>
          <T weight="semi" size={17} color={C.due}>{t('extraMoney', { amount: formatRupees(extraPaise) })}</T>
          <Choices label={t('extraMoney', { amount: formatRupees(extraPaise) })} value={null} onChange={(key) => onChange([...value, key])} options={others.map((p) => ({ value: p.key, label: name(p.key) }))} />
        </View>
      ) : null}
    </View>
  );
}

/** "Onion ₹720, Grapes ₹280" for the money a payment gave to each farm. Only the name when one farm got it all. */
export function useGivenLabel() {
  const name = useFarmName();
  return (used) => used.map((u) => (used.length > 1 ? `${name(u.key)} ${formatRupees(u.amountPaise)}` : name(u.key))).join(', ');
}

const own = StyleSheet.create({
  part: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 14, borderWidth: 2.5, borderColor: C.line, backgroundColor: C.white },
  still: { borderColor: C.white },
  split: { gap: 10, padding: 14, borderRadius: 14, backgroundColor: C.white },
  words: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10 }, // a long name on a small phone puts the amount below it
  box: { width: 28, height: 28, borderRadius: 8, borderWidth: 2.5, borderColor: C.soft, alignItems: 'center', justifyContent: 'center' },
});

/** "Grapes 4, Onion 2", "All farms" or "No farm chosen". */
export function useFarmLabel() {
  const { t } = useI18n();
  const name = useFarmName();
  return ({ shares = [], isShared }) =>
    isShared ? t('sharedAll')
      : !shares.length ? t('noFarm')
        : shares.length === 1 ? name(shares[0].farmId)
          : shares.map((s) => `${name(s.farmId)} ${s.quantity}`).join(', ');
}
