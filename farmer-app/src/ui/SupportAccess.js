import { useState } from 'react';
import { View } from 'react-native';
import { allowSupport, useStore } from '../store/store';
import { useI18n } from '../i18n';
import { C, POLA } from '../theme';
import { Button, ErrorText, T } from './kit';

/** The farmer decides if support may look at their records, for a day. */
export function SupportAccess() {
  const { t, count } = useI18n();
  const until = useStore((s) => s.user?.supportUntil);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const hours = Math.ceil((Date.parse(until) - Date.now()) / 3600_000);
  const open = hours > 0;
  async function change(allow) {
    setBusy(true);
    setError(null);
    try {
      await allowSupport(allow);
    } catch (e) {
      setError(e.status === 401 ? 'sessionEnded' : e.code ?? 'SERVER_ERROR');
    }
    setBusy(false);
  }
  return (
    <View style={{ backgroundColor: C.white, padding: 16, gap: 12, borderLeftWidth: 5, borderLeftColor: open ? POLA.gulal : C.soft }}>
      <T weight={open ? 'semi' : 'regular'}>{open ? count('supportSees', hours) : t('supportSeeText')}</T>
      <Button kind={open ? 'danger' : 'outline'} title={t(open ? 'supportStop' : 'supportSee')} busy={busy} onPress={() => change(!open)} />
      <ErrorText code={error} />
    </View>
  );
}
