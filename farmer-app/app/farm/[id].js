import { useMemo } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { farmReport, formatRupees } from '@hishob/shared';
import { setFarmHidden, useLedger } from '../../src/store/store';
import { useI18n } from '../../src/i18n';
import { C, CROP_CHART, cropLook, POLA } from '../../src/theme';
import { CategoryPicture, SpendList, useProductPicture, YearChart } from '../../src/ui/charts';
import { CropMeter } from '../../src/ui/crops';
import { PeriodPicker, usePeriod } from '../../src/ui/period';
import { FarmScene } from '../../src/ui/scene';
import { Toran, Zigzag } from '../../src/ui/pola';
import { SkyStrip } from '../../src/ui/sky';
import { BigMoney, Button, CropPreview, Heading, goBack, IconButton, Money, Page, PaidBar, StatusTag, styles, T, useTheme } from '../../src/ui/kit';

function FarmPage({ farm }) {
  const { t, count, date } = useI18n();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { purchases, payments, shopName } = useLedger();
  const productPicture = useProductPicture();
  const color = CROP_CHART[cropLook(farm.crop)];
  const period = usePeriod('all');
  const report = useMemo(() => farmReport(farm, period.prefix, purchases, payments), [farm, period.prefix, purchases, payments]);
  const entries = report.entries.slice().sort((a, b) => b.purchaseDate.localeCompare(a.purchaseDate));

  return (
    <View style={{ flex: 1 }}>
      <SkyStrip />
      <ScrollView style={{ backgroundColor: theme.bg }} contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
        <View style={{ height: 330, overflow: 'hidden' }}>
          <FarmScene crop={theme.crop} live />
          <Toran />
          <View style={[styles.between, { zIndex: 1, paddingHorizontal: 16, paddingTop: 4 }]}>
            <IconButton name="back" label={t('back')} onPress={() => goBack('/farm')} />
            <IconButton name="pencil" label={t('editFarm')} onPress={() => router.push(`/farm/edit?id=${farm.id}`)} />
          </View>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, zIndex: 1, paddingHorizontal: 16 }}>
            <View style={{ flex: 1, alignSelf: 'flex-start', paddingTop: 12, paddingLeft: 4 }}>
              <T display size={farm.name.length > 14 ? 28 : 36} color={C.white} numberOfLines={3} accessibilityRole="header">{farm.name}</T>
              {farm.areaAcres ? <T size={18} weight="semi" color={C.white}>{count('acres', farm.areaAcres)}</T> : null}
            </View>
            <View style={{ paddingBottom: 14 }}><CropMeter crop={farm.crop} ratio={1} width={118} /></View>
          </View>
        </View>
        <Zigzag color={POLA.gulal} style={{ marginTop: -1 }} />

        <View style={{ padding: 20, gap: 30 }}>
          <PeriodPicker period={period} modes={['all', 'year', 'month']} label={farm.name} />
          <View style={{ gap: 6 }}>
            <T size={16}>{t('spentHere')}</T>
            <BigMoney paise={report.spentPaise} size={38} display={false} weight="bold" />
            {farm.areaAcres ? <T size={18} weight="semi">{t('perAcre', { amount: formatRupees(Math.round(report.perAcrePaise / 100) * 100) })}</T>
              : <Button kind="quiet" title={t('addSize')} onPress={() => router.push(`/farm/edit?id=${farm.id}`)} style={{ alignSelf: 'flex-start', paddingHorizontal: 0, minHeight: 44 }} />}
            {report.spentPaise ? <PaidBar paid={report.paidPaise} total={report.spentPaise} /> : null}
            {report.unclearBills.length ? (
              <View style={{ gap: 6, backgroundColor: C.white, borderLeftWidth: 5, borderLeftColor: C.soft, padding: 12, marginVertical: 6 }}>
                <T size={16}>{t('unclearPayment')}</T>
                <Button kind="outline" title={t('chooseFarm')} onPress={() => router.push(`/bill/${report.unclearBills[0]}`)} />
              </View>
            ) : null}
            <T size={14} color={C.soft}>{t('farmDuesNote')}</T>
          </View>
          {period.mode === 'year' ? (
            <View style={{ gap: 12 }}>
              <Heading>{t('monthByMonth')}</Heading>
              <YearChart key={period.year} months={report.months} series={[{ key: 'spentPaise', label: t('spentHere'), color }]} />
            </View>
          ) : null}
          {entries.length ? (
            <>
              <SpendList title={t('byCategory')} rows={report.byCategory} total={report.spentPaise} name={(r) => t(r.key)} picture={CategoryPicture} color={() => color} />
              <SpendList title={t('byProduct')} rows={report.byProduct} total={report.spentPaise} picture={productPicture} color={() => color} />
              <View>
                <Heading>{t('usedHere')}</Heading>
                {entries.map((e, i) => (
                  <Pressable key={i} accessibilityRole="button" onPress={() => router.push(`/bill/${e.billId}`)} style={[styles.between, { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line }]}>
                    {productPicture({ key: e.productName.trim().toLowerCase() })}
                    <View style={{ flex: 1 }}>
                      <T weight="semi">{`${e.productName}, ${e.quantity} ${t(e.unit)}`}</T>
                      <T size={14} color={C.soft} numberOfLines={1}>{`${date(e.purchaseDate)}, ${shopName(e.shopId)}`}</T>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}><Money paise={e.amountPaise} /><StatusTag status={e.status} /></View>
                  </Pressable>
                ))}
              </View>
            </>
          ) : <T size={18}>{t('nothingHere')}</T>}
          <View style={{ gap: 6 }}>
            {!farm.archivedAt ? <Button icon="plus" title={t('addBill')} onPress={() => router.push({ pathname: '/bill/new', params: { farm: farm.id } })} /> : null}
            <Button kind="quiet" title={t(farm.archivedAt ? 'showFarm' : 'hideFarm')} onPress={() => setFarmHidden(farm, !farm.archivedAt)} />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

export default function Farm() {
  const { t } = useI18n();
  const { id } = useLocalSearchParams();
  const farm = useLedger().farms.find((f) => f.id === id);
  if (!farm) return <Page title={t('myFarms')}><T>{t('gone')}</T></Page>;
  return <CropPreview value={farm.crop}><FarmPage farm={farm} /></CropPreview>;
}
