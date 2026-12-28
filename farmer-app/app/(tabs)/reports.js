import { ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { monthlyReport, NO_FARM, SHARED, yearlyReport } from '@hishob/shared';
import { useLedger } from '../../src/store/store';
import { useI18n } from '../../src/i18n';
import { C, CROP_CHART, cropLook } from '../../src/theme';
import { CategoryPicture, SpendList, useProductPicture, YearChart } from '../../src/ui/charts';
import { CropMeter } from '../../src/ui/crops';
import { FarmsPicture, PayPicture, ProductPicture, ShopPicture } from '../../src/ui/pictures';
import { PeriodPicker, usePeriod } from '../../src/ui/period';
import { TabHeader } from '../../src/ui/TabPage';
import { BigMoney, Heading, Money, styles, T, useTheme } from '../../src/ui/kit';

export default function Reports() {
  const { t } = useI18n();
  const theme = useTheme();
  const { shops, purchases, payments, farms } = useLedger();
  const period = usePeriod('month');
  const monthly = period.mode === 'month';
  const report = monthly
    ? monthlyReport(period.year, period.month, shops, purchases, payments, farms)
    : yearlyReport(period.year, shops, purchases, payments, farms);
  const farmLabel = (r) => (r.key === SHARED ? t('sharedAll') : r.key === NO_FARM ? t('noFarm') : r.label);
  const cropOf = (r) => farms.find((f) => f.id === r.key)?.crop;
  const farmPicture = (r) => (cropOf(r) ? <CropMeter crop={cropOf(r)} ratio={1} width={38} /> : r.key === SHARED ? <FarmsPicture kind="all" size={46} /> : <T weight="bold" size={30} color={C.soft}>?</T>);
  const farmColor = (r) => (cropOf(r) ? CROP_CHART[cropLook(cropOf(r))] : r.key === SHARED ? theme.chartBought : '#6D7B95');
  const productPicture = useProductPicture();
  const openFarm = (r) => router.push(r.key === NO_FARM ? '/farm/unassigned' : r.key === SHARED ? '/farm' : `/farm/${r.key}`);

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 48 }}>
      <TabHeader title={t('reports')}><PeriodPicker period={period} modes={['month', 'year']} label={t('reports')} /></TabHeader>
      <View style={{ paddingHorizontal: 20, gap: 30 }}>
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', gap: 16 }}>
            <View style={{ flex: 1 }}><ProductPicture category="FERTILIZER" size={54} /><T size={16} style={{ flexGrow: 1 }}>{t('spentOnFarm')}</T><BigMoney paise={report.purchasedPaise} size={29} taken={56} share={2} display={false} weight="bold" /></View>
            <View style={{ flex: 1 }}><PayPicture kind="CASH" size={54} /><T size={16} style={{ flexGrow: 1 }}>{t('cashOut')}</T><BigMoney paise={report.paidPaise} size={29} taken={56} share={2} display={false} weight="bold" color={C.paid} /></View>
          </View>
          <T size={14} color={C.soft}>{t('notAdded')}</T>
          {[[monthly ? 'newDue' : 'newDueYear', report.newOutstandingPaise], ['dueAtEnd', report.closingOutstandingPaise]].map(([label, paise]) => (
            <View key={label} style={[styles.between, { borderTopWidth: 1.5, borderTopColor: C.line, paddingTop: 10 }]}>
              <T style={{ flex: 1 }}>{t(label)}</T>
              <Money paise={paise} size={20} color={paise ? C.due : C.paid} />
            </View>
          ))}
        </View>
        {!monthly && (report.purchasedPaise || report.paidPaise) ? (
          <View style={{ gap: 12 }}>
            <Heading>{t('monthByMonth')}</Heading>
            <YearChart
              key={period.year}
              months={report.months}
              series={[{ key: 'purchasedPaise', label: t('spentOnFarm'), color: theme.chartBought }, { key: 'paidPaise', label: t('cashOut'), color: theme.chartPaid }]}
            />
          </View>
        ) : null}
        {report.purchasedPaise ? (
          <>
            {farms.length ? <SpendList title={t('byFarm')} rows={report.byFarm} total={report.purchasedPaise} name={farmLabel} picture={farmPicture} color={farmColor} onPress={openFarm} /> : null}
            <SpendList title={t('byShop')} rows={report.byShop} total={report.purchasedPaise} picture={(r) => <ShopPicture id={r.key} size={46} />} />
            <SpendList title={t('byCategory')} rows={report.byCategory} total={report.purchasedPaise} name={(r) => t(r.key)} picture={CategoryPicture} />
            <SpendList title={t('byProduct')} rows={report.byProduct} total={report.purchasedPaise} picture={productPicture} />
          </>
        ) : <T size={18}>{t('nothingBought')}</T>}
      </View>
    </ScrollView>
  );
}
