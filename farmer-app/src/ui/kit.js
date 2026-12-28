import { createContext, useContext, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatRupees, todayIST } from '@hishob/shared';
import { C, CROP_THEMES, cropLook, F, PAPER, POLA } from '../theme';
import { useI18n } from '../i18n';
import { useStore } from '../store/store';
import { Icon } from './icons';
import { ProductPile } from './pictures';
import { Toran, usePageWidth, Zigzag } from './pola';

const PreviewCrop = createContext(null);
export const CropPreview = PreviewCrop.Provider; // lets registration show a look before it is saved
export function useTheme() {
  const preview = useContext(PreviewCrop);
  const saved = useStore((s) => s.user?.crop);
  const crop = preview ? cropLook(preview) : (CROP_THEMES[saved] ? saved : 'grape');
  return { crop, ...CROP_THEMES[crop] };
}

/** Goes to the previous page, or to `to` when this page was opened directly. */
export const goBack = (to = '/home') => (router.canGoBack() ? router.back() : router.replace(to));

/** Text. `display` is the sign-painter face used for headings and big amounts. */
export function T({ size = 17, weight = 'regular', display, color = C.ink, style, ...props }) {
  return (
    <Text
      {...props}
      style={[
        { fontFamily: display ? F.display : F[weight], fontSize: size, lineHeight: Math.round(size * (display ? 1.3 : 1.45)), color },
        style,
      ]}
    />
  );
}
export const Money = ({ paise, ...props }) => <T weight="bold" {...props}>{formatRupees(paise)}</T>;

/** The main amount of a page. Never cut: a long amount is written smaller. `taken` is the page width used by other things, `share` the number of amounts side by side. */
export function BigMoney({ paise, size, taken = 40, share = 1, ...props }) {
  const room = (usePageWidth() - taken) / share;
  const text = formatRupees(paise);
  const ems = [...text].reduce((sum, ch) => sum + (/[,.]/.test(ch) ? 0.3 : 0.62), 0);
  return <T display {...props} size={Math.min(size, Math.floor(room / ems))} numberOfLines={1} adjustsFontSizeToFit>{text}</T>;
}

export function Button({ title, onPress, kind = 'primary', icon, busy, style }) {
  const theme = useTheme();
  const look = {
    primary: { bg: POLA.sun, fg: C.ink, border: POLA.sun },
    outline: { bg: C.white, fg: theme.primary, border: theme.primary },
    danger: { bg: C.white, fg: C.due, border: C.due },
    quiet: { bg: 'transparent', fg: theme.primary, border: 'transparent' },
  }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy: Boolean(busy), disabled: Boolean(busy) }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: look.bg, borderColor: look.border, opacity: busy ? 0.6 : 1, transform: [{ translateY: pressed ? 2 : 0 }] },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={22} color={look.fg} weight={2.2} /> : null}
      <T weight="semi" size={18} color={look.fg} style={{ textAlign: 'center', flexShrink: 1 }}>{title}</T>
    </Pressable>
  );
}

export function IconButton({ name, label, onPress, color = C.ink, bg = C.white, size = 24 }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[styles.iconButton, { backgroundColor: bg }]}>
      <Icon name={name} size={size} color={color} weight={size > 24 ? 2 : 2.2} />
    </Pressable>
  );
}

export function ErrorText({ code }) {
  const { t } = useI18n();
  if (!code) return null;
  return (
    <View style={styles.errorRow} accessibilityRole="alert">
      <Icon name="warn" size={18} color={C.due} />
      <T size={15} weight="semi" color={C.due} style={{ flex: 1 }}>{t(code)}</T>
    </View>
  );
}

export function Field({ label, error, hint, prefix, style, multiline, inputRef, big, ...props }) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={[{ gap: 4 }, style]}>
      <T weight="semi" size={16}>{label}</T>
      <View style={[styles.input, { borderColor: error ? C.due : focused ? theme.primary : C.line, borderWidth: focused || error ? 2 : 1.5 }, big && { minHeight: 64 }]}>
        {prefix ? <T size={big ? 26 : 20} weight="semi" color={C.soft}>{prefix}</T> : null}
        <TextInput
          ref={inputRef}
          accessibilityLabel={label}
          placeholderTextColor="#6A7A6C"
          multiline={multiline}
          {...props}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[styles.inputText, multiline && { minHeight: 76, textAlignVertical: 'top', paddingTop: 10 }, big && { minHeight: 60, fontSize: 28 }, Platform.OS === 'web' && { outlineStyle: 'none' }]}
        />
      </View>
      {hint && !error ? <T size={14} color={C.soft}>{hint}</T> : null}
      <ErrorText code={error} />
    </View>
  );
}

