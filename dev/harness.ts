import { planBulk, type BulkResult } from '../src/core/bulkTriage.ts';
import { renderBulkEditor } from '../src/ui/renderBulkEditor.ts';
import './browserDOM.ts';
import { uiElement } from '../src/ui/dom.ts';
import { promptText } from './promptText.ts';
import { renderBoardNameEditor, renderDuplicateBoardEditor, renderNewBoardEditor } from '../src/ui/renderBoardNameEditor.ts';
import { EXAMPLE_PROPERTY, EXAMPLES_FOLDER, exampleNote, templateFrontmatter } from '../src/core/boardTemplates.ts';
import { FEATURES, suggestedColorRules, unseenFeatures, type Feature } from '../src/core/whatsNew.ts';
import { renderWhatsNew, type WhatsNewOptions } from '../src/ui/renderWhatsNew.ts';
import { applyLabelScheme } from '../src/core/labelSchemes.ts';
import { destinationAdvice } from '../src/core/setup.ts';
import { prepareEditorModal } from '../src/ui/editorHeader.ts';
import { deleteLabelDefinition, saveLabelDefinition, setTaskLabels, taskLabels } from '../src/core/labels.ts';
import { renderLabelPicker } from '../src/ui/renderLabelPicker.ts';
import { activeQuickFilterIds, setActiveQuickFilterIds, setSubtaskCollapse } from '../src/core/collapse.ts';
import { previewIcon } from './icons.ts';
// Runs the real board model and renderer against an in-memory vault, for checking the UI in a browser.
import { applyEdit, buildBoard, planDrop, taskId, type BoardTask, type TaskEdit } from '../src/core/board.ts';
import { planDueDateSort } from '../src/core/dueSort.ts';
import { parseBoardConfig, untaggedColumn } from '../src/core/boardConfig.ts';
import { draftChanged, draftFromConfig, draftToFrontmatter } from '../src/core/boardDraft.ts';
import { propertyValueStrings } from '../src/core/filters.ts';
import { backlogCell, planNewTaskAtTop, buildNewTaskLine, finishNewTaskLine, insertUnderHeading } from '../src/core/newTask.ts';
import { renderBoardList, type BoardListHost } from '../src/ui/renderBoardList.ts';
import { renderBoardSettings, SETTINGS_TABS, type Section, type SettingsTarget } from '../src/ui/renderBoardSettings.ts';
import { addDays, todayISO } from '../src/core/dates.ts';
import { indentWidth, insertSubtask } from '../src/core/subtasks.ts';
import { reorderSubtaskBlocks } from '../src/core/reorderSubtasks.ts';
import { parseTaskLine, setClosedFallback, setPlacement, slugify } from '../src/core/taskLine.ts';
import { clearBulkSelection, isDragging, renderBoard, type RenderHost } from '../src/ui/renderBoard.ts';

const today = todayISO();
const d = (n: number) => addDays(today, n);

const files: Record<string, string[]> = {
  'Projects/Kitchen.md': [
    '# Kitchen #renovation',
    `- [ ] Repaint the kitchen ⏫ ➕ ${d(-6)} 📅 ${d(2)} #tt/house/doing/100`,
    `\t- [x] Buy primer ✅ ${d(-1)}`,
    `\t- [ ] Patch the walls 📅 ${d(-1)}`,
    '\t\t- [ ] Fill the nail holes',
    '\t\t- [ ] Sand the patches',
    '\t- [ ] Paint the trim 🔼',
    `- [ ] Review the [[Kitchen plan]] with the contractor 📅 ${d(-2)} #tt/house/waiting/100`,
    `- [ ] Get countertop quotes 🔼 📅 ${d(5)}`,
    `- [ ] Book the chimney sweep 📅 ${d(12)} #tt/house/backlog/100`,
    '\t- Shortlist',
    '\t\t- [ ] Call the sweep on Elm St',
    `- [x] Replace the furnace filter ➕ ${d(-9)} 📅 ${d(-1)} ✅ ${d(-1)} #tt/house/done/100`,
    `- [ ] Plan the garden beds 🔺 📅 ${d(30)}`,
    `- [ ] Clean out the garage 🔽 📅 ${d(90)}`,
    ...[1, 2, 3, 4, 5, 6].map((n) => `- [x] Fixed squeaky door ${n} ➕ ${d(-10)} 📅 ${d(-1)} ✅ ${d(-n % 6)}`),
  ],
  'Daily/Today.md': [
    `- [ ] Reply to the roofer about the estimate #house 📅 ${d(0)}`,
    '- [ ] Sketch the backyard layout #tt/house/doing/200',
    '- [ ] Read the dishwasher manual',
    `- [ ] Water the plants 🔁 every week 📅 ${d(1)} #tt/garden/doing`,
  ],
};
const frontmatter: Record<string, Record<string, unknown>> = {
  'Projects/Kitchen.md': { context: ['house'], status: 'active', tags: ['home/kitchen'] },
  'Daily/Today.md': { context: 'house', status: 'planned', tags: ['daily'] },
};

