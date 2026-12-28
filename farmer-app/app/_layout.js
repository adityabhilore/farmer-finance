import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { Stack, usePathname, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Mukta_400Regular, Mukta_600SemiBold, Mukta_800ExtraBold } from '@expo-google-fonts/mukta';
import { YatraOne_400Regular } from '@expo-google-fonts/yatra-one';
import { start, useStore } from '../src/store/store';
import { POLA } from '../src/theme';
import { Intro } from '../src/ui/Intro';
import { useTheme } from '../src/ui/kit';

SplashScreen.preventAutoHideAsync().catch(() => {});
const OPEN_PAGES = ['/', '/login', '/register', '/privacy'];

export default function Root() {
  const [fontsReady] = useFonts({ Mukta_400Regular, Mukta_600SemiBold, Mukta_800ExtraBold, YatraOne_400Regular });
  const ready = useStore((s) => s.ready);
  const user = useStore((s) => s.user);
  const theme = useTheme();
  const path = usePathname();
  const router = useRouter();

  useEffect(() => { start(); }, []);
  const loaded = fontsReady && ready;
  useEffect(() => { if (loaded) SplashScreen.hideAsync().catch(() => {}); }, [loaded]);

  const target = !user
    ? OPEN_PAGES.includes(path) ? null : '/'
    : user.mustChangePassword
      ? ['/new-password', '/privacy'].includes(path) ? null : '/new-password'
      : ['/', '/register'].includes(path) ? '/home' : null;
  // `path` is here on purpose: another page can open at the same moment, and the farmer must still end up at the target.
  useEffect(() => { if (loaded && target) router.replace(target); }, [loaded, target, path, router]);

  if (!loaded) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <View style={{ flex: 1, backgroundColor: POLA.blueDark, alignItems: 'center' }}>
        <View style={{ flex: 1, width: '100%', maxWidth: Platform.OS === 'web' ? 560 : undefined, backgroundColor: theme.bg }}>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg } }} />
          <Intro />
        </View>
      </View>
    </SafeAreaProvider>
  );
}
