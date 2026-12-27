import { BulkEditModal } from './BulkEditModal.ts';
import { looksLikeBoard } from '../core/boardFolders.ts';
import { planBulk, type BulkAction, type BulkResult } from '../core/bulkTriage.ts';
import { isColumnResizing } from '../ui/columnResize.ts';
import { parseColumnWidths } from '../core/columnWidths.ts';
import { FM } from '../core/boardConfig.ts';
import { taskLabels } from '../core/labels.ts';
import { boardPalette, LabelPickerModal, pickComposerLabels } from './LabelPickerModal.ts';
import { Component, FileView, MarkdownRenderer, Menu, parseLinktext, Scope, setIcon, type TFile, type WorkspaceLeaf } from 'obsidian';
import { buildBoard, planDrop, planPromotion, type BoardModel, type BoardTask, type DropTarget, type MoveChoice } from '../core/board.ts';
import { planDueDateSort } from '../core/dueSort.ts';
import { missingRequiredPropertyKeys } from '../core/filters.ts';
import { todayISO } from '../core/dates.ts';
import { parseTaskLine } from '../core/taskLine.ts';
import { clearBulkSelection, disposeBoardSelection, isDragging, renderBoard, type RenderHost } from '../ui/renderBoard.ts';
import type { BoardEntry } from './BoardRegistry.ts';
import { BoardSettingsModal } from './BoardSettingsModal.ts';
import { WhatsNewModal } from './WhatsNewModal.ts';
import { FEATURES, type Feature, type FeatureAction } from '../core/whatsNew.ts';
import type { WhatsNewOptions } from '../ui/renderWhatsNew.ts';
import { RenameBoardModal } from './RenameBoardModal.ts';
import { recoverDraft } from './recoverDraft.ts';
import { notice } from './notice.ts';
import { noteTags } from './noteTags.ts';
import { UndoFailed, type UndoAction } from './TaskWriter.ts';
import type TaskTrellisPlugin from '../../main.ts';

export const VIEW_TYPE_BOARD = 'task-trellis-board';

const STALENESS_CHECK_MS = 2_000;

/** Up to three tasks by name, then how many more, for a status that says which tasks it means. */
function namedTasks(tasks: BoardTask[]): string {
  const shown = tasks.slice(0, 3).map((task) => `“${task.text.length > 40 ? `${task.text.slice(0, 39)}…` : task.text}”`);
  return tasks.length > 3 ? `${shown.join(', ')} and ${tasks.length - 3} more` : shown.join(', ');
}

/** A board note shown as a board. The note's front matter is the board's configuration. */
export class BoardView extends FileView {
  allowNoFile = false;
  private board: BoardEntry | null = null;
  private model: BoardModel | null = null;
  private today = todayISO();
  /** Lines a drop is writing, keyed by task id, until the index re-reads the line (`from` is the line before). */
  private pending = new Map<string, { raw: string; from: string }>();
  private renderQueued = false;
  private cancelRender: (() => void) | null = null;
  private stopped = false;
  /** Index version the board was last drawn from. */
  private renderedVersion = -1;
  /** Owns the markdown rendered into cards; replaced on every redraw. */
  private textScope: Component | null = null;
  private undoAction: { label: string; action: UndoAction; ids: string[] } | null = null;
  /** One Undo control per action, so the board says each action once however often it redraws. */
  private undoControls = new WeakMap<object, NonNullable<RenderHost['undo']>>();
  private highlightIds = new Set<string>();
  private highlightUntil = 0;
  /** The search box's text. It lasts while this board stays open here, and isn't saved. */
  private search = '';

  constructor(
    leaf: WorkspaceLeaf,
    private plugin: TaskTrellisPlugin,
  ) {
    super(leaf);
  }

  getViewType(): string {
    return VIEW_TYPE_BOARD;
  }

  getIcon(): string {
    return 'kanban';
  }

  getDisplayText(): string {
    return this.file?.basename ?? 'Task Trellis';
  }

  /**
   * No: a note opened in this tab, as from the file explorer or a link, goes back to Obsidian, which
   * opens it in the editor, or as a board when it's a board note. Accepting Markdown here showed
   * every note as a board.
   */
  canAcceptExtension(_extension: string): boolean {
    return false;
  }

