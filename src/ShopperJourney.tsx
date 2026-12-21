import { StoryView } from './components/StoryView';
import { EngineerLab } from './components/EngineerLab';
import type { Lang, ViewMode } from './i18n';

export function ShopperJourney({
  lang,
  mode,
  onModeChange,
}: {
  lang: Lang;
  mode: ViewMode;
  onModeChange: (next: ViewMode) => void;
}) {
  if (mode === 'engineer') {
    return <EngineerLab lang={lang} onBackToStory={() => onModeChange('story')} />;
  }
  return <StoryView lang={lang} onOpenEngineerLab={() => onModeChange('engineer')} />;
}
