import { View } from 'react-native';
import { SHARED, splitIsRight } from '@hishob/shared';
import { useLedger } from '../store/store';
import { useI18n } from '../i18n';
import { C } from '../theme';
import { Choices, ErrorText, Field, T } from './kit';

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

/** "Grapes 4, Onion 2", "All farms" or "No farm chosen". */
export function useFarmLabel() {
  const { t } = useI18n();
  const { farms } = useLedger();
  const name = (id) => farms.find((f) => f.id === id)?.name ?? '';
  return ({ shares = [], isShared }) =>
    isShared ? t('sharedAll')
      : !shares.length ? t('noFarm')
        : shares.length === 1 ? name(shares[0].farmId)
          : shares.map((s) => `${name(s.farmId)} ${s.quantity}`).join(', ');
}
