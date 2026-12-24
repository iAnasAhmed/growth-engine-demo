import { StoryView } from './components/StoryView';
import { EngineerLab } from './components/EngineerLab';
import type { Lang, StoryScenarioId, ViewMode } from './i18n';

export function ShopperJourney({
  lang,
  mode,
  scenario,
  onScenarioChange,
  onModeChange,
}: {
  lang: Lang;
  mode: ViewMode;
  scenario: StoryScenarioId;
  onScenarioChange: (next: StoryScenarioId) => void;
  onModeChange: (next: ViewMode) => void;
}) {
  if (mode === 'engineer') {
    return <EngineerLab lang={lang} onBackToStory={() => onModeChange('story')} />;
  }
  return (
    <StoryView
      lang={lang}
      scenario={scenario}
      onScenarioChange={onScenarioChange}
      onOpenEngineerLab={() => onModeChange('engineer')}
    />
  );
}