// Fixture-only stand-in. The plugin uses Obsidian's getAllTags Markdown-aware cache API.
function noteTags(path: string): string[] {
  const prose = (files[path] ?? []).filter((line) => !parseTaskLine(line)).join('\n');
  const inline = [...prose.matchAll(/(?:^|\s)#([\p{L}\p{N}_/-]+)/gu)].map((match) => match[1]!);
  return [...new Set([...propertyValueStrings(frontmatter[path]?.tags), ...inline]
    .map((tag) => tag.replace(/^#/, '').toLowerCase()).filter((tag) => !tag.startsWith('tt/')))];
}

// ?load=2000 swaps the sample notes for that many synthetic tasks, 100 to a note, shaped like the
// native load-test notes: a column tag on each, due dates from 5 days ago to 40 days ahead, and a
// subtask under every tenth. A fixed seed draws the same board every time.
const load = Math.max(0, Math.floor(Number(new URLSearchParams(location.search).get('load')) || 0));
// ?undated makes Backlog a No due date column, or another column with ?undated=Doing. A load board
// then leaves a third of its tasks undated, so the column has something in it.
const undatedColumn = new URLSearchParams(location.search).get('undated');
if (load) {
  for (const path of Object.keys(files)) delete files[path];
  let seed = 1;
  const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const columns = ['backlog', 'doing', 'waiting'];
  for (let n = 1; n <= load; n++) {
    const path = `Load/Load ${String(Math.ceil(n / 100)).padStart(2, '0')}.md`;
    const column = columns[Math.floor(random() * columns.length)]!;
    const lines = files[path] ??= [];
    const due = `📅 ${d(Math.floor(random() * 46) - 5)} `;
    lines.push(`- [ ] Synthetic load task ${n} ${undatedColumn !== null && n % 3 === 0 ? '' : due}#tt/house/${column}/${n * 100}`);
    if (n % 10 === 1) lines.push(`\t- [ ] Synthetic subtask of ${n}`);
  }
}

let { config, warnings } = parseBoardConfig('House', {
  slug: 'house',
  columns: ['Backlog', 'Doing', 'Waiting', 'Done'],
  'done-column': 'Done',
  'due-now': 7,
  'week-horizon': 4,
  'filter-properties': ['context: house'],
});
// A load board keeps the defaults, like the native one.
if (load) ({ config, warnings } = parseBoardConfig('House', { slug: 'house', columns: ['Backlog', 'Doing', 'Waiting', 'Done'], 'done-column': 'Done' }));
if (undatedColumn !== null) ({ config, warnings } = parseBoardConfig('House', { slug: 'house', columns: ['Backlog', 'Doing', 'Waiting', 'Done'], 'done-column': 'Done', 'undated-column': undatedColumn || 'Backlog', 'undated-scroll': new URLSearchParams(location.search).has('undated-scroll'), ...load ? {} : { 'filter-properties': ['context: house'] } }));
let collapsed: Record<string, boolean> = {};
let hideEmptyWeeks = false;
/** The board's search box text, as the plugin keeps it per open board. */
let search = '';

// Stands in for Obsidian's list parsing: a list item's parent is the nearest less-indented item above it.
function tasks(): BoardTask[] {
  const out: BoardTask[] = [];
  for (const [path, lines] of Object.entries(files)) {
    const open: { width: number; line: number; task: boolean }[] = [];
    lines.forEach((raw, line) => {
      if (!/^[\s>]*(?:[-*+]|\d+[.)])\s/.test(raw)) {
        if (raw.trim()) open.length = 0;
        return;
      }
      const width = indentWidth(raw);
      while (open.length > 0 && open[open.length - 1]!.width >= width) open.pop();
      const parent = [...open].reverse().find((o) => o.task);
      const parsed = parseTaskLine(raw);
      open.push({ width, line, task: parsed !== null });
      if (parsed) out.push({ ...parsed, id: taskId(path, line), path, line, raw, ...(parent && { parentId: taskId(path, parent.line) }) });
    });
  }
  return out;
}

const toggle = (line: string) => [setClosedFallback(line, !parseTaskLine(line)?.closed, today)];

function write(edits: Map<string, TaskEdit>): void {
  const byId = new Map(tasks().map((t) => [t.id, t]));
  const ordered = [...edits].map(([id, e]) => [byId.get(id)!, e] as const).sort((a, b) => b[0].line - a[0].line);
  for (const [task, edit] of ordered) files[task.path]!.splice(task.line, 1, ...applyEdit(task.raw, edit, config.slug, toggle));
}

let highlighted: string | null = null;

/** A dialog for the board name editors, over whatever is open, like Obsidian's modals. */
function nameDialog(fill: (body: HTMLElement, header: HTMLElement, close: () => void) => void): void {
  const dialog = uiElement(document, 'dialog'); dialog.className = 'name-dialog';
  const body = uiElement(document, 'div'); body.className = 'modal-content';
  dialog.append(body); document.body.append(dialog);
  const chrome = prepareEditorModal(dialog);
  const close = () => { chrome.destroy(); dialog.close(); dialog.remove(); };
  dialog.addEventListener('cancel', (event) => { event.preventDefault(); close(); });
  dialog.showModal();
  fill(body, chrome.header, close);
}

const host: RenderHost = {
  renderText: (el, task) => (el.textContent = task.text),
  icon: previewIcon,
  onSettings: (section) => openSettings(section),
  onWhatsNew: () => whatsNew(FEATURES),
  onRename: () => nameDialog((body, header, close) =>
    renderBoardNameEditor(body, header, config.name, previewIcon, async (name) => { config.name = name; render(); }, close)),
  onBulkAction: (selected, kind) => new Promise((resolve) => {
    const dialog = uiElement(document, 'dialog');
    const body = uiElement(document, 'div'); body.className = 'modal-content';
    dialog.append(body); document.body.append(dialog);
    const chrome = prepareEditorModal(dialog);
    let busy = false;
    let result: BulkResult | null = null;
    dialog.oncancel = (event) => { if (busy) event.preventDefault(); };
    dialog.onclose = () => { chrome.destroy(); dialog.remove(); resolve(result); };
    renderBulkEditor(body, chrome.header, config, kind, selected.length, previewIcon, async (action) => {
      const before = JSON.stringify(files);
      const edits = planBulk(selected, config, today, action);
      write(edits);
      const current = tasks();
      result = { tasks: selected.flatMap((t) => current.find((next) => next.id === t.id) ?? []), message: `${selected.length} updated.` };
      host.undo = { label: `${selected.length} tasks updated`, run: () => { clearBulkSelection(document.getElementById('board')!); Object.assign(files, JSON.parse(before) as typeof files); host.undo = undefined; render(); } };
      render();
      await Promise.resolve();
    }, () => { if (!busy) dialog.close(); }, (value) => { busy = value; });
    dialog.showModal();
  }),
  onColumnWidthsChange: (widths) => { config.columnWidths = widths; },
  onLabels: (task) => pickLabels(taskLabels(task.raw, config.slug), async (ids) => {
    const before = JSON.stringify(files);
    files[task.path]![task.line] = setTaskLabels(files[task.path]![task.line]!, config.slug, ids);
    offerUndo(before, 'Task labels updated'); render();
  }, () => document.querySelector<HTMLButtonElement>(`[data-board-focus="labels:${task.id}"]`)?.focus()),
  onComposerLabels: (selected, choose, onClose) => pickLabels(selected, async (ids) => choose(ids), onClose),
  sourceLabel: (task) => task.path.split('/').pop()!.replace(/\.md$/, ''),
  isCollapsed: (rowId) => collapsed[rowId] ?? (rowId === 'later' || rowId.startsWith('more:')),
  onToggleRow: (rowId) => {
    collapsed[rowId] = !host.isCollapsed(rowId);
    render();
  },
  onSetSubtasksCollapsed: (keys, value) => {
    collapsed = setSubtaskCollapse(collapsed, keys, value);
    render();
  },
  onArrangeMenu: (_anchor, choices, choose, onClose) => {
    const dialog = uiElement(document, 'dialog');
    dialog.setAttribute('aria-label', 'Arrange');
    const titles = { collapse: 'Collapse all subtasks', expand: 'Expand all subtasks', completed: 'Show completed subtasks', sort: 'Sort by due date' } as const;
    for (const choice of choices) {
      const item = uiElement(document, 'button');
      item.className = 'move-item';
      item.textContent = titles[choice];
      if (choice === 'completed') {
        item.setAttribute('role', 'menuitemcheckbox');
        item.setAttribute('aria-checked', String(!config.hideCompletedSubtasks));
      }
      item.onclick = () => { dialog.close(); choose(choice); };
      dialog.append(item);
    }
    dialog.onclose = () => { dialog.remove(); onClose(); };
    dialog.onclick = (event) => { if (event.target === dialog) dialog.close(); };
    document.body.append(dialog);
    dialog.showModal();
  },
  onQuickFiltersMenu: (_anchor, items, select, onClose) => {
    const dialog = uiElement(document, 'dialog'); dialog.className = 'move-sheet'; dialog.setAttribute('aria-label', 'Quick filters');
    for (const filter of items) {
      const item = uiElement(document, 'button'); item.className = 'move-item';
      item.setAttribute('role', 'menuitemcheckbox'); item.setAttribute('aria-checked', String(filter.active));
      item.append(filter.title); item.onclick = () => { dialog.close(); select(filter.id); }; dialog.append(item);
    }
    dialog.onclose = () => { dialog.remove(); onClose(); };
    dialog.onclick = (event) => { if (event.target === dialog) dialog.close(); };
    document.body.append(dialog); dialog.showModal();
  },
  onSetQuickFilters: (ids) => {
    collapsed = setActiveQuickFilterIds(collapsed, ids);
    render();
  },
  onSearch: (query) => { search = query; render(); },
  onHideEmptyWeeks: (hide) => { hideEmptyWeeks = hide; render(); },
  onShowCompletedSubtasks: (show) => {
    config = { ...config, hideCompletedSubtasks: !show };
    render();
  },
  onSortByDueDate: () => {
    const before = JSON.stringify(files);
    // Whole cells, as the plugin sorts them, including cards a quick filter hides.
    const edits = planDueDateSort(buildBoard(tasks(), config, today, (path) => frontmatter[path], noteTags, [], '', hideEmptyWeeks));
    if (edits.size === 0) return;
    write(edits);
    offerUndo(before, `${edits.size === 1 ? '1 card' : `${edits.size} cards`} sorted by due date`);
    render();
  },
  onDrop: (id, target) => {
    const before = JSON.stringify(files);
    const edits = planDrop(model(), id, target);
    (window as unknown as { lastDrop: unknown }).lastDrop = { id, target, edits: Object.fromEntries(edits) };
    write(edits);
    offerUndo(before, 'Task moved');
    render();
  },
  onReorderSubtask: (move) => {
    const before = JSON.stringify(files);
    const result = reorderSubtaskBlocks(files[move.parent.path]!.join('\n'), move.parent.line,
      move.siblings.map(task => task.line), move.siblings.find(task => task.id === move.taskId)!.line,
      move.siblings.find(task => task.id === move.beforeId)?.line ?? null);
    files[move.parent.path] = result.content.split('\n');
    highlighted = taskId(move.parent.path, result.line);
    const focused = document.activeElement as HTMLElement | null;
    if (focused?.dataset.boardFocus === `subtask:${move.taskId}`) focused.dataset.boardFocus = `subtask:${highlighted}`;
    offerUndo(before, 'Subtask reordered'); render();
  },
  onToggle: (task) => {
    const before = JSON.stringify(files);
    files[task.path]!.splice(task.line, 1, ...toggle(task.raw));
    offerUndo(before, task.closed ? 'Task reopened' : 'Task completed');
    render();
  },
  onEdit: (task) => {
    void promptText('Edit task line (stands in for the Tasks modal)', task.raw).then((next) => {
      if (next === null) return;
      files[task.path]![task.line] = next; render();
    });
  },
  onOpenSource: (task, _newTab) => {
    highlighted = task.id;
    render();
  },
  onDragEnd: () => undefined,
  onAddTask: (target, text, detailed, labels) => addTask(model(), target, text, detailed, labels),
  onAddSubtask: async (parent, text, detailed) => {
    let line: string | null = buildNewTaskLine(text, { created: today });
    if (detailed) {
      const edited = await promptText('Subtask line (stands in for the Tasks modal)', buildNewTaskLine(text, {}));
      line = edited ? finishNewTaskLine(edited, { created: today }) : null;
    }
    if (!line || !parseTaskLine(line)?.text) return false;
    files[parent.path] = insertSubtask(files[parent.path]!.join('\n'), parent.line, line, '\t').split('\n');
    render();
    return true;
  },
  // A plain list standing in for Obsidian's menu (a bottom sheet on phones).
  onMoveMenu: (task, choices, _evt, onClose) => {
    const dialog = document.getElementById('move') as HTMLDialogElement;
    let moved = false;
    dialog.onclose = () => onClose?.(moved);
    const list = dialog.querySelector<HTMLElement>('.move-list')!;
    list.replaceChildren();
    for (const [title, group] of [['Move to column', choices.columns], ['Move to row', choices.rows]] as const) {
      const label = uiElement(document, 'div');
      label.className = 'move-label';
      label.textContent = title;
      list.append(label);
      for (const choice of group) {
        const item = uiElement(document, 'button');
        item.className = 'move-item';
        item.disabled = choice.current;
        item.append(choice.current ? `${choice.label} ✓` : choice.label);
        if (choice.detail) item.append(Object.assign(uiElement(document, 'span'), { className: 'tt-menu-detail', textContent: choice.detail }));
        item.onclick = () => {
          moved = true;
          host.onDrop(task.id, choice.target);
          dialog.close();
        };
        list.append(item);
      }
    }
    dialog.onclick = (e) => { if (e.target === dialog) dialog.close(); };
    dialog.showModal();
  },
};

// Mirrors QuickAdd: today's note (here Daily/Today.md) under its "## Tasks" heading, at the top of its cell.
async function addTask(m: ReturnType<typeof model>, target: { rowId: string; columnId: string }, text: string, detailed: boolean, labels: string[]): Promise<boolean> {
  const fields = {
    due: m.rows.find((r) => r.id === target.rowId)?.dropDate ?? null,
    created: today,
    placement: { slug: config.slug, column: target.columnId },
    labels,
  };
  let line: string | null = buildNewTaskLine(text, fields);
  if (detailed) {
    const edited = await promptText('Task line (stands in for the Tasks modal)', buildNewTaskLine(text, { due: fields.due }));
    line = edited ? finishNewTaskLine(edited, fields) : null;
  }
  if (!line || !parseTaskLine(line)?.text) return false;
  const plan = planNewTaskAtTop(line, m);
  for (const task of Object.values(m.cells).flatMap((columns) => Object.values(columns).flat())) {
    const edit = plan.edits.get(task.id);
    if (edit) files[task.path]![task.line] = setPlacement(task.raw, config.slug, edit.column!, edit.sort);
  }
  line = plan.line;
  const path = 'Daily/Today.md';
  files[path] = insertUnderHeading(files[path]!.join('\n'), '## Tasks', [line]).split('\n');
  render();
  return true;
}

/** Stands in for LabelPickerModal; `saveSelection` decides what choosing does. */
function pickLabels(selected: string[], saveSelection: (ids: string[]) => Promise<void>, onClose: () => void): void {
  const dialog = uiElement(document, 'dialog'); dialog.className = 'tt-label-modal';
  const body = uiElement(document, 'div'); body.className = 'modal-content';
  dialog.append(body); document.body.append(dialog);
  const chrome = prepareEditorModal(dialog);
  dialog.onclose = () => { chrome.destroy(); dialog.remove(); onClose(); };
  const close = () => { if (!picker.back()) dialog.close(); };
  dialog.onclick = (event) => { if (event.target === dialog) close(); };
  dialog.oncancel = (event) => { event.preventDefault(); close(); };
  const picker = renderLabelPicker(body, config.labels, selected, {
    header: chrome.header, onClose: () => dialog.close(),
    showSearch: new URLSearchParams(location.search).has('label-search'),
    icon: previewIcon,
    previousScheme: config.previousLabelScheme,
    saveScheme: async (id) => {
      const next = applyLabelScheme({ labels: config.labels, previous: config.previousLabelScheme }, id);
      config.labels = next.labels; config.previousLabelScheme = next.previous;
      render(); return next;
    },
    saveSelection,
    saveLabel: async (label, intent) => {
      const result = saveLabelDefinition(config.labels, label, intent, config.labelNext);
      config.labels = result.labels; config.labelNext = result.next;
      render(); return result;
    },
    deleteLabel: async (id) => {
      const result = deleteLabelDefinition(config.labels, id, config.labelNext);
      config.labels = result.labels; config.labelNext = result.next;
      render(); return result;
    },
  });
  dialog.showModal();
}

// What's new, as the toolbar opens it. `update` is how an update opens it by itself, which ?whats-new shows.
function whatsNew(features: Feature[], update?: WhatsNewOptions['update']): void {
  nameDialog((body, header, close) => renderWhatsNew(body, header, {
    features, update,
    tryFeature: (kind) => { if (kind === 'create-board') sidebarHost.onCreateBoard(); else openSettings('color-rules'); },
    setting: () => ({
      checked: config.undatedScroll, available: !!config.undatedColumn,
      save: async (on) => { config = { ...config, undatedScroll: on }; render(); return true; },
    }),
  }, previewIcon, close));
}
if (new URLSearchParams(location.search).has('whats-new')) {
  whatsNew(unseenFeatures('1.4.1', FEATURES[0]!.version), {
    version: FEATURES[0]!.version, hidden: false,
    setHidden: async (hidden) => { (window as unknown as { whatsNewHidden: boolean }).whatsNewHidden = hidden; return true; },
  });
}

// ?sidebar shows the boards sidebar beside the board. Only House has tasks here; the other board is for switching.
// ?sidebar=empty shows it as a new vault does, with no boards and the templates, until a board is created.
// ?sidebar=elsewhere shows it after the boards folder setting was lost, offering the folders that hold boards.
const sidebar = new URLSearchParams(location.search).has('sidebar');
const lostFolder = new URLSearchParams(location.search).get('sidebar') === 'elsewhere';
let noBoards = lostFolder || new URLSearchParams(location.search).get('sidebar') === 'empty';
let openBoardPath = 'Task Trellis/House.md';
const sidebarHost: BoardListHost = {
  icon: previewIcon,
  // Makes the board here instead of in a vault: the example board's tasks join the harness's notes.
  onCreateBoard: (chosen) => nameDialog((body, header, close) => renderNewBoardEditor(body, header,
    { examplesPath: (name) => `${EXAMPLES_FOLDER}/${name || 'Example board'}.md`, template: chosen, today }, previewIcon, async (name, template) => {
      noBoards = false;
      const slug = slugify(name);
      const examples = template === 'example' ? `${EXAMPLES_FOLDER}/${name}.md` : '';
      if (examples) {
        const note = exampleNote(slug, name, today);
        files[examples] = note.split('\n');
        frontmatter[examples] = { [EXAMPLE_PROPERTY]: slug };
      }
      ({ config, warnings } = parseBoardConfig(name, templateFrontmatter(template, slug, examples)));
      render();
    }, close)),
  onOpenBoard: (path) => { openBoardPath = path; render(); },
  onUseFolder: () => { noBoards = false; render(); },
  // Whole cells, as QuickAdd.addToBacklog builds them, including cards a quick filter hides.
  onAddTask: (_path, text, detailed, labels) =>
    addTask(buildBoard(tasks(), config, today, (path) => frontmatter[path], noteTags), backlogCell(config)!, text, detailed, labels),
  onComposerLabels: (_path, selected, choose, onClose) => pickLabels(selected, async (ids) => choose(ids), onClose),
};

function renderSidebar(): void {
  const root = document.getElementById('board-list')!;
  root.hidden = !sidebar;
  if (!sidebar) return;
  const cell = backlogCell(config)!;
  renderBoardList(root, noBoards ? [] : [
    { path: 'Task Trellis/Garden.md', name: 'Garden', folder: 'Task Trellis' },
    { path: 'Task Trellis/House.md', name: 'House', folder: 'Task Trellis' },
  ], noBoards ? null : openBoardPath === 'Task Trellis/House.md' ? { path: openBoardPath, place: cell.place, labels: { palette: config.labels, shape: config.labelShape } } : null, sidebarHost,
    noBoards && lostFolder ? { boardsFolder: 'Task Trellis', elsewhere: [{ folder: 'Work/Boards', count: 2 }, { folder: 'Home', count: 1 }] } : undefined);
}

function offerUndo(before: string, label: string): void {
  const after = JSON.stringify(files);
  host.undo = { label, run: () => {
    if (JSON.stringify(files) === after) {
      for (const path of Object.keys(files)) delete files[path];
      Object.assign(files, JSON.parse(before));
    }
    host.undo = undefined; render();
  } };
}

function model() {
  return buildBoard(tasks(), config, today, (path) => frontmatter[path], noteTags, activeQuickFilterIds(collapsed), search, hideEmptyWeeks);
}

function render(): void {
  renderBoard(document.getElementById('board')!, model(), host, { warnings, info: [`Harness · today is ${today}`] });
  renderSidebar();
  const src = document.getElementById('source')!;
  src.replaceChildren();
  // A load board leaves its thousands of lines out, so measurements count only the board.
  if (load) return;
  for (const [path, lines] of Object.entries(files)) {
    const h = uiElement(document, 'h4');
    h.textContent = path;
    src.append(h);
    lines.forEach((line, i) => {
      const row = uiElement(document, 'div');
      row.className = `src-line${highlighted === `${path}:${i}` ? ' is-highlighted' : ''}`;
      row.textContent = line;
      src.append(row);
    });
  }
}


/** The tab showing when the settings last closed, as the plugin settings remember it. */
let lastSettingsTab: Section = SETTINGS_TABS[0].id;

function openSettings(initialSection: SettingsTarget = lastSettingsTab): void {
  const dialog = document.getElementById('settings') as HTMLDialogElement;
  const body = dialog.querySelector<HTMLElement>('.modal-content')!;
  const chrome = prepareEditorModal(dialog);
  const keys = document.getElementById('property-keys')!;
  keys.replaceChildren(
    ...[...new Set(Object.values(frontmatter).flatMap((fm) => Object.keys(fm)))].map((k) => {
      const o = uiElement(document, 'option');
      o.value = k;
      return o;
    }),
  );
  // Mirrors the native modal: explicit save, with cancel/escape discarding the draft.
  const original = config;
  const draft = draftFromConfig(original);
  // As What's new's Add suggested color rules… does.
  if (initialSection === 'color-rules') draft.colorRules.push(...suggestedColorRules(draft.colorRules));
  let discard = false;
  const tryClose = (save = false) => {
    if (!discard && save) {
      const r = draftToFrontmatter(draft, original);
      if (r.errors.length > 0) {
        form.showErrors(r.errors);
        return;
      }
      if (draftChanged(draft, original)) {
        for (const t of tasks()) {
          const p = t.placements[original.slug];
          const to = p && r.renames.get(p.column);
          if (p && to) files[t.path]![t.line] = setPlacement(t.raw, original.slug, to, p.sort);
        }
        ({ config, warnings } = parseBoardConfig('House', { slug: original.slug, labels: config.labels, 'previous-label-scheme': config.previousLabelScheme, 'column-widths': config.columnWidths, ...r.frontmatter }));
        (window as unknown as { lastSave: unknown }).lastSave = r.frontmatter;
      }
    }
    if (save) saves++;
    lastSettingsTab = form.section();
    form.destroy(); chrome.destroy();
    dialog.close();
    render();
  };
  const suggest = (input: HTMLInputElement, values: () => string[]) => {
    const list = uiElement(document, 'datalist'); list.id = `suggest-${++suggestId}`;
    input.setAttribute('list', list.id);
    const update = () => list.replaceChildren(...values().map((value) => {
      const option = uiElement(document, 'option'); option.value = value; return option;
    }));
    input.onfocus = update; update(); dialog.append(list);
    return () => list.remove();
  };
  const form = renderBoardSettings(body, draft, original, {
    initialSection,
    destinationAdvice: (draft) => destinationAdvice(parseBoardConfig(original.name, { slug: original.slug, ...draftToFrontmatter(draft, original).frontmatter }).config,
      { kind: 'note', note: 'Daily/Today.md', heading: '' }, {
        dailyAvailable: true, excluded: (path) => path.startsWith('Task Trellis/'),
        metadata: (path) => ({ frontmatter: frontmatter[path], tags: noteTags(path) }),
      }),
    header: chrome.header,
    icon: previewIcon,
    attachKeySuggest: (input) => suggest(input, () => [...new Set(Object.values(frontmatter).flatMap(Object.keys))]),
    attachValueSuggest: (input, key) => suggest(input, () => [...new Set(Object.values(frontmatter).flatMap((fm) => {
      const value = fm[key()]; return value == null ? [] : (Array.isArray(value) ? value : [value]).map(String);
    }))]),
    attachTagSuggest: (input) => suggest(input, () => [...new Set([...tasks().flatMap((t) => t.tags), ...Object.keys(files).flatMap(noteTags)])].sort()),
    attachFolderSuggest: (input) => suggest(input, () => ['Projects', 'Daily']),
    taggedTasks: (id) => tasks().filter((t) => t.placements[original.slug]?.column === id),
    onDiscard: () => {
      discard = true;
      tryClose();
    },
    onSave: () => tryClose(true),
    onRenameBoard: () => host.onRename?.(),
    // Shows the editor; the harness has no vault to copy the board into (see DuplicateBoardModal).
    onDuplicateBoard: () => nameDialog((body, header, close) => renderDuplicateBoardEditor(body, header, `${config.name} copy`,
      { name: config.name, start: untaggedColumn(config).label, unsaved: draftChanged(draft, original) }, previewIcon,
      async (name) => { (window as unknown as { lastDuplicate: string }).lastDuplicate = name; }, close)),
    // Shows the button; the confirmation and trashing are Obsidian's (DeleteBoardModal).
    onDeleteBoard: () => undefined,
  });
  dialog.oncancel = (e) => {
    e.preventDefault();
    tryClose();
  };
  dialog.onclick = (e) => {
    if (e.target === dialog) tryClose();
  };
  dialog.querySelector<HTMLButtonElement>('.modal-close-button')!.onclick = () => tryClose();
  dialog.showModal();
}

let saves = 0;
let suggestId = 0;

document.getElementById('open-settings')!.addEventListener('click', () => openSettings());
/** Obsidian marks its theme with a class on the body, which the dark card tint keys off. */
function setTheme(theme: string): void {
  document.documentElement.dataset.theme = theme;
  document.body.classList.toggle('theme-dark', theme === 'dark');
  document.body.classList.toggle('theme-light', theme !== 'dark');
}
setTheme(document.documentElement.dataset.theme ?? 'dark');
document.getElementById('theme')!.addEventListener('change', (event) => setTheme((event.target as HTMLSelectElement).value));
document.getElementById('show-source')!.addEventListener('change', (event) => {
  document.getElementById('source')!.hidden = !(event.target as HTMLInputElement).checked;
});
Object.assign(window, { files, render, model, planDrop, today, openSettings, isDragging, closes: () => saves });
render();
