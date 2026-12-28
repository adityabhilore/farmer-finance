import { Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { farmReport, formatRupees, monthlyReport, todayIST } from '@hishob/shared';
import { useLedger, useStore } from '../../src/store/store';
import { useI18n } from '../../src/i18n';
import { C, POLA } from '../../src/theme';
import { CropMeter, HANGS } from '../../src/ui/crops';
import { LandMap } from '../../src/ui/land';
import { Bullock, Toran, Zigzag } from '../../src/ui/pola';
import { FarmScene } from '../../src/ui/scene';
import { Icon } from '../../src/ui/icons';
import { Message } from '../../src/ui/Message';
import { SyncNote } from '../../src/ui/SyncNote';
import { BigMoney, BillSlip, Button, Heading, IconButton, Money, PaidBar, styles, T, useTheme } from '../../src/ui/kit';

const TILE = 128;

/** One shop as one fruit, with its name and balance on a tag below. */
function ShopFruit({ shop, crop, lines }) {
  const { t } = useI18n();
  const clear = shop.billCount > 0 && shop.remainingPaise === 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${shop.name}, ${t('left')} ${formatRupees(shop.remainingPaise)}`}
      onPress={() => router.push(`/shop/${shop.id}`)}
      style={{ width: TILE, alignItems: 'center' }}
    >
      <CropMeter crop={crop} ratio={shop.purchasedPaise ? shop.paidPaise / shop.purchasedPaise : 0} width={104} />
      <View style={{ width: TILE - 10, backgroundColor: C.white, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 6, marginTop: 4, alignItems: 'center' }}>
        <T size={14} weight="semi" numberOfLines={2} style={{ textAlign: 'center', lineHeight: 18, minHeight: 18 * lines }}>{shop.name}</T>
        {clear ? <T size={16} weight="bold" color={C.paid}>{t('PAID')}</T> : <Money paise={shop.remainingPaise} size={18} color={shop.remainingPaise ? C.due : C.soft} />}
      </View>
    </Pressable>
  );
}

export default function Home() {
  const { t, count } = useI18n();
  const theme = useTheme();
  const user = useStore((s) => s.user);
  const lastSync = useStore((s) => s.lastSync);
  const { bills, totals, shopList, shops, purchases, payments, shopName, farms } = useLedger();
  if (!user) return null;
  const [year, month] = todayIST().split('-').map(Number);
  const now = monthlyReport(year, month, shops, purchases, payments);
  const land = farms.filter((f) => !f.archivedAt);
  const spent = (farm) => formatRupees(farmReport(farm, String(year), purchases).spentPaise);
  const fruits = shopList.filter((s) => !s.archivedAt);
  const hangs = HANGS[theme.crop];
  const wire = Math.max(fruits.length * TILE + 40, 1200);

  // Shown with or without bills, and there is always an empty field to add a farm.
  const myFarms = (
    <View style={{ gap: 10 }}>
      <Heading right={land.length ? <T size={16} color={C.soft}>{t('spentInYear', { year })}</T> : null}>{t(land.length ? 'myFarms' : 'farmsTitle')}</Heading>
      {land.length ? null : <T color={C.soft}>{t('farmsText')}</T>}
      <LandMap farms={land} max={7} amount={spent} onOpen={(farm) => router.push(`/farm/${farm.id}`)} onAdd={() => router.push('/farm/edit')} />
      {land.length ? <Button kind="quiet" title={t('seeFarms')} onPress={() => router.push('/farm')} /> : null}
    </View>
  );

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 48 }}>
      <View style={{ height: 350, overflow: 'hidden' }}>
        <FarmScene crop={theme.crop} live house={false} />
        <Toran />
        <View style={[styles.between, { paddingLeft: 20, paddingRight: 16, paddingTop: 4 }]}>
          <T size={18} weight="semi" color={C.white} style={{ flex: 1 }} numberOfLines={1}>{t('hello', { name: user.name.split(' ')[0] })}</T>
          <IconButton name="gear" size={30} label={t('settings')} onPress={() => router.push('/settings')} />
        </View>
        <View style={{ paddingHorizontal: 20 }} accessible accessibilityLabel={bills.length || lastSync ? `${t('youOwe')} ${formatRupees(totals.remainingPaise)}` : t('gettingRecords')}>
          <T size={17} weight="semi" color={C.white}>{totals.billCount && !totals.remainingPaise ? t('allClear') : bills.length || lastSync ? t('youOwe') : ''}</T>
          {bills.length || lastSync ? <BigMoney paise={totals.remainingPaise} size={52} color={POLA.amount} /> : null}
        </View>
        {totals.remainingPaise ? <Button title={t('recordPayment')} onPress={() => router.push('/pay')} style={{ alignSelf: 'flex-start', marginLeft: 20, marginTop: 6, minHeight: 52 }} /> : null}
        <View style={{ position: 'absolute', right: 6, bottom: 4 }}><Bullock width={158} /></View>
      </View>

      <View style={{ backgroundColor: POLA.sun }}>
        <Zigzag color={POLA.gulal} style={{ marginTop: -1 }} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14, minWidth: '100%', paddingTop: hangs ? 6 : 10 }}>
          {hangs ? (
            <Svg width={wire} height={30} style={{ position: 'absolute', top: 2, left: 0 }}>
              <Path d={`M0 8${Array.from({ length: Math.ceil(wire / TILE) }, () => `q${TILE / 2} 7 ${TILE} 0`).join('')}`} stroke={theme.soilDark} strokeWidth={3.5} fill="none" />
            </Svg>
          ) : null}
          {fruits.map((shop) => <ShopFruit key={shop.id} shop={shop} crop={theme.crop} lines={fruits.some((s) => s.name.length > 14) ? 2 : 1} />)}
          {!fruits.length ? (
            <View style={{ width: 160, alignItems: 'center' }}><CropMeter crop={theme.crop} ratio={0} width={116} /></View>
          ) : null}
          {fruits.length < 3 ? (
            <Pressable accessibilityRole="button" onPress={() => router.push('/shop/edit')} style={{ width: TILE - 10, height: 128, marginTop: 34, marginLeft: 8, borderRadius: 12, borderWidth: 2, borderStyle: 'dashed', borderColor: C.ink, alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              <Icon name="plus" size={30} weight={3} />
              <T weight="bold" size={16} style={{ textAlign: 'center' }}>{t('newShop')}</T>
            </Pressable>
          ) : null}
        </ScrollView>
        <T size={15} weight="semi" style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: 6 }}>
          {fruits.length ? t('legend') : lastSync ? t('noShopsTitle') : ''}
        </T>
      </View>
      <Zigzag color={POLA.sun} style={{ marginTop: -1 }} />

      <View style={{ padding: 20, paddingTop: 14, gap: 30 }}>
        <Message />
        <SyncNote />
        {!bills.length && !lastSync ? (
          land.length ? myFarms : null
        ) : !bills.length ? (
          <>
            <View style={{ gap: 10 }}>
              <T display size={26}>{t('noBillsTitle')}</T>
              <T color={C.soft}>{t('noBillsText')}</T>
              <Button icon="plus" title={t('addBill')} onPress={() => router.push('/bill/new')} style={{ marginTop: 6 }} />
            </View>
            {myFarms}
          </>
        ) : (
          <>
            {myFarms}

            <View style={{ gap: 10 }}>
              <Heading right={<Money paise={totals.purchasedPaise} size={21} />}>{t('allBuying')}</Heading>
              <PaidBar paid={totals.paidPaise} total={totals.purchasedPaise} />
              <T size={15} color={C.soft}>{`${count('billCount', totals.billCount)}, ${count('shopCount', totals.shopCount)}`}</T>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {[['PAID', totals.paidBills, 'paid'], ['PARTIAL', totals.partialBills, 'pending'], ['UNPAID', totals.unpaidBills, 'pending']].map(([status, n, tab]) => (
                  <Pressable key={status} accessibilityRole="button" onPress={() => router.navigate({ pathname: '/bills', params: { tab } })} style={{ flex: 1, borderTopWidth: 4, borderTopColor: status === 'PAID' ? C.paid : status === 'PARTIAL' ? '#E0A100' : C.due, paddingTop: 6 }}>
                    <T weight="bold" size={26} style={{ lineHeight: 32 }}>{n}</T>
                    <T size={15}>{t(status)}</T>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={{ gap: 8 }}>
              <Heading>{t('thisMonth')}</Heading>
              <View style={{ flexDirection: 'row', gap: 20 }}>
                <View style={{ flex: 1 }}><T size={15} color={C.soft}>{t('spentOnFarm')}</T><Money paise={now.purchasedPaise} size={24} /></View>
                <View style={{ flex: 1 }}><T size={15} color={C.soft}>{t('cashOut')}</T><Money paise={now.paidPaise} size={24} /></View>
              </View>
            </View>

            <View style={{ gap: 10 }}>
              <Heading>{t('latestBills')}</Heading>
              {bills.slice(0, 4).map((bill) => <BillSlip key={bill.id} bill={bill} shopName={shopName(bill.shopId)} />)}
              {bills.length > 4 ? <Button kind="quiet" title={t('seeAll')} onPress={() => router.navigate('/bills')} /> : null}
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
}
