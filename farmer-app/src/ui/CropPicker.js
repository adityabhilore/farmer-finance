import { Pressable, View } from 'react-native';
import { CROPS, itemName } from '@hishob/shared';
import { useStore } from '../store/store';
import { useI18n } from '../i18n';
import { C } from '../theme';
import { CropMeter } from './crops';
import { ErrorText, T, useTheme } from './kit';

/** The name of a drawn crop, or of one that an admin added. */
export function useCropName() {
  const { t, language } = useI18n();
  const lists = useStore((s) => s.lists);
  return (crop) => {
    const added = lists.find((i) => i.id === crop);
    return added ? itemName(added, language) : t(crop);
  };
}

export function CropPicker({ value, onChange, crops = CROPS, title, hint, error }) {
  const { t } = useI18n();
  const theme = useTheme();
  const cropName = useCropName();
  const label = title ?? t('whatGrows');
  return (
    <View style={{ gap: 10 }}>
      <T weight="semi" size={16}>{label}</T>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {crops.map((crop) => {
          const on = crop === value;
          return (
            <Pressable
              key={crop}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              aria-checked={on}
              onPress={() => onChange(crop)}
              style={{ flexGrow: 1, flexBasis: crops.length > 4 ? '29%' : 0, alignItems: 'center', gap: 2, paddingVertical: 10, borderRadius: 14, borderWidth: on ? 3 : 1.5, margin: on ? 0 : 1.5, borderColor: on ? theme.primary : C.line, backgroundColor: C.white }}
            >
              <CropMeter crop={crop} ratio={1} width={54} />
              <T size={12} weight="semi" numberOfLines={1} style={{ letterSpacing: -0.2 }}>{cropName(crop)}</T>
            </Pressable>
          );
        })}
      </View>
      {hint ? <T size={14} color={C.soft}>{hint}</T> : null}
      <ErrorText code={error} />
    </View>
  );
}