  onload(): void {
    super.onload();
    this.stopped = false;
    this.register(() => {
      this.stopped = true;
      disposeBoardSelection(this.contentEl);
      this.cancelRender?.();
      this.cancelRender = null;
      this.renderQueued = false;
    });
    this.contentEl.addClass('task-trellis-view');
    // Cmd/Ctrl+F searches the board, as it searches a note in the editor.
    this.scope = new Scope(this.app.scope);
    this.scope.register(['Mod'], 'f', () => {
      const field = this.contentEl.querySelector<HTMLInputElement>('.tt-board-search-input');
      if (!field) return true;
      field.focus(); field.select();
      return false;
    });
    this.addAction('settings', 'Board settings', () => {
      if (this.file) new BoardSettingsModal(this.app, this.plugin, this.file, this.plugin.boards.entry(this.file).config).open();
    });
    this.registerEvent(
      this.plugin.index.on('updated', () => {
        const current = new Map(this.plugin.index.all().map((t) => [t.id, t.raw]));
        for (const [id, entry] of this.pending) if (current.get(id) !== entry.from) this.pending.delete(id);
        this.queueRender();
      }),
    );
    this.registerEvent(
      this.app.metadataCache.on('changed', (file) => {
        if (file === this.file) this.queueRender();
      }),
    );
    // Safety net for a missed redraw, and the midnight rollover. Only compares numbers; changes
    // themselves (including edits made outside Obsidian) arrive through the index's events.
    this.registerInterval(
      window.setInterval(() => {
        if (this.plugin.index.version !== this.renderedVersion || todayISO() !== this.today) this.queueRender();
      }, STALENESS_CHECK_MS),
    );
  }

