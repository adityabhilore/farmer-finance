import { Pressable, View } from 'react-native';
import { router, Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../../src/i18n';
import { C, POLA } from '../../src/theme';
import { Icon } from '../../src/ui/icons';
import { SkyStrip } from '../../src/ui/sky';
import { T, useTheme } from '../../src/ui/kit';

function Tab({ name, active, onPress }) {
  const { t } = useI18n();
  return (
    <Pressable accessibilityRole="tab" accessibilityState={{ selected: active }} aria-selected={active} onPress={onPress} style={{ flex: 1, alignItems: 'center', gap: 1, paddingVertical: 4, minHeight: 52 }}>
      <Icon name={name} color={active ? POLA.sun : '#DDF0E0'} weight={active ? 2.4 : 1.7} size={26} />
      <T size={13} weight={active ? 'bold' : 'regular'} color={active ? POLA.sun : '#DDF0E0'} numberOfLines={1}>{t(name)}</T>
    </Pressable>
  );
}

// Yellow marks the open tab and the one thing farmers do most: adding a bill.
function BottomBar({ state }) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const current = state.routes[state.index].name;
  const tab = (name) => <Tab key={name} name={name} active={current === name} onPress={() => router.navigate(`/${name}`)} />;
  return (
    <View style={{ marginTop: -24, paddingTop: 24, pointerEvents: 'box-none' }}>
      <View accessibilityRole="tablist" style={{ backgroundColor: POLA.leaf, flexDirection: 'row', alignItems: 'center', paddingTop: 8, paddingBottom: insets.bottom + 6, paddingHorizontal: 6 }}>
        {tab('home')}
        {tab('bills')}
        <Pressable accessibilityRole="button" accessibilityLabel={t('addBill')} onPress={() => router.push('/bill/new')} style={{ width: 84, alignItems: 'center', marginTop: -30 }}>
          <View style={{ width: 62, height: 62, borderRadius: 31, backgroundColor: POLA.sun, borderWidth: 5, borderColor: POLA.leaf, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="plus" size={30} color={C.ink} weight={3} />
          </View>
          <T size={13} weight="bold" color={C.white} numberOfLines={1}>{t('addBill')}</T>
        </Pressable>
        {tab('shops')}
        {tab('reports')}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const theme = useTheme();
  return (
    <View style={{ flex: 1 }}>
      <SkyStrip />
      <Tabs tabBar={(props) => <BottomBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: theme.bg } }}>
        {['home', 'bills', 'shops', 'reports'].map((name) => <Tabs.Screen key={name} name={name} />)}
      </Tabs>
    </View>
  );
}
