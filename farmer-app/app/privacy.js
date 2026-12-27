import { View } from 'react-native';
import { privacyPolicy } from '@hishob/shared';
import { useI18n } from '../src/i18n';
import { C } from '../src/theme';
import { Heading, Page, T } from '../src/ui/kit';

export default function Privacy() {
  const { language } = useI18n();
  const { title, draft, intro, sections } = privacyPolicy(language);
  return (
    <Page title={title}>
      {draft ? <T weight="semi" color={C.due}>{draft}</T> : null}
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
