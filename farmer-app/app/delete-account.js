import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { check, deleteAccountSchema, formatRupees } from '@hishob/shared';
import { deleteAccount, useLedger, useStore } from '../src/store/store';
import { useI18n } from '../src/i18n';
import { C } from '../src/theme';
import { Icon } from '../src/ui/icons';
import { Button, ErrorText, Field, Page, T } from '../src/ui/kit';

export default function DeleteAccount() {
  const { t, count } = useI18n();
  const { totals, shops, farms, purchases } = useLedger();
  const user = useStore((s) => s.user);
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  if (!user) return null;

  async function submit() {
    const { data, errors: wrong } = check(deleteAccountSchema, { password });
    setErrors(wrong ?? {});
    if (wrong) return;
    setBusy(true);
    try {
      await deleteAccount(data.password); // the app then goes back to the first page by itself
    } catch (e) {
      setErrors(e.fields ?? { form: e.status === 401 ? 'sessionEnded' : e.code ?? 'SERVER_ERROR' });
      setBusy(false);
    }
  }

  const lost = [
    ...[['billCount', purchases.length], ['shopCount', shops.length], ['farmCount', farms.length]].filter(([, n]) => n).map(([key, n]) => count(key, n)),
    t('deleteAlso'), t('deleteLogin'),
  ];
  return (
    <Page title={t('deleteAccount')}>
      <View style={{ backgroundColor: C.white, padding: 16, gap: 10, borderLeftWidth: 5, borderLeftColor: C.due }}>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <Icon name="warn" color={C.due} weight={2.4} />
          <T weight="bold" size={19} color={C.due} style={{ flex: 1 }}>{t('deleteWhat')}</T>
        </View>
        {lost.map((line) => <T key={line}>{`•  ${line}`}</T>)}
        <T weight="semi">{t('deleteNoReturn')}</T>
      </View>
      {totals.remainingPaise ? <T>{t('deleteDue', { amount: formatRupees(totals.remainingPaise) })}</T> : null}
      <Field
        label={t('deletePassword')} value={password} error={errors.password} secureTextEntry autoCapitalize="none" editable={!busy}
        onChangeText={(v) => { setPassword(v); setErrors({}); }}
      />
      <ErrorText code={errors.form} />
      <View style={{ gap: 12 }}>
        <Button kind="danger" title={t('deleteNow')} onPress={submit} busy={busy} />
        <Button title={t('keepAccount')} onPress={() => router.back()} />
      </View>
    </Page>
  );
}
