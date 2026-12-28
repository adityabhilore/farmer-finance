import { useState } from 'react';
import { View } from 'react-native';
import { HELP_TOPICS, todayIST } from '@hishob/shared';
import { askHelp, useStore } from '../src/store/store';
import { useI18n } from '../src/i18n';
import { C } from '../src/theme';
import { SupportAccess } from '../src/ui/SupportAccess';
import { SupportCall } from '../src/ui/SupportCall';
import { Button, Choices, ErrorText, Field, Heading, Page, T } from '../src/ui/kit';

const EMPTY = { topic: null, text: '' };

export default function Help() {
  const { t, date } = useI18n();
  const user = useStore((s) => s.user);
  const help = useStore((s) => s.help);
  const outbox = useStore((s) => s.outbox);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!user) return null;

  const change = (part) => { setForm({ ...form, ...part }); setErrors({}); setSent(false); };
  async function send() {
    setBusy(true);
    const { errors: wrong } = await askHelp(form);
    setErrors(wrong ?? {});
    setBusy(false);
    if (wrong) return;
    setForm(EMPTY);
    setSent(true);
  }
  const waiting = (h) => (outbox.some((op) => op.body?.id === h.id) ? t('waiting', { n: 1 }) : t('helpWaiting'));
  const mine = [...help].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <Page title={t('askHelp')}>
      <SupportCall />
      <View style={{ gap: 10 }}>
        <Heading>{t('helpAbout')}</Heading>
        <Choices label={t('helpAbout')} value={form.topic} onChange={(topic) => change({ topic })} options={HELP_TOPICS.map((value) => ({ value, label: t(`help${value}`) }))} />
        <ErrorText code={errors.topic} />
      </View>
      <Field label={t('helpText')} hint={t('helpHint')} value={form.text} onChangeText={(text) => change({ text })} error={errors.text} multiline maxLength={500} />
      <ErrorText code={errors.form} />
      <Button title={t('helpSend')} onPress={send} busy={busy} />
      {sent ? (
        <View accessibilityRole="alert" style={{ backgroundColor: C.white, padding: 14, borderLeftWidth: 5, borderLeftColor: C.paid }}>
          <T weight="semi">{t('helpSent', { mobile: user.mobile })}</T>
        </View>
      ) : null}
      <SupportAccess />
      {mine.length ? (
        <View style={{ gap: 10 }}>
          <Heading>{t('myQuestions')}</Heading>
          {mine.map((h) => (
            <View key={h.id} style={{ backgroundColor: C.white, padding: 14, gap: 4, borderLeftWidth: 5, borderLeftColor: h.doneAt ? C.paid : C.soft }}>
              <T weight="bold">{t(`help${h.topic}`)}</T>
              {h.text ? <T>{h.text}</T> : null}
              <T size={15} color={C.soft}>{date(todayIST(new Date(h.createdAt)))}</T>
              <T size={16} weight="semi" color={h.doneAt ? C.paid : C.soft}>{h.doneAt ? t(h.answer ? 'answerFrom' : 'helpDone') : waiting(h)}</T>
              {h.answer ? <T>{h.answer}</T> : null}
            </View>
          ))}
        </View>
      ) : null}
    </Page>
  );
}
