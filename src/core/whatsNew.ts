import { parseBoardConfig } from './boardConfig.ts';
import { draftFromConfig, type DraftColorRule } from './boardDraft.ts';
import { LABEL_COLORS } from './labels.ts';

/** What a feature's button in What’s new does. */
export type FeatureAction = { kind: 'create-board' | 'color-rules'; label: string };

/** A board setting that a feature's checkbox in What’s new changes, saved as soon as it changes. */
export type FeatureSetting = {
  kind: 'undated-scroll';
  label: string;
  /** Why the box is disabled on a board that can't use the setting. */
  unavailable: string;
};

/** A feature worth pointing out after an update, and from the board's toolbar for good. */
export type Feature = { version: string; name: string; description: string; action?: FeatureAction; setting?: FeatureSetting };

/** Said wherever a board can't use No due date column scrolls. */
export const NO_UNDATED_COLUMN = 'This board has no No due date column. Choose one under Settings, in Setup.';

/**
 * Newest first. Each release that adds something users should try adds it here, with the release's
 * version, so the update shows it once (see docs/releasing.md).
 */
export const FEATURES: Feature[] = [
  {
    version: '1.5.0', name: 'Hide empty weeks',
    description: 'Select Hide empty weeks beside Arrange to skip ahead to weeks with matching cards. Due now and the rest of this week stay visible. Select it again to bring back the empty weeks.',
  },
  {
    version: '1.5.0', name: 'Single select quick filters',
    description: 'In Settings → Quick filters, expand a filter and turn on Single select to use it on its own. Selecting any other quick filter clears it.',
  },
  {
    version: '1.5.0', name: 'Delete a label',
    description: 'Open Labels, select the pencil beside a label, then choose Delete label… and confirm. The label disappears from this board’s cards. Its tags stay in your task notes.',
  },
  {
    version: '1.4.0', name: 'Board templates',
    description: 'Create board can start a weekly planner, a project, an Eisenhower matrix, or an example board full of sample tasks to try things out, and shows a preview of each.',
    action: { kind: 'create-board', label: 'Create board…' },
  },
  {
    version: '1.4.0', name: 'Patterns and opacity for color rules',
    description: 'Color rules can tint cards with stripes, dots, a grid or checks as well as solid color, at any opacity, and colors mix with hue, saturation and lightness sliders.',
    action: { kind: 'color-rules', label: 'Add suggested color rules…' },
  },
  {
    version: '1.4.0', name: 'Scroll a No due date column on its own',
    description: 'With several columns showing, a No due date column can stay in view below the column headers and scroll separately from the rows beside it. It’s off until you turn it on, here or under Settings, in Appearance.',
    setting: { kind: 'undated-scroll', label: 'Scroll this board’s No due date column on its own', unavailable: NO_UNDATED_COLUMN },
  },
  {
    version: '1.3.0', name: 'Search cards',
    description: 'Type in Search cards…, or press Cmd/Ctrl+F on a board, to find cards by their text, note name or labels.',
  },
];

/** Every release's notes, older ones included. Publishing a release puts its notes there (see docs/releasing.md). */
export const RELEASE_NOTES_URL = 'https://github.com/mason-bryant/obsidian-task-trellis/releases';

/** Orders `1.10.0` after `1.9.2`. Missing parts count as 0. */
export function compareVersions(a: string, b: string): number {
  const parts = (v: string) => v.split('.').map((n) => parseInt(n, 10) || 0);
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d) return d;
  }
  return 0;
}

/** The features added after `seen`, up to the running version, to show once after an update. */
export function unseenFeatures(seen: string, version: string): Feature[] {
  return FEATURES.filter((f) => compareVersions(f.version, seen) > 0 && compareVersions(f.version, version) <= 0);
}

const SUGGESTED_COLOR_RULES = [
  { name: 'Overdue', color: LABEL_COLORS[3].color, pattern: 'stripes', due: ['overdue'] },
  { name: 'Due today', color: LABEL_COLORS[2].color, due: ['today'] },
  { name: 'High priority', color: LABEL_COLORS[4].color, pattern: 'dots', priority: ['highest', 'high'] },
];

/** Starter color rules for a board's settings draft, leaving out any whose name the board already uses. */
export function suggestedColorRules(existing: { name: string }[]): DraftColorRule[] {
  const taken = new Set(existing.map((r) => r.name.trim().toLowerCase()));
  const rules = draftFromConfig(parseBoardConfig('Suggestions', { 'color-rules': SUGGESTED_COLOR_RULES }).config).colorRules;
  return rules.filter((r) => !taken.has(r.name.toLowerCase()));
}
