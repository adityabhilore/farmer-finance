import { View } from 'react-native';
import { privacyPolicy } from '@hishob/shared';
import { useStore } from '../src/store/store';
import { useI18n } from '../src/i18n';
import { C } from '../src/theme';
import { Heading, Page, T } from '../src/ui/kit';

export default function Privacy() {
  const { language, t } = useI18n();
  const info = useStore((s) => s.info);
  const { title, draft, intro, sections } = privacyPolicy(language, info);
  const note = info ? draft : t('OFFLINE'); // without the details nobody can say that it is a draft
  return (
    <Page title={title}>
      {note ? <T weight="semi" color={C.due}>{note}</T> : null}
      <T>{intro}</T>
      {sections.map((section) => (
        <View key={section.title} style={{ gap: 10 }}>
          <Heading>{section.title}</Heading>
          {section.points.map((point) => <T key={point}>{point}</T>)}
        </View>
      ))}
    </Page>
  );
}
