import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { check, loginSchema } from '@hishob/shared';
import { login, useStore } from '../src/store/store';
import { useI18n } from '../src/i18n';
import { C } from '../src/theme';
import { Button, ErrorText, Field, Page, T } from '../src/ui/kit';
import { SupportCall } from '../src/ui/SupportCall';

export default function Login() {
  const { t } = useI18n();
  const knownMobile = useStore((s) => s.user?.mobile);
  const [form, setForm] = useState({ mobile: knownMobile ?? '', password: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  async function submit() {
    const { data, errors: wrong } = check(loginSchema, form);
    setErrors(wrong ?? {});
    if (wrong) return;
    setBusy(true);
    try {
      await login(data);
      router.replace('/home');
    } catch (e) {
      setErrors({ form: e.code ?? 'SERVER_ERROR' });
      setBusy(false);
    }
  }
  return (
    <Page title={t('signIn')}>
      <Field label={t('mobile')} value={form.mobile} onChangeText={set('mobile')} error={errors.mobile} keyboardType="phone-pad" autoComplete="tel" maxLength={16} />
      <Field label={t('password')} value={form.password} onChangeText={set('password')} error={errors.password} secureTextEntry autoCapitalize="none" autoComplete="current-password" onSubmitEditing={submit} />
      <ErrorText code={errors.form} />
      <Button title={t('signIn')} onPress={submit} busy={busy} />
      <View style={{ gap: 10 }}>
        <T size={15} color={C.soft}>{t('forgotPassword')}</T>
        <SupportCall />
      </View>
    </Page>
  );
}
