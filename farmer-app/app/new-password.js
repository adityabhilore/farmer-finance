import { useState } from 'react';
import { router } from 'expo-router';
import { changePasswordSchema, check } from '@hishob/shared';
import { changePassword, useStore } from '../src/store/store';
import { useI18n } from '../src/i18n';
import { Button, ErrorText, Field, goBack, Page, T } from '../src/ui/kit';

export default function NewPassword() {
  const { t } = useI18n();
  const forced = useStore((s) => s.user?.mustChangePassword);
  const [form, setForm] = useState({ currentPassword: '', newPassword: '' });
  const [errors, setErrors] = useState({});
  const [state, setState] = useState('idle');
  const field = (key) => ({
    label: t(key), value: form[key], error: errors[key], secureTextEntry: true, autoCapitalize: 'none',
    onChangeText: (v) => setForm((f) => ({ ...f, [key]: v })),
  });
  async function submit() {
    const { data, errors: wrong } = check(changePasswordSchema, form);
    setErrors(wrong ?? {});
    if (wrong) return;
    setState('busy');
    try {
      await changePassword(data);
      if (forced) router.replace('/home');
      else setState('done');
    } catch (e) {
      setErrors(e.fields ?? { form: e.code ?? 'SERVER_ERROR' });
      setState('idle');
    }
  }
  if (state === 'done') {
    return <Page title={t('passwordChanged')}><Button title={t('done')} onPress={() => goBack()} /></Page>;
  }
  return (
    <Page title={t(forced ? 'newPasswordTitle' : 'changePassword')}>
      {forced ? <T>{t('newPasswordWhy')}</T> : null}
      <Field {...field('currentPassword')} />
      <Field {...field('newPassword')} hint={t('passwordHint')} />
      <ErrorText code={errors.form} />
      <Button title={t('changePassword')} onPress={submit} busy={state === 'busy'} />
      {forced ? <Button kind="quiet" title={t('readPolicy')} onPress={() => router.push('/privacy')} /> : null}
    </Page>
  );
}
