import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { formatRupees } from '@hishob/shared';
import { useI18n } from '../i18n';
import { C } from '../theme';
import { useKnownProducts } from './billItems';
import { Dot, Icon } from './icons';
import { Button, Heading, Money, styles, T, useTheme } from './kit';
import { ProductPicture } from './pictures';

/** Twelve months side by side. series: [{ key, label, color }]. Tapping a month shows its amounts. */
export function YearChart({ months, series }) {
  const { t, monthShort, monthLong } = useI18n();
  const [selected, setSelected] = useState(null);
  const top = Math.max(1, ...months.flatMap((m) => series.map((s) => m[s.key])));
  const height = 150;
  const chosen = selected && months[selected - 1];
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 18, flexWrap: 'wrap' }}>
        {series.map((s) => (
          <View key={s.key} style={{ flexDirection: 'row', gap: 7, alignItems: 'center' }}>
            {series.length > 1 ? <Dot color={s.color} /> : null}
            {series.length > 1 || chosen ? <T size={15}>{s.label}</T> : null}
            {chosen ? <Money paise={chosen[s.key]} size={16} /> : null}
          </View>
        ))}
      </View>
      <T size={14} color={C.soft}>{chosen ? monthLong(selected) : t('tapMonth')}</T>
      <View style={{ flexDirection: 'row' }}>
        {months.map((m) => (
          <Pressable
            key={m.month}
            accessibilityRole="button"
            accessibilityLabel={[monthLong(m.month), ...series.map((s) => `${s.label} ${formatRupees(m[s.key])}`)].join(', ')}
            onPress={() => setSelected(selected === m.month ? null : m.month)}
            onHoverIn={() => setSelected(m.month)}
            style={{ flex: 1, alignItems: 'center', backgroundColor: selected === m.month ? C.white : 'transparent', borderRadius: 6, paddingTop: 6 }}
          >
            <View style={{ height, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 2, alignSelf: 'stretch', paddingHorizontal: 2, borderBottomWidth: 1.5, borderBottomColor: C.soft }}>
              {series.map((s) => (
                <View key={s.key} style={{ flex: 1, maxWidth: series.length > 1 ? 12 : 18, height: m[s.key] ? Math.max(3, (m[s.key] / top) * height) : 0, backgroundColor: s.color, borderTopLeftRadius: 4, borderTopRightRadius: 4 }} />
              ))}
            </View>
            <T size={11} color={C.soft} numberOfLines={1} style={{ marginTop: 3 }}>{monthShort(m.month)}</T>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/**
 * Amounts from largest to smallest, each with a picture and a bar that shows its part of the total.
 * Rows open something when onPress is given. `color` gives a row its own colour, such as its crop.
 */
export function SpendList({ title, rows, total, name = (r) => r.label, picture, color, onPress }) {
  const { t } = useI18n();
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const all = open || rows.length <= 6; // hiding a single row would not save any space
  return (
    <View style={{ gap: 14 }}>
      <Heading>{title}</Heading>
      {(all ? rows : rows.slice(0, 5)).map((r) => (
        <Pressable key={r.key} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} onPress={() => onPress(r)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 48, alignItems: 'center' }}>{picture(r)}</View>
          <View style={{ flex: 1, gap: 4 }}>
            <View style={[styles.between, { alignItems: 'flex-end' }]}>
              <T style={{ flex: 1, lineHeight: 23 }} numberOfLines={2}>{name(r)}</T>
              <Money paise={r.amountPaise} size={18} />
            </View>
            <View style={{ height: 12, borderRadius: 4, backgroundColor: color?.(r) ?? theme.chartBought, width: `${Math.max(1.5, (r.amountPaise / total) * 100)}%` }} />
          </View>
          {onPress ? <Icon name="next" size={16} color={C.soft} /> : null}
        </Pressable>
      ))}
      {!all ? <Button kind="quiet" title={t('showAll')} onPress={() => setOpen(true)} /> : null}
    </View>
  );
}

export const CategoryPicture = (r) => <ProductPicture category={r.key} size={46} />;
/** Report rows only carry the product's name, so its picture comes from the bills. */
export function useProductPicture() {
  const known = useKnownProducts();
  const kinds = new Map(known.map((k) => [k.productName.trim().toLowerCase(), k.category]));
  return (r) => <ProductPicture category={kinds.get(r.key)} size={46} />;
}
