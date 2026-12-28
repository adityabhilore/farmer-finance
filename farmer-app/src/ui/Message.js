import { View } from 'react-native';
import { noticeLanguage, todayIST } from '@hishob/shared';
import { hideNotice, useStore } from '../store/store';
import { useI18n } from '../i18n';
import { C, POLA } from '../theme';
import { Icon } from './icons';
import { Button, T } from './kit';
import { Zigzag } from './pola';

const SHOW_ANSWER_MS = 14 * 86400_000; // so old answers do not come back on a new phone

/** The newest answer or message from Hishob that the farmer has not closed yet. */
export function Message() {
  const { t, language } = useI18n();
  const notices = useStore((s) => s.notices);
  const help = useStore((s) => s.help);
  const hidden = useStore((s) => s.hiddenNotices);
  const open = (row) => !hidden.includes(row.id);
  const answer = help.find((h) => open(h) && h.doneAt && Date.now() - Date.parse(h.doneAt) < SHOW_ANSWER_MS);
  // The last day is checked here too: the phone may have been without internet since.
  const notice = notices.find((n) => open(n) && n.endsOn >= todayIST());
  if (!answer && !notice) return null;
  const { id, from, title, text } = answer
    ? { id: answer.id, from: t('answerFrom'), title: answer.text ?? t(`help${answer.topic}`), text: answer.answer ?? t('helpDoneText') }
    : { id: notice.id, from: t('messageFrom'), ...notice.texts[noticeLanguage(notice.texts, language)] };
  return (
    <View style={{ backgroundColor: POLA.blue, borderRadius: 14, overflow: 'hidden' }}>
      <Zigzag color={POLA.gulal} />
      <View style={{ padding: 18, paddingTop: 10, gap: 8 }}>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Icon name="horn" size={22} color={C.white} weight={2} />
          <T size={15} weight="semi" color={C.white}>{from}</T>
        </View>
        <T size={22} weight="bold" color={POLA.amount} numberOfLines={3} style={{ lineHeight: 30 }}>{title}</T>
        <T color={C.white}>{text}</T>
        <Button title={t('messageRead')} icon="check" onPress={() => hideNotice(id)} style={{ marginTop: 6 }} />
      </View>
    </View>
  );
}