  async onLoadFile(file: TFile): Promise<void> {
    const inBoardsFolder = this.plugin.boards.isBoardPath(file.path);
    // Only boards belong here. Anything else opens in the editor, untouched. A board note outside the
    // boards folder, as when its setting was lost, still shows, so a restored tab keeps its board.
    if (!inBoardsFolder && !looksLikeBoard(this.app.metadataCache.getFileCache(file)?.frontmatter)) {
      void this.leaf.setViewState({ type: 'markdown', state: { file: file.path } }).catch((error: unknown) => {
        console.error('[Task Trellis] opening the note in the editor failed', error);
      });
      return;
    }
    const entry = this.plugin.boards.entry(file);
    // The slug is fixed once, and only in the boards folder, so placement tags and hotkeys keep working after a rename.
    if (inBoardsFolder && entry.slugMissing) {
      await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
        fm.slug = entry.config.slug;
      });
    }
    this.render();
  }

  async onUnloadFile(): Promise<void> {
    disposeBoardSelection(this.contentEl);
    this.contentEl.empty();
    this.board = null;
    this.model = null;
    this.undoAction = null;
    this.search = '';
    this.pending.clear();
  }

  async onRename(file: TFile): Promise<void> {
    await super.onRename(file);
    this.render();
  }

  queueRender(): void {
    if (this.stopped || this.renderQueued) return;
    this.renderQueued = true;
    // The board's own window: the main window's frames pause while it is hidden, which would
    // stall a board in another window.
    const win = this.containerEl.win;
    const frame = win.requestAnimationFrame(() => {
      this.cancelRender = null;
      this.renderQueued = false;
      // Redrawing mid-drag would drop the dragged element; onDragEnd catches up.
      if (!isDragging() && !isColumnResizing(this.contentEl)) this.render();
    });
    this.cancelRender = () => win.cancelAnimationFrame(frame);
  }

  /** A notice about this board, also said from its live region. */
  private alert(message: string): void {
    notice(this.app, message, { alert: true, region: this.contentEl });
  }

  private undoControl(): RenderHost['undo'] {
    const entry = this.undoAction;
    if (!entry) return undefined;
    let control = this.undoControls.get(entry);
    if (!control) {
      control = { label: entry.label, run: () => void this.undo() };
      this.undoControls.set(entry, control);
    }
    return control;
  }

  /** What’s new, whose buttons try each feature on this board. An update sets `update` when it opens this by itself. */
  openWhatsNew(features: Feature[], update?: WhatsNewOptions['update']): void {
    const modal: WhatsNewModal = new WhatsNewModal(this.app, {
      features, update,
      tryFeature: (kind) => this.tryFeature(kind),
      setting: () => {
        const config = this.file ? this.plugin.boards.entry(this.file).config : null;
        return { checked: config?.undatedScroll ?? false, available: !!config?.undatedColumn, save: (on) => this.setUndatedScroll(on, modal.contentEl) };
      },
    }, () => this.refocus('whats-new'));
    modal.open();
  }

  /** What’s new's checkbox for No due date column scrolls. Saved in the board note; the board redraws once the note has changed. */
  private async setUndatedScroll(on: boolean, region: HTMLElement): Promise<boolean> {
    const file = this.file;
    if (!file) return false;
    try {
      await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => { fm[FM.undatedScroll] = on; });
      return true;
    } catch (error) {
      console.error('[Task Trellis] saving how the No due date column scrolls failed', error);
      notice(this.app, 'Task Trellis: could not change how the No due date column scrolls. Nothing was saved. Check that the board note can be edited, then try again.', { alert: true, region });
      return false;
    }
  }

  private tryFeature(kind: FeatureAction['kind']): void {
    if (kind === 'create-board') { this.plugin.promptNewBoard(); return; }
    if (!this.file) return;
    // The suggested rules join the draft, for the user to look over and save or discard.
    const settings = new BoardSettingsModal(this.app, this.plugin, this.file, this.plugin.boards.entry(this.file).config, undefined, () => this.refocus('settings'));
    settings.addSuggestedColorRules();
    settings.open();
  }

  /** After a dialog closes, gives focus back to a board control if nothing has it, as when a redraw replaced the control. */
  private refocus(key: string): void {
    this.containerEl.win.setTimeout(() => {
      const doc = this.contentEl.ownerDocument;
      const active = doc.activeElement;
      if (active && active !== doc.body && active.isConnected) return;
      [...this.contentEl.querySelectorAll<HTMLElement>('[data-board-focus]')].find((el) => el.dataset.boardFocus === key)?.focus({ preventScroll: true });
    }, 0);
  }

  /** Redraws now, or once a drag or column resize ends: redrawing mid-gesture would cancel it. */
  private renderWhenIdle(): void {
    if (isDragging() || isColumnResizing(this.contentEl)) this.queueRender();
    else this.render();
  }

  private render(): void {
    if (this.stopped || !this.file) return;
    this.today = todayISO();
    this.board = this.plugin.boards.entry(this.file);
    this.renderedVersion = this.plugin.index.version;
    if (this.textScope) this.removeChild(this.textScope);
    this.textScope = this.addChild(new Component());
    const tasks = this.plugin.index.all().map((t) => this.withPending(t));
    this.model = buildBoard(tasks, this.board.config, this.today,
      (path) => this.app.metadataCache.getCache(path)?.frontmatter,
      (path) => noteTags(this.app.metadataCache.getCache(path)),
      this.plugin.activeQuickFilters(this.board.config.slug), this.search, this.plugin.hidesEmptyWeeks(this.board.config.slug));

    const info: string[] = [];
    if (!this.plugin.writer.tasksApi()) {
      info.push('The Tasks plugin is not enabled: clicking a card opens its source line instead of the Tasks editor.');
    }
    if (this.model.total === 0) {
      const missing = this.missingFilterKeys();
      if (missing.length > 0) {
        this.board.warnings.push(`No note has a property named ${missing.map((k) => `“${k}”`).join(', ')}, so filter-properties matches nothing.`);
      }
    }
    renderBoard(this.contentEl, this.model, this.host(), { warnings: this.board.warnings, info });
  }

  /** The card's note in the pop-up editor at its line, or in a tab, as Settings say. */
  private openSource(task: BoardTask, newTab: boolean): void {
    const navigate = () => void this.plugin.writer.openSource(task, newTab);
    if (newTab || this.board?.config.openLinks === 'tab') { navigate(); return; }
    this.plugin.notePopups.open(this.app.vault.getFileByPath(task.path), { line: task.line }, navigate);
  }

  /** Arrange's Show completed subtasks. Saved in the board note, as Hide completed subtasks in the settings is; the board redraws once the note has changed. */
  private async setShowCompletedSubtasks(show: boolean): Promise<void> {
    const file = this.file;
    if (!file) return;
    try {
      await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => { fm[FM.hideCompletedSubtasks] = !show; });
    } catch (error) {
      console.error('[Task Trellis] saving completed subtasks failed', error);
      this.alert(`Task Trellis: could not ${show ? 'show' : 'hide'} completed subtasks, so nothing changed. Check that the board note can be edited, then try again.`);
    }
  }

  /** Filter keys no note in the vault has; only checked when the board is empty. */
  private missingFilterKeys(): string[] {
    return this.board ? missingRequiredPropertyKeys(this.board.config, this.app.vault.getMarkdownFiles()
      .map((file) => this.app.metadataCache.getFileCache(file)?.frontmatter)) : [];
  }

  private moveQueue: Promise<void> = Promise.resolve();

  private withPending(task: BoardTask): BoardTask {
    const entry = this.pending.get(task.id);
    const parsed = entry ? parseTaskLine(entry.raw) : null;
    return entry && parsed ? { ...task, ...parsed, raw: entry.raw } : task;
  }

  private host(): RenderHost {
    return {
      onLabels: (task) => this.openLabels(task),
      onComposerLabels: (selected, choose, onClose) => {
        if (this.file && this.board) pickComposerLabels(this.app, { file: this.file, config: this.board.config },
          this.plugin.settings.showLabelSearch, selected, choose, onClose, () => this.queueRender());
      },
      onColumnWidthsChange: async (widths) => {
        const file = this.file;
        if (!file) return;
        try {
          await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
            const columns = this.plugin.boards.entry(file).config.columns.map((c) => c.id);
            const next = parseColumnWidths(widths, columns);
            if (Object.keys(next).length) fm[FM.columnWidths] = next;
            else delete fm[FM.columnWidths];
          });
        } catch (error) {
          this.alert('Task Trellis: could not save column widths. The previous widths have been restored; check that the board note can be edited, then try again.');
          throw error;
        }
      },
      onSettings: (section) => { if (this.file) new BoardSettingsModal(this.app, this.plugin, this.file, this.plugin.boards.entry(this.file).config, section, () => this.refocus('settings')).open(); },
      onWhatsNew: () => this.openWhatsNew(FEATURES),
      onRename: () => { if (this.file) new RenameBoardModal(this.app, this.file, this.plugin.boardRenames).open(); },
      highlightIds: Date.now() < this.highlightUntil ? this.highlightIds : undefined,
      undo: this.undoControl(),
      renderText: (el, task) => {
        void MarkdownRenderer.render(this.app, task.text, el, task.path, this.textScope ?? this).then(() => {
          // A rendered task text is one paragraph; unwrap it so it sits beside the checkbox.
          const p = el.querySelector(':scope > p');
          if (p && el.childElementCount === 1) p.replaceWith(...p.childNodes);
        });
        el.addEventListener('click', (e) => {
          const link = (e.target as HTMLElement).closest<HTMLAnchorElement>('a.internal-link, a.tag');
          if (!link) return;
          e.preventDefault();
          if (link.classList.contains('tag')) {
            this.plugin.searchTag(link.textContent ?? '');
            return;
          }
          const href = link.dataset.href ?? link.getAttribute('href') ?? '';
          // Always a new tab: in this one the board view would take the note as its board.
          const navigate = () => void this.app.workspace.openLinkText(href, task.path, true);
          if (e.ctrlKey || e.metaKey || this.board?.config.openLinks === 'tab') { navigate(); return; }
          const { path, subpath } = parseLinktext(href);
          this.plugin.notePopups.open(this.app.metadataCache.getFirstLinkpathDest(path, task.path), subpath ? { subpath } : {}, navigate);
        });
      },
      icon: (el, name) => setIcon(el, name),
      sourceLabel: (task) => task.path.split('/').pop()?.replace(/\.md$/, '') ?? task.path,
      isCollapsed: (rowId) => this.plugin.isRowCollapsed(this.board?.config.slug ?? '', rowId),
      onToggleRow: (rowId) => {
        if (!this.board || !this.model) return;
        void this.plugin.toggleRow(this.board.config.slug, rowId);
        this.render();
      },
      onSetSubtasksCollapsed: (keys, collapsed) => {
        if (!this.board) return;
        void this.plugin.setSubtasksCollapsed(this.board.config.slug, keys, collapsed);
        this.render();
      },
      onShowCompletedSubtasks: (show) => void this.setShowCompletedSubtasks(show),
      onSortByDueDate: () => void this.sortByDueDate(),
      onHideEmptyWeeks: (hide) => {
        if (!this.board) return;
        void this.plugin.setHideEmptyWeeks(this.board.config.slug, hide);
        this.render();
      },
      onBulkAction: (tasks, kind) => new Promise((resolve) => {
        if (!this.board) { resolve(null); return; }
        const slug = this.board.config.slug;
        new BulkEditModal(this.app, this.board.config, kind, tasks.length,
          (action) => this.applyBulk(tasks, action, slug), resolve).open();
      }),
      onArrangeMenu: (anchor, choices, choose, onClose) => {
        const menu = new Menu();
        if (choices.includes('collapse')) menu.addItem((item) => item.setTitle('Collapse all subtasks').setIcon('fold-vertical').onClick(() => choose('collapse')));
        if (choices.includes('expand')) menu.addItem((item) => item.setTitle('Expand all subtasks').setIcon('unfold-vertical').onClick(() => choose('expand')));
        if (choices.includes('completed')) menu.addItem((item) => item.setTitle('Show completed subtasks').setIcon('list-checks').setChecked(!this.board?.config.hideCompletedSubtasks).onClick(() => choose('completed')));
        if (choices.includes('sort')) {
          if (choices.length > 1) menu.addSeparator();
          menu.addItem((item) => item.setTitle('Sort by due date').setIcon('arrow-down-wide-narrow').onClick(() => choose('sort')));
        }
        menu.onHide(onClose);
        const bounds = anchor.getBoundingClientRect();
        menu.showAtPosition({ x: bounds.left, y: bounds.bottom }, anchor.ownerDocument);
      },
      onQuickFiltersMenu: (anchor, items, select, onClose) => {
        // Native macOS menus flatten titles to text and lose the label swatches.
        const menu = new Menu().setUseNativeMenu(false);
        for (const filter of items) menu.addItem((item) => item.setTitle(filter.title).setIcon('filter')
          .setChecked(filter.active).onClick(() => select(filter.id)));
        menu.onHide(onClose);
        const bounds = anchor.getBoundingClientRect();
        menu.showAtPosition({ x: bounds.left, y: bounds.bottom }, anchor.ownerDocument);
      },
      onSetQuickFilters: (ids) => {
        if (!this.board) return;
        void this.plugin.setActiveQuickFilters(this.board.config.slug, ids);
        this.render();
      },
      onSearch: (query) => { this.search = query; this.renderWhenIdle(); },
      onDrop: (taskId, target) => void this.drop(taskId, target),
      onReorderSubtask: (move) => void this.reorderSubtask(move),
      onToggle: (task) => void this.plugin.writer.toggle(this.plugin.index.currentSnapshot(task), (action) => {
        this.undoAction = { label: task.closed ? 'Task reopened' : 'Task completed', action, ids: [task.id] };
        this.highlightIds = new Set([task.id]); this.highlightUntil = Date.now() + 1000;
      }).then((lines) => this.showWritten(task, lines)).catch((error) => { console.error(error); this.alert(`Task Trellis: could not ${task.closed ? 'reopen' : 'complete'} the task, so nothing changed. Check that its note can be edited, then try again.`); }),
      onEdit: (task) => this.plugin.writer.tasksApi() ? void this.plugin.writer.editInModal(this.plugin.index.currentSnapshot(task)).then((lines) => this.showWritten(task, lines)).catch((error: unknown) => { console.error('[Task Trellis] editor failed', error); this.alert('Task Trellis: could not open the task editor, so nothing was changed. Check that the Tasks plugin is enabled, or open the task from its note link.'); }) : this.openSource(task, false),
      onOpenSource: (task, newTab) => this.openSource(task, newTab),
      onDragEnd: () => this.queueRender(),
      onAddTask: async (target, text, detailed, labels) => {
        try { return this.model ? await this.plugin.quickAdd.addFromBoard(this.model, target, text, detailed, labels) : false; }
        catch (error) { console.error('[Task Trellis] add failed', error); this.alert('Task Trellis: could not save the task. Your text has been kept; check the destination and try again.'); return false; }
      },
      onAddSubtask: async (parent, text, detailed) => {
        try { return await this.plugin.quickAdd.addSubtask(this.plugin.index.currentSnapshot(parent), text, detailed); }
        catch (error) { console.error('[Task Trellis] subtask failed', error); this.alert('Task Trellis: could not save the subtask. Your text has been kept; try again.'); return false; }
      },
      onUnsavedText: (text, retry) => recoverDraft(this.app, text, retry),
      // A bottom sheet on phones.
      onMoveMenu: (task, choices, evt, onClose) => {
        const menu = new Menu();
        let moved = false;
        const section = (title: string, list: MoveChoice[]) => {
          menu.addItem((item) => item.setTitle(title).setIsLabel(true));
          for (const choice of list) {
            menu.addItem((item) => {
              item.setTitle(createFragment((f) => {
                f.appendText(choice.label);
                if (choice.detail) f.createSpan({ cls: 'tt-menu-detail', text: choice.detail });
              }));
              if (choice.current) item.setChecked(true).setDisabled(true);
              else item.onClick(() => { moved = true; void this.drop(task.id, choice.target); });
            });
          }
        };
        if (choices.out) {
          section('Make it a card', [choices.out]);
          menu.addSeparator();
        }
        section('Move to column', choices.columns);
        menu.addSeparator();
        section('Move to row', choices.rows);
        // Picking a choice can hide the menu before its click runs; report once both have.
        menu.onHide(() => queueMicrotask(() => onClose?.(moved)));
        const anchor = evt.currentTarget as HTMLElement | null;
        if (evt.detail === 0 && anchor) {
          const bounds = anchor.getBoundingClientRect();
          menu.showAtPosition({ x: bounds.left, y: bounds.bottom }, anchor.ownerDocument);
        } else menu.showAtMouseEvent(evt);
      },
    };
  }

  private openLabels(task: BoardTask): void {
    if (!this.file || !this.board) return;
    const file = this.file;
    const { slug, labels } = this.board.config;
    let current = this.plugin.index.currentSnapshot(task);
    new LabelPickerModal(this.app, labels, taskLabels(task.raw, slug), {
      showSearch: this.plugin.settings.showLabelSearch,
      labelNext: this.board.config.labelNext,
      previousScheme: this.board.config.previousLabelScheme,
      ...boardPalette(this.app, file, () => this.queueRender()),
      onClose: () => {
        [...this.contentEl.querySelectorAll<HTMLElement>('[data-board-focus]')]
          .find((el) => el.dataset.boardFocus === `labels:${current.id}`)?.focus({ preventScroll: true });
      },
      icon: (el, name) => setIcon(el, name),
      saveSelection: async (ids) => {
        const written = await this.plugin.writer.setLabels(current, slug, ids, (action) => {
          this.undoAction = { label: 'Task labels updated', action, ids: [task.id] };
        });
        this.showWritten(current, [written.raw]);
        current = written;
      },
    }).open();
  }

  /** Redraws with lines just written, before the index re-reads the note. Ids are line positions, so the first line keeps the task's id. */
  private showWritten(task: BoardTask, lines: string[] | null): void {
    const raw = lines?.[0];
    if (raw === undefined || raw === task.raw) return;
    this.pending.set(task.id, { raw, from: task.raw });
    this.render();
  }

  private async undo(): Promise<void> {
    const entry = this.undoAction;
    if (!entry) return;
    this.undoAction = null;
    clearBulkSelection(this.contentEl);
    let unfinished: string[] = [];
    try {
      try {
        await entry.action.undo();
        // Focus follows the restored cards when Undo was pressed from the keyboard.
        this.highlightIds = new Set(entry.ids); this.highlightUntil = Date.now() + 1000;
      } catch (error) {
        if (!(error instanceof UndoFailed)) throw error;
        console.error('[Task Trellis] undo failed', error);
        unfinished = error.paths;
      }
      const paths = entry.action.paths.filter((path) => !unfinished.includes(path));
      for (const task of this.plugin.index.all()) if (paths.includes(task.path)) this.pending.delete(task.id);
      await this.plugin.index.refresh(paths);
    } catch (error) {
      console.error('[Task Trellis] undo failed', error);
      const notes = entry.action.paths.length === 1 ? 'note' : `${entry.action.paths.length} notes`;
      this.alert(`Task Trellis: could not finish undoing. Some changes may already be undone; check the affected ${notes}.`);
    }
    if (unfinished.length) {
      // Unless something newer has taken its place, Undo stays to try those notes again.
      this.undoAction ??= entry;
      const named = unfinished.length > 3 ? `${unfinished.slice(0, 3).join(', ')} and ${unfinished.length - 3} more` : unfinished.join(', ');
      this.alert(`Task Trellis: could not finish undoing. ${named} ${unfinished.length === 1 ? 'has' : 'have'} not been undone. Choose Undo to try again.`);
    }
    this.render();
  }

  private applyBulk(tasks: BoardTask[], action: BulkAction, slug: string): Promise<BulkResult> {
    const run = this.moveQueue.then(async () => {
      if (this.stopped || !this.board || this.board.config.slug !== slug) throw new Error('This board is no longer open.');
      // Keep the selected snapshots; newer task text is never silently substituted.
      const snapshots = tasks.map((task) => this.plugin.index.currentSnapshot(task));
      const edits = planBulk(snapshots, this.board.config, todayISO(), action);
      const result = await this.plugin.writer.applyEdits(snapshots, edits, slug, undefined, true);
      if (result.action) this.undoAction = { label: `${result.appliedIds.length === 1 ? '1 task' : `${result.appliedIds.length} tasks`} updated`, action: result.action, ids: result.appliedIds };
      await this.plugin.index.refresh([...new Set(tasks.map((task) => task.path))]);
      const skipped = new Set(result.skippedIds);
      // Label changes leave subtask cards alone: subtasks don't have labels.
      const unlabeled = snapshots.filter((task) => !edits.has(task.id));
      const message = [`${result.appliedIds.length} updated`,
        ...skipped.size ? [`${skipped.size} skipped because ${skipped.size === 1 ? 'it' : 'they'} changed or could not be saved (${namedTasks(snapshots.filter((task) => skipped.has(task.id)))}). Clear and reselect to retry`] : [],
        ...unlabeled.length ? [`${unlabeled.length === 1 ? '1 subtask' : `${unlabeled.length} subtasks`} left unchanged, because subtasks don’t have labels`] : []].join('; ') + '.';
      this.render();
      return { tasks: [...(result.writtenTasks ?? []), ...tasks.filter((task) => skipped.has(task.id)), ...unlabeled], message };
    });
    this.moveQueue = run.then(() => undefined, () => undefined);
    return run;
  }

  /** Puts every dated cell in due-date order, moving the fewest cards; one Undo puts them back. */
  private sortByDueDate(): Promise<void> {
    const slug = this.board?.config.slug;
    const run = this.moveQueue.then(async () => {
      if (this.stopped || !this.board || this.board.config.slug !== slug) return;
      // Whole cells, including cards a quick filter hides, so every card ends up in order.
      const model = buildBoard(this.plugin.index.all().map((t) => this.withPending(t)), this.board.config, this.today,
        (path) => this.app.metadataCache.getCache(path)?.frontmatter,
        (path) => noteTags(this.app.metadataCache.getCache(path)), [], '', this.model?.hideEmptyWeeks);
      const edits = planDueDateSort(model);
      if (edits.size === 0) {
        notice(this.app, 'Task Trellis: this board is already in due-date order, so nothing moved.', { region: this.contentEl });
        return;
      }
      const tasks = Object.values(model.cells).flatMap((columns) => Object.values(columns).flat())
        .filter((t) => edits.has(t.id))
        .map((t) => this.withPending(this.plugin.index.currentSnapshot(t)));
      for (const [id, raw] of this.plugin.writer.preview(tasks, edits, slug)) {
        const from = tasks.find((t) => t.id === id)?.raw;
        if (from !== undefined) this.pending.set(id, { raw, from });
      }
      const owned = new Map([...edits.keys()].map((id) => [id, this.pending.get(id)]));
      clearBulkSelection(this.contentEl);
      this.renderWhenIdle();
      try {
        const result = await this.plugin.writer.applyEdits(tasks, edits, slug);
        if (result.action) {
          const moved = result.appliedIds.length;
          this.undoAction = { label: `${moved === 1 ? '1 card' : `${moved} cards`} sorted by due date`, action: result.action, ids: result.appliedIds };
          this.highlightIds = new Set(result.appliedIds); this.highlightUntil = Date.now() + 1000;
        }
        // A skipped card either changed since the board was drawn or couldn't be written; the writer says which notes failed.
        const skipped = result.skippedIds.length;
        if (skipped && !result.appliedIds.length) this.alert('Task Trellis: could not sort by due date, so nothing moved. Check that the notes can be edited, then try again.');
        else if (skipped) this.alert(`Task Trellis: sorted by due date, but ${skipped === 1 ? '1 card couldn’t be moved and stayed where it was' : `${skipped} cards couldn’t be moved and stayed where they were`}. Sort again to include ${skipped === 1 ? 'it' : 'them'}.`);
        for (const id of result.skippedIds) if (this.pending.get(id) === owned.get(id)) this.pending.delete(id);
        await this.plugin.index.refresh([...new Set(tasks.map((task) => task.path))]);
        for (const id of result.appliedIds) if (this.pending.get(id) === owned.get(id)) this.pending.delete(id);
      } catch (error) {
        console.error('[Task Trellis] sort by due date failed', error);
        this.alert('Task Trellis: could not sort the board by due date, so nothing moved. Check that its notes can be edited, then try again.');
        for (const id of edits.keys()) if (this.pending.get(id) === owned.get(id)) this.pending.delete(id);
      }
      this.renderWhenIdle();
    });
    this.moveQueue = run.catch((error: unknown) => { console.error('[Task Trellis] sort by due date failed', error); });
    return this.moveQueue;
  }

  private drop(taskId: string, target: DropTarget): Promise<void> {
    // Plan each move after the previous write/index refresh, including duplicate source snapshots.
    const slug = this.board?.config.slug;
    const move = this.moveQueue.then(() => this.board?.config.slug === slug ? this.performDrop(taskId, target) : undefined);
    this.moveQueue = move.catch((error: unknown) => { console.error('[Task Trellis] move failed', error); });
    return this.moveQueue;
  }

  private reorderSubtask(move: import('../core/reorderSubtasks.ts').SubtaskReorder): Promise<void> {
    const slug = this.board?.config.slug;
    const run = this.moveQueue.then(async () => {
      if (this.stopped || this.board?.config.slug !== slug) return;
      try {
        // Keep the displayed snapshots: retargeting stale line ids could move a different sibling.
        const result = await this.plugin.writer.reorderSubtask(move);
        if (result.action) {
          this.undoAction = { label: 'Subtask reordered', action: result.action, ids: [result.id] };
          this.highlightIds = new Set([result.id]); this.highlightUntil = Date.now() + 1000;
          clearBulkSelection(this.contentEl);
          const focused = this.contentEl.ownerDocument.activeElement as HTMLElement | null;
          if (focused && this.contentEl.contains(focused) && focused.dataset.boardFocus === `subtask:${move.taskId}`) {
            focused.dataset.boardFocus = `subtask:${result.id}`;
          }
        }
        await this.plugin.index.refresh([move.parent.path]);
      } catch (error) {
        console.error('[Task Trellis] subtask reorder failed', error);
        this.alert('Task Trellis: could not reorder the subtasks, so nothing changed. Check that the note can be edited, then try again.');
      }
      this.renderWhenIdle();
    });
    this.moveQueue = run.catch((error: unknown) => { console.error('[Task Trellis] subtask reorder failed', error); });
    return this.moveQueue;
  }

  private async performDrop(taskId: string, target: DropTarget): Promise<void> {
    if (this.stopped || !this.model || !this.board) return;
    // A subtask dragged out of its card becomes a card of its own.
    const promotion = this.model.rowOf[taskId] === undefined ? planPromotion(this.model, taskId, target) : null;
    const edits = promotion?.edits ?? planDrop(this.model, taskId, target);
    if (edits.size === 0) return;
    const snapshot = (t: BoardTask) => this.withPending(this.plugin.index.currentSnapshot(t));
    // The lines the board shows, so a drop right after another one edits what that one wrote.
    const tasks = [...Object.values(this.model.cells).flatMap((columns) => Object.values(columns).flat()), ...(promotion ? [promotion.subtask] : [])]
      .filter((t) => edits.has(t.id))
      .map(snapshot);
    const promote = promotion && { subtask: snapshot(promotion.subtask), card: snapshot(promotion.card) };
    const slug = this.board.config.slug;
    // Show the result right away; the index catches up once the files are written.
    for (const [id, raw] of this.plugin.writer.preview(tasks, edits, slug)) {
      const from = tasks.find((t) => t.id === id)?.raw;
      if (from !== undefined) this.pending.set(id, { raw, from });
    }
    const owned = new Map([...edits.keys()].map((id) => [id, this.pending.get(id)]));
    this.renderWhenIdle();
    try {
      const result = await this.plugin.writer.applyEdits(tasks, edits, slug, promote ?? undefined);
      if (promote && result.failedPaths.includes(promote.subtask.path)) {
        this.alert('Task Trellis: could not move the subtask out. The note could not be updated. Check that it is writable and the subtask is still under its parent, then try again.');
      }
      const action = result.action;
      if (action) {
        this.undoAction = { label: promote ? 'Subtask moved out' : 'Task moved', action, ids: [taskId] };
        this.highlightIds = new Set([taskId]); this.highlightUntil = Date.now() + 1000;
      }
      for (const id of result.skippedIds) if (this.pending.get(id) === owned.get(id)) this.pending.delete(id);
      await this.plugin.index.refresh(tasks.map((task) => task.path));
      for (const id of result.appliedIds) if (this.pending.get(id) === owned.get(id)) this.pending.delete(id);
      this.renderWhenIdle();
    } catch (err) {
      console.error('[Task Trellis] write failed', err);
      this.alert('Task Trellis: could not move the task, so it’s back where it was. Check that its note can be edited, then try again.');
      for (const id of edits.keys()) if (this.pending.get(id) === owned.get(id)) this.pending.delete(id);
      this.renderWhenIdle();
    }
  }
}
