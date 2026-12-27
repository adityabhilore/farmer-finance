import { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { setBillFarms, useStore } from '../../src/store/store';
import { useI18n } from '../../src/i18n';
import { C } from '../../src/theme';
import { choiceOf, FarmChoice, NO_CHOICE, toShares, useFarmOptions } from '../../src/ui/FarmChoice';
import { Button, Choices, goBack, Money, Page, styles, T } from '../../src/ui/kit';

function ChooseFarms({ bill }) {
  const { t } = useI18n();
  const [choices, setChoices] = useState(() => bill.items.map(choiceOf));
  const [wrong, setWrong] = useState([]);
  const farms = useFarmOptions(...choices);
  const whole = choices.every((c) => c.farm === choices[0].farm) ? choices[0].farm : null;

  async function save() {
    const items = choices.map((c, i) => toShares(c, bill.items[i].quantity));
    const bad = items.flatMap((s, i) => (s.ok ? [] : [i]));
    setWrong(bad);
    if (bad.length) return;
    await setBillFarms(bill.id, items.map(({ shares, isShared }) => ({ shares, isShared })));
    goBack(`/bill/${bill.id}`);
  }
  if (!farms.length) {
    return (
      <Page title={t('chooseFarms')}>
        <T>{t('farmsText')}</T>
        <Button icon="plus" title={t('addFarm')} onPress={() => router.push('/farm/edit')} />
      </Page>
    );
  }
  return (
    <Page title={t('chooseFarms')} footer={<Button title={t('save')} onPress={save} />}>
      {bill.items.length > 1 ? (
        <View style={{ gap: 8 }}>
          <T weight="semi" size={16}>{t('wholeBill')}</T>
          <Choices label={t('wholeBill')} value={whole} onChange={(farm) => { setChoices(choices.map(() => ({ ...NO_CHOICE, farm }))); setWrong([]); }} options={farms.map((f) => ({ value: f.id, label: f.name }))} />
        </View>
      ) : null}
      {bill.items.map((item, i) => (
        <View key={i} style={{ backgroundColor: C.white, borderRadius: 14, padding: 14, gap: 12 }}>
          <View style={styles.between}>
            <View style={{ flex: 1 }}><T weight="semi" size={18}>{item.productName}</T><T size={14} color={C.soft}>{`${item.quantity} ${t(item.unit)}`}</T></View>
            <Money paise={item.amountPaise} />
          </View>
          <FarmChoice
            value={choices[i]}
            quantity={item.quantity}
            unit={t(item.unit)}
            error={wrong.includes(i) ? 'splitMismatch' : null}
            onChange={(next) => { setChoices(choices.map((c, n) => (n === i ? next : c))); setWrong(wrong.filter((n) => n !== i)); }}
          />
        </View>
      ))}
    </Page>
  );
}

export default function BillFarms() {
  const { t } = useI18n();
  const { id } = useLocalSearchParams();
  const bill = useStore((s) => s.purchases.find((p) => p.id === id && !p.voidedAt));
  return bill ? <ChooseFarms bill={bill} /> : <Page title={t('chooseFarms')}><T>{t('gone')}</T></Page>;
}
