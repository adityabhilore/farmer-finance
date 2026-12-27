import { View } from 'react-native';
import { C, POLA } from '../theme';
import { Toran, Zigzag } from './pola';
import { FarmScene } from './scene';
import { SyncNote } from './SyncNote';
import { T, useTheme } from './kit';

/** The top of a tab: a strip of the farm with the page name in its sky. */
export function TabHeader({ title, children }) {
  const theme = useTheme();
  return (
    <View style={{ paddingBottom: 14 }}>
      <View style={{ height: 158, overflow: 'hidden' }}>
        <FarmScene crop={theme.crop} live strip />
        <Toran />
        <T display size={36} color={C.white} style={{ paddingHorizontal: 20, marginTop: 2 }} accessibilityRole="header">{title}</T>
      </View>
      <Zigzag color={POLA.gulal} style={{ marginTop: -1 }} />
      <View style={{ paddingHorizontal: 20, paddingTop: 8, gap: 14 }}>
        <SyncNote />
        {children}
      </View>
    </View>
  );
}
