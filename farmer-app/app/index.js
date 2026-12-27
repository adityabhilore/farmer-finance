import { View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CROPS } from '@hishob/shared';
import { useStore, setLanguage } from '../src/store/store';
import { useI18n } from '../src/i18n';
import { C, POLA } from '../src/theme';
import { CropMeter } from '../src/ui/crops';
import { Toran } from '../src/ui/pola';
import { FarmScene } from '../src/ui/scene';
import { Button, Choices, T, useTheme } from '../src/ui/kit';

export const LANGUAGE_OPTIONS = [
  { value: 'mr', label: 'मराठी' }, { value: 'hi', label: 'हिन्दी' }, { value: 'en', label: 'English' },
];

export default function Welcome() {
  const { t, language } = useI18n();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const user = useStore((s) => s.user);
  const accountDeleted = useStore((s) => s.accountDeleted);
  if (user) return null;
  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <View style={{ flex: 1, overflow: 'hidden', paddingTop: insets.top, paddingHorizontal: 24 }}>
        <FarmScene crop="grape" />
        <View style={{ marginHorizontal: -24 }}><Toran /></View>
        <T display size={64} color={POLA.amount} accessibilityRole="header">हिशोब</T>
        <T size={21} weight="semi" color={C.white} style={{ maxWidth: 320 }}>{t('tagline')}</T>
        <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingBottom: 14 }}>
          <View style={{ position: 'absolute', left: -24, right: -24, bottom: 0, height: 38, backgroundColor: theme.soil }} />
          {CROPS.map((crop) => <View key={crop} style={{ zIndex: 1 }}><CropMeter crop={crop} ratio={1} width={80} /></View>)}
        </View>
      </View>
      <View style={{ backgroundColor: C.white, padding: 24, gap: 12, paddingBottom: insets.bottom + 20 }}>
        {accountDeleted ? <View accessibilityLiveRegion="polite"><T weight="semi">{t('accountDeleted')}</T></View> : null}
        <Choices label={t('language')} value={language} onChange={setLanguage} options={LANGUAGE_OPTIONS} />
        <Button title={t('createAccount')} onPress={() => router.push('/register')} style={{ marginTop: 8 }} />
        <Button kind="outline" title={t('haveAccount')} onPress={() => router.push('/login')} />
      </View>
    </View>
  );
}