/** One-tap choices. options: [{ value, label, icon? }] */
export function Choices({ options, value, onChange, label, scroll }) {
  const theme = useTheme();
  const chips = options.map((o) => {
    const on = o.value === value;
    return (
      <Pressable
        key={String(o.value)}
        accessibilityRole="radio"
        accessibilityState={{ checked: on }}
        aria-checked={on}
        onPress={() => onChange(o.value)}
        style={[styles.chip, { backgroundColor: on ? theme.primary : C.white, borderColor: on ? theme.primary : C.line }]}
      >
        {o.icon ? <Icon name={o.icon} size={22} color={on ? C.white : C.ink} /> : null}
        <T weight="semi" size={16} color={on ? C.white : C.ink}>{o.label}</T>
      </Pressable>
    );
  });
  const group = { accessibilityRole: 'radiogroup', accessibilityLabel: label };
  return scroll ? (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 20 }} style={{ flexGrow: 0 }} {...group}>
      {chips}
    </ScrollView>
  ) : (
    <View style={styles.wrap} {...group}>{chips}</View>
  );
}

const shift = (iso, days) => new Date(Date.parse(iso) + days * 86400000).toISOString().slice(0, 10);

/** Today, yesterday, or any earlier day from a month sheet. */
export function DateField({ label, value, onChange, error }) {
  const { t, date, monthLong } = useI18n();
  const theme = useTheme();
  const today = todayIST();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(value.slice(0, 7));
  const [y, m] = view.split('-').map(Number);
  const pick = value === today ? 'today' : value === shift(today, -1) ? 'yesterday' : 'other';
  const move = (by) => setView(new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7));
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const blanks = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  return (
    <View style={{ gap: 8 }}>
      <T weight="semi" size={16}>{label}</T>
      <Choices
        label={label}
        value={open ? 'other' : pick}
        onChange={(v) => {
          if (v === 'other') return setOpen(true);
          setOpen(false);
          onChange(v === 'today' ? today : shift(today, -1));
        }}
        options={[
          { value: 'today', label: t('today') },
          { value: 'yesterday', label: t('yesterday') },
          { value: 'other', label: pick === 'other' ? date(value) : t('otherDate') },
        ]}
      />
      {open ? (
        <View style={styles.calendar}>
          <View style={styles.between}>
            <IconButton name="back" label={t('previous')} onPress={() => move(-1)} />
            <T weight="bold" size={18}>{`${monthLong(m)} ${y}`}</T>
            <View style={{ opacity: view >= today.slice(0, 7) ? 0.25 : 1 }}>
              <IconButton name="next" label={t('next')} onPress={() => view < today.slice(0, 7) && move(1)} />
            </View>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {Array.from({ length: blanks }, (_, i) => <View key={`b${i}`} style={styles.day} />)}
            {Array.from({ length: days }, (_, i) => {
              const iso = `${view}-${String(i + 1).padStart(2, '0')}`;
              const on = iso === value;
              const future = iso > today;
              return (
                <Pressable
                  key={iso}
                  disabled={future}
                  accessibilityRole="button"
                  accessibilityLabel={date(iso)}
                  accessibilityState={{ selected: on, disabled: future }}
                  onPress={() => { onChange(iso); setOpen(false); }}
                  style={[styles.day, on && { backgroundColor: theme.primary, borderRadius: 24 }]}
                >
                  <T weight="semi" color={on ? C.white : future ? '#A9B5A9' : C.ink}>{i + 1}</T>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}
      <ErrorText code={error} />
    </View>
  );
}

/** `track` is a strip that takes the place of the zigzag edge, such as the steps of a new bill. */
export function Header({ title, right, onBack = () => goBack(), track }) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  return (
    <View>
      <View style={{ backgroundColor: POLA.blue, paddingTop: insets.top }}>
        <Toran />
        <View style={styles.header}>
          <IconButton name="back" label={t('back')} onPress={onBack} />
          <T display size={25} color={C.white} style={{ flex: 1 }} numberOfLines={2} accessibilityRole="header">{title}</T>
          {right}
        </View>
      </View>
      {track ?? <Zigzag color={POLA.blue} style={{ marginTop: -1 }} />}
    </View>
  );
}

/** A page with a back button, scrolling content and an optional bar that stays at the bottom. A new `part` starts at the top again. */
export function Page({ title, right, children, footer, onBack, track, part }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: theme.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title={title} right={right} onBack={onBack} track={track} />
      <ScrollView key={part} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingTop: 14, gap: 24, paddingBottom: 32 + (footer ? 0 : insets.bottom) }}>
        {children}
      </ScrollView>
      {footer ? <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}

export function Heading({ children, right }) {
  return (
    <View style={styles.between}>
      <T display size={21} accessibilityRole="header" style={{ flexShrink: 1 }}>{children}</T>
      {right}
    </View>
  );
}

export function StatusTag({ status, size = 14 }) {
  const { t } = useI18n();
  const color = status === 'PAID' ? C.paid : status === 'CANCELLED' ? C.soft : C.due;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      {status === 'PAID' ? <Icon name="check" size={size + 2} color={color} weight={3} /> : null}
      <T size={size} weight="semi" color={color}>{t(status)}</T>
    </View>
  );
}

/** A bill as a slip from the shop's carbon-copy book, with pictures of what was bought: pink unpaid, yellow partly paid, green paid. */
export function BillSlip({ bill, shopName, onPress = () => router.push(`/bill/${bill.id}`) }) {
  const { t, monthShort } = useI18n();
  const [y, m, d] = bill.purchaseDate.split('-').map(Number);
  const products = bill.items.map((i) => i.productName).join(', ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${shopName}, ${products}, ${formatRupees(bill.totalPaise)}, ${t(bill.status)}`}
      onPress={onPress}
      style={({ pressed }) => [styles.slip, { backgroundColor: PAPER[bill.status], transform: [{ translateX: pressed ? 4 : 0 }] }]}
    >
      <View style={styles.stub}>
        <ProductPile items={bill.items} />
        <T size={14} weight="semi" style={{ lineHeight: 19 }}>{`${d} ${monthShort(m)}`}</T>
        {String(y) !== todayIST().slice(0, 4) ? <T size={12} color={C.soft} style={{ lineHeight: 15 }}>{y}</T> : null}
      </View>
      <View style={{ flex: 1, paddingVertical: 10, paddingHorizontal: 12, gap: 1 }}>
        <T weight="semi" numberOfLines={1}>{products}</T>
        <T size={14} color={C.soft} numberOfLines={1}>{shopName}</T>
        <View style={[styles.between, { marginTop: 2 }]}>
          <StatusTag status={bill.status} />
          <Money paise={['PAID', 'CANCELLED'].includes(bill.status) ? bill.totalPaise : bill.remainingPaise} size={19} color={bill.status === 'PAID' ? C.ink : bill.status === 'CANCELLED' ? C.soft : C.due} />
        </View>
        {bill.status === 'PARTIAL' ? (
          <T size={13} color={C.soft} style={{ textAlign: 'right' }}>
            {t('leftOf', { left: formatRupees(bill.remainingPaise), total: formatRupees(bill.totalPaise) })}
          </T>
        ) : null}
      </View>
    </Pressable>
  );
}

/** Paid and left as one planted strip. */
export function PaidBar({ paid, total }) {
  const { t } = useI18n();
  const theme = useTheme();
  const share = total ? Math.min(1, paid / total) : 0;
  return (
    <View accessible accessibilityLabel={`${t('paid')} ${formatRupees(paid)}, ${t('left')} ${formatRupees(total - paid)}`}>
      <View style={styles.bar}>
        <View style={{ flex: share, backgroundColor: theme.ripe[0] }} />
        <View style={{ flex: 1 - share, backgroundColor: total ? theme.unripe[2] : C.line }} />
      </View>
      <View style={[styles.between, { marginTop: 6, alignItems: 'flex-start' }]}>
        <View><T size={15} color={C.soft}>{t('paid')}</T><Money paise={paid} size={20} color={C.paid} /></View>
        <View style={{ alignItems: 'flex-end' }}><T size={15} color={C.soft}>{t('left')}</T><Money paise={total - paid} size={20} color={total - paid ? C.due : C.paid} /></View>
      </View>
    </View>
  );
}

export const styles = StyleSheet.create({
  button: { minHeight: 56, borderRadius: 14, borderWidth: 2, paddingHorizontal: 18, paddingVertical: 8, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' },
  iconButton: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  errorRow: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  input: { minHeight: 54, borderRadius: 10, backgroundColor: C.white, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6 },
  inputText: { flex: 1, minWidth: 0, minHeight: 50, fontFamily: F.semi, fontSize: 18, color: C.ink, paddingVertical: 0 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 48, borderRadius: 10, borderWidth: 1.5, paddingHorizontal: 14, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  calendar: { backgroundColor: C.white, borderRadius: 14, padding: 10, gap: 6 },
  day: { width: `${100 / 7}%`, height: 46, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 12 },
  footer: { backgroundColor: C.white, borderTopWidth: 1.5, borderTopColor: C.line, paddingHorizontal: 20, paddingTop: 12, gap: 10 },
  slip: { flexDirection: 'row', borderRadius: 4, overflow: 'hidden' },
  stub: { width: 90, gap: 3, alignItems: 'center', justifyContent: 'center', borderRightWidth: 2, borderStyle: 'dashed', borderColor: '#15301E55', paddingVertical: 8 },
  bar: { height: 18, borderRadius: 9, overflow: 'hidden', flexDirection: 'row', gap: 2 },
});
