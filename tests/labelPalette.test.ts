import { describe, expect, it, vi } from 'vitest';
import type { App, TFile } from 'obsidian';
import { parseBoardConfig } from '../src/core/boardConfig.ts';
import { defaultLabels, starterLabels } from '../src/core/labels.ts';
import { boardPalette } from '../src/obsidian/LabelPickerModal.ts';

function board(frontmatter: Record<string, unknown>) {
  const file = { path: 'Boards/House.md' } as TFile;
  const saved = vi.fn();
  const processFrontMatter = vi.fn(async (_file: TFile, edit: (fm: Record<string, unknown>) => void) => {
    const draft = structuredClone(frontmatter);
    edit(draft);
    Object.assign(frontmatter, draft);
  });
  const app = { fileManager: { processFrontMatter } } as unknown as App;
  return { palette: boardPalette(app, file, saved), saved, processFrontMatter, file };
}

describe('deleting labels from the board note', () => {
  it('reads the latest palette in the write and preserves concurrent additions, edits and unrelated properties', async () => {
    const fm = { labels: starterLabels(), 'label-next': 7, 'include-tags': ['house'], 'quick-filters': [{ id: 'urgent', labels: ['6'] }], 'previous-label-scheme': { '6': '#123456' } };
    const original = structuredClone(fm);
    const { palette, saved, processFrontMatter, file } = board(fm);
    fm.labels[0]!.name = 'Changed elsewhere';
    fm.labels.push({ id: '7', name: 'Added elsewhere', color: '#abcdef' });
    fm['label-next'] = 8;
    const result = await palette.deleteLabel('6');
    expect(result.labels.map(l => l.id)).toEqual(['1', '2', '3', '4', '5', '7']);
    expect(result.labels[0]!.name).toBe('Changed elsewhere');
    expect(fm.labels.at(-1)!.name).toBe('Added elsewhere');
    expect(fm['label-next']).toBe(8);
    expect(fm['include-tags']).toEqual(original['include-tags']);
    expect(fm['quick-filters']).toEqual(original['quick-filters']);
    expect(fm['previous-label-scheme']).toEqual(original['previous-label-scheme']);
    expect(processFrontMatter).toHaveBeenCalledWith(file, expect.any(Function));
    expect(saved).toHaveBeenCalledOnce();
  });

  it.each([undefined, 1, 30])('never reuses a deleted numeric ID, including a missing or outdated counter (%s)', async counter => {
    const fm: Record<string, unknown> = { labels: [{ id: '20', name: 'Retired', color: '#123456' }], 'label-next': counter };
    const { palette } = board(fm);
    await palette.deleteLabel('20');
    expect(parseBoardConfig('House', fm).config.labels).toEqual([]);
    const created = await palette.saveLabel({ id: '1', name: 'New', color: '#abcdef' }, 'create');
    expect(created.savedId).toBe(counter === 30 ? '30' : '21');
  });

  it('persists removal from an implicit legacy palette and safely repeats a stale deletion', async () => {
    const fm: Record<string, unknown> = { slug: 'house' };
    const { palette } = board(fm);
    await palette.deleteLabel('green');
    await palette.deleteLabel('green');
    expect(parseBoardConfig('House', fm).config.labels).toEqual(defaultLabels().slice(1));
    const edited = await palette.saveLabel({ id: 'red', name: 'Urgent', color: '#ae2e24' }, 'update');
    expect(edited.labels.find(l => l.id === 'red')!.name).toBe('Urgent');
    await expect(palette.saveLabel({ id: 'green', name: 'Stale', color: '#216e4e' }, 'update')).rejects.toThrow('removed');
  });

  it('leaves the palette intact on a failed write and refreshes only after a successful retry', async () => {
    const fm = { labels: starterLabels() };
    const { palette, saved, processFrontMatter } = board(fm);
    processFrontMatter.mockRejectedValueOnce(new Error('Read only'));
    await expect(palette.deleteLabel('6')).rejects.toThrow('Read only');
    expect(fm.labels).toEqual(starterLabels());
    expect(saved).not.toHaveBeenCalled();
    await palette.deleteLabel('6');
    expect(fm.labels).toHaveLength(5);
    expect(saved).toHaveBeenCalledOnce();
  });
});
