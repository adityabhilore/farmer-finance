import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useStore } from '../store/store';
import { useI18n } from '../i18n';
import { C } from '../theme';
import { Icon } from './icons';
import { T } from './kit';

export function useSyncText() {
  const { t } = useI18n();
  const { outbox, offline, syncing, signedOut } = useStore();
  if (signedOut) return { text: t('sessionEnded'), bad: true };
  if (outbox.length && offline) return { text: t('waiting', { n: outbox.length }) };
  if (outbox.length || syncing) return { text: t('backingUp') };
  if (offline) return { text: t('offlineNow') };
  return { text: t('backedUp'), good: true };
}

/** Speaks up only when the farmer should know something about their backup. */
export function SyncNote() {
  const { t } = useI18n();
  const problems = useStore((s) => s.problems.length);
  const offline = useStore((s) => s.offline);
  const signedOut = useStore((s) => s.signedOut);
  const { text } = useSyncText();
  if (!problems && !offline && !signedOut) return null;
  const urgent = problems > 0 || signedOut;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(signedOut ? '/login' : '/settings')}
      style={{ flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: C.white, borderLeftWidth: 5, borderLeftColor: urgent ? C.due : C.soft, padding: 12 }}
    >
      {urgent ? <Icon name="warn" color={C.due} size={22} /> : null}
      <View style={{ flex: 1 }}><T size={15} weight="semi">{problems ? t('problemsTitle') : text}</T></View>
      <Icon name="next" size={18} />
    </Pressable>
  );
}
