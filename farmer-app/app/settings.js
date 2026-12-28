import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { check, formatRupees, profileSchema } from '@hishob/shared';
import { clearProblems, logout, setLanguage, sync, updateProfile, useStore } from '../src/store/store';
import { useI18n } from '../src/i18n';
import { C } from '../src/theme';
import { CropPicker } from '../src/ui/CropPicker';
import { Icon } from '../src/ui/icons';
import { useSyncText } from '../src/ui/SyncNote';
import { Button, Choices, Field, Heading, Page, T } from '../src/ui/kit';
import { SupportAccess } from '../src/ui/SupportAccess';
import { SupportCall } from '../src/ui/SupportCall';
import { SupportChanges } from '../src/ui/SupportChanges';
import { LANGUAGE_OPTIONS } from './index';

const OPERATION = { bill: 'opBill', payment: 'opPayment', shop: 'opShop', photo: 'opPhoto', profile: 'opProfile', farm: 'opFarm', help: 'askHelp' };

export default function Settings() {
  const { t, language } = useI18n();
  const { user, problems, outbox, syncing, signedOut } = useStore();
  const status = useSyncText();
  const [form, setForm] = useState(() => ({ name: user?.name, village: user?.village, taluka: user?.taluka, district: user?.district, state: user?.state }));
  const [errors, setErrors] = useState({});
  const [saved, setSaved] = useState(false);
  const [leaving, setLeaving] = useState(false);
  if (!user) return null;

  const field = (key) => ({
    label: t(key === 'name' ? 'fullName' : key), value: form[key], error: errors[key],
    onChangeText: (v) => { setSaved(false); setForm((f) => ({ ...f, [key]: v })); },
  });
  async function saveDetails() {
    const { data, errors: wrong } = check(profileSchema, form);
    setErrors(wrong ?? {});
    if (wrong) return;
    await updateProfile(data);
    setSaved(true);
  }

  return (
    <Page title={t('settings')}>
      <View style={{ backgroundColor: C.white, padding: 16, gap: 10, borderLeftWidth: 5, borderLeftColor: status.good ? C.paid : status.bad ? C.due : C.soft }}>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <Icon name={status.good ? 'check' : status.bad ? 'warn' : 'gear'} color={status.good ? C.paid : status.bad ? C.due : C.soft} weight={2.4} />
          <T weight="semi" style={{ flex: 1 }}>{status.text}</T>
        </View>
        {signedOut ? <Button title={t('signIn')} onPress={() => router.push('/login')} />
          : !status.good ? <Button kind="outline" title={t('tryNow')} busy={syncing} onPress={sync} /> : null}
      </View>

      {problems.length ? (
        <View style={{ backgroundColor: C.white, padding: 16, gap: 10, borderLeftWidth: 5, borderLeftColor: C.due }}>
          <T weight="bold" size={18}>{t('problemsTitle')}</T>
          {problems.map((p) => (
            <View key={p.id}>
              <T weight="semi">{[t(OPERATION[p.label]), p.name, p.amountPaise ? formatRupees(p.amountPaise) : ''].filter(Boolean).join(', ')}</T>
              <T size={15} color={C.due}>{t(p.code)}</T>
            </View>
          ))}
          <T size={15}>{t('problemsText')}</T>
          <Button kind="outline" title={t('understood')} onPress={clearProblems} />
        </View>
      ) : null}

      <Button kind="outline" title={t('myFarms')} onPress={() => router.push('/farm')} />
      <View style={{ gap: 10 }}>
        <Heading>{t('language')}</Heading>
        <Choices label={t('language')} value={language} onChange={setLanguage} options={LANGUAGE_OPTIONS} />
      </View>
      <View style={{ gap: 10 }}>
        <Heading>{t('myFarm')}</Heading>
        <CropPicker title={t('farmLookHint')} value={user.crop} onChange={(crop) => updateProfile({ crop })} />
      </View>
      <View style={{ gap: 14 }}>
        <Heading>{t('myDetails')}</Heading>
        <T color={C.soft}>{user.mobile}</T>
        {['name', 'village', 'taluka', 'district', 'state'].map((key) => <Field key={key} {...field(key)} />)}
        <Button kind="outline" title={t(saved ? 'detailsSaved' : 'save')} icon={saved ? 'check' : undefined} onPress={saveDetails} />
      </View>
      <SupportChanges />
      <View style={{ gap: 12 }}>
        <Heading>{t('help')}</Heading>
        <Button kind="outline" icon="horn" title={t('askHelp')} onPress={() => router.push('/help')} />
        <SupportCall />
        <SupportAccess />
      </View>
      <View style={{ gap: 12 }}>
        <Button kind="outline" title={t('changePassword')} onPress={() => router.push('/new-password')} />
        {leaving ? (
          <View style={{ gap: 10 }}>
            {outbox.length ? <T weight="semi" color={C.due}>{t('signOutUnsent', { n: outbox.length })}</T> : <T>{t('signOutSafe')}</T>}
            <Button kind="danger" title={t('signOut')} onPress={() => logout()} />
            <Button kind="quiet" title={t('keep')} onPress={() => setLeaving(false)} />
          </View>
        ) : <Button kind="quiet" title={t('signOut')} onPress={() => setLeaving(true)} />}
        <Button kind="quiet" title={t('privacyPolicy')} onPress={() => router.push('/privacy')} />
        <Button kind="quiet" title={t('deleteAccount')} onPress={() => router.push('/delete-account')} />
      </View>
    </Page>
  );
}
