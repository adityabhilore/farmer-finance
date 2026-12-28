import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { billsWithoutFarm, farmReport, formatRupees, NO_FARM, SHARED, todayIST } from '@hishob/shared';
import { useLedger } from '../../src/store/store';
import { useI18n } from '../../src/i18n';
import { C, CROP_THEMES } from '../../src/theme';
import { CropMeter } from '../../src/ui/crops';
import { Icon } from '../../src/ui/icons';
import { LandMap } from '../../src/ui/land';
import { Button, Money, Page, StatusTag, styles, T } from '../../src/ui/kit';

/** All farms next to each other, so the farmer can see which crop costs the most. */
export default function Farms() {
  const { t, count } = useI18n();
  const { farms, purchases, payments } = useLedger();
  const [showHidden, setShowHidden] = useState(false);
  const year = todayIST().slice(0, 4);
  const all = farms
    .map((farm) => ({ farm, total: farmReport(farm, '', purchases, payments), now: farmReport(farm, year, purchases) }))
    .sort((a, b) => b.total.spentPaise - a.total.spentPaise);
  const extra = (key) => farmReport({ id: key }, '', purchases).spentPaise;
  const shared = extra(SHARED);
  const unassigned = extra(NO_FARM);
  const largest = Math.max(1, ...all.map((f) => f.total.spentPaise));
  const land = farms.filter((f) => !f.archivedAt);
  const hidden = all.filter((f) => f.farm.archivedAt);

  const row = ({ farm, total, now }) => {
    const look = CROP_THEMES[farm.crop] ?? CROP_THEMES.other;
    return (
      <Pressable key={farm.id} accessibilityRole="button" onPress={() => router.push(`/farm/${farm.id}`)} style={{ flexDirection: 'row', gap: 14, alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1.5, borderBottomColor: C.line }}>
        <CropMeter crop={farm.crop} ratio={1} width={56} />
        <View style={{ flex: 1, gap: 3 }}>
          <View style={styles.between}>
            <T weight="semi" size={18} style={{ flex: 1 }}>{farm.name}</T>
            <Money paise={total.spentPaise} size={21} />
          </View>
          <View style={{ height: 9, borderRadius: 5, backgroundColor: look.ripe[0], width: `${Math.max(1, (total.spentPaise / largest) * 100)}%` }} />
          <T size={14} color={C.soft}>
            {[farm.areaAcres ? count('acres', farm.areaAcres) : null, farm.areaAcres ? t('perAcre', { amount: formatRupees(Math.round(total.perAcrePaise / 100) * 100) }) : null, t('inYear', { year, amount: formatRupees(now.spentPaise) })].filter(Boolean).join(', ')}
          </T>
          {total.leftPaise ? <T size={16} weight="semi" color={C.due}>{t('amountLeft', { amount: formatRupees(total.leftPaise) })}</T> : total.spentPaise ? <StatusTag status="PAID" size={16} /> : null}
        </View>
      </Pressable>
    );
  };

  return (
    <Page title={t('myFarms')} footer={<Button icon="plus" title={t('addFarm')} onPress={() => router.push('/farm/edit')} />}>
      {!farms.length ? (
        <View style={{ gap: 8 }}><T display size={26}>{t('farmsTitle')}</T><T color={C.soft}>{t('farmsText')}</T></View>
      ) : (
        <View>
          {land.length ? <View style={{ marginBottom: 8 }}><LandMap farms={land} amount={(farm) => formatRupees(farmReport(farm, '', purchases).spentPaise)} onOpen={(farm) => router.push(`/farm/${farm.id}`)} /></View> : null}
          {all.filter((f) => !f.farm.archivedAt).map(row)}
          {shared ? <View style={[styles.between, { paddingVertical: 14, borderBottomWidth: 1.5, borderBottomColor: C.line }]}><T style={{ flex: 1 }}>{t('sharedAll')}</T><Money paise={shared} size={19} /></View> : null}
          {unassigned ? (
            <Pressable accessibilityRole="button" onPress={() => router.push('/farm/unassigned')} style={[styles.between, { paddingVertical: 14, borderBottomWidth: 1.5, borderBottomColor: C.line }]}>
              <View style={{ flex: 1 }}><T>{t('noFarm')}</T><T size={14} color={C.soft}>{count('noFarmHelp', billsWithoutFarm(purchases).length)}</T></View>
              <Money paise={unassigned} size={19} />
              <Icon name="next" size={18} color={C.soft} />
            </Pressable>
          ) : null}
        </View>
      )}
      {farms.length ? <T size={14} color={C.soft}>{t('farmDuesNote')}</T> : null}
      {hidden.length ? <Button kind="quiet" title={`${t('hiddenFarms')} (${hidden.length})`} onPress={() => setShowHidden(!showHidden)} /> : null}
      {showHidden ? <View>{hidden.map(row)}</View> : null}
    </Page>
  );
}
