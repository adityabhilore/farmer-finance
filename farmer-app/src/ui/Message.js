import { View } from 'react-native';
import { noticeLanguage, todayIST } from '@hishob/shared';
import { hideNotice, useStore } from '../store/store';
import { useI18n } from '../i18n';
import { C, POLA } from '../theme';
import { Icon } from './icons';
import { Button, T } from './kit';
import { Zigzag } from './pola';

/** The newest message from Hishob that the farmer has not closed yet. */
export function Message() {
  const { t, language } = useI18n();
  const notices = useStore((s) => s.notices);
  const hidden = useStore((s) => s.hiddenNotices);
  // The last day is checked here too: the phone may have been without internet since.
  const notice = notices.find((n) => !hidden.includes(n.id) && n.endsOn >= todayIST());
  if (!notice) return null;
  const { title, text } = notice.texts[noticeLanguage(notice.texts, language)];
  return (
    <View style={{ backgroundColor: POLA.blue, borderRadius: 14, overflow: 'hidden' }}>
      <Zigzag color={POLA.gulal} />
      <View style={{ padding: 18, paddingTop: 10, gap: 8 }}>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Icon name="horn" size={22} color={C.white} weight={2} />
          <T size={15} weight="semi" color={C.white}>{t('messageFrom')}</T>
        </View>
        <T size={22} weight="bold" color={POLA.amount} style={{ lineHeight: 30 }}>{title}</T>
        <T color={C.white}>{text}</T>
        <Button title={t('messageRead')} icon="check" onPress={() => hideNotice(notice.id)} style={{ marginTop: 6 }} />
      </View>
    </View>
  );
}
