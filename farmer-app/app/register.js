import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { check, registerSchema } from '@hishob/shared';
import { register } from '../src/store/store';
import { useI18n } from '../src/i18n';
import { CropPicker } from '../src/ui/CropPicker';
import { Button, CropPreview, ErrorText, Field, Page, T } from '../src/ui/kit';
import { POLA } from '../src/theme';

const START = { name: '', mobile: '', password: '', village: '', taluka: '', district: '', state: 'Maharashtra', crop: 'grape' };

export default function Register() {
  const { t, language } = useI18n();
  const [form, setForm] = useState(START);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors(({ [key]: _fixed, form: _note, ...rest }) => rest);
  };
  const field = (key, extra) => ({ label: t(key === 'name' ? 'fullName' : key), value: form[key], onChangeText: set(key), error: errors[key], ...extra });

  async function submit() {
    const { data, errors: wrong } = check(registerSchema, { ...form, language });
    setErrors(wrong ? { ...wrong, form: 'fixAbove' } : {});
    if (wrong) return;
    setBusy(true);
    try {
      await register(data); // app/_layout.js opens Home once there is a user
    } catch (e) {
      setErrors(e.fields ? { ...e.fields, form: 'fixAbove' } : { form: e.code ?? 'SERVER_ERROR' });
      setBusy(false);
    }
  }
  return (
    <CropPreview value={form.crop}>
      <Page
        title={t('createAccount')}
        footer={(
          <>
            <ErrorText code={errors.form} />
            <Pressable accessibilityRole="link" onPress={() => router.push('/privacy')} style={{ minHeight: 40, justifyContent: 'center', alignItems: 'center' }}>
              <T size={16} weight="semi" color={POLA.blue} style={{ textDecorationLine: 'underline' }}>{t('readPolicy')}</T>
            </Pressable>
            <Button title={t('createAccount')} onPress={submit} busy={busy} />
          </>
        )}
      >
        <CropPicker hint={t('farmLookHint')} value={form.crop} onChange={set('crop')} />
        <View style={{ gap: 16 }}>
          <Field {...field('name', { autoComplete: 'name' })} />
          <Field {...field('mobile', { keyboardType: 'phone-pad', autoComplete: 'tel', maxLength: 16 })} />
          <Field {...field('password', { secureTextEntry: true, autoCapitalize: 'none', autoComplete: 'new-password', hint: t('passwordHint') })} />
          <Field {...field('village')} />
          <Field {...field('taluka')} />
          <Field {...field('district')} />
          <Field {...field('state')} />
        </View>
      </Page>
    </CropPreview>
  );
}
