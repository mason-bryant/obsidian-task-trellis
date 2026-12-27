import { uiElement } from './dom.ts';
import { applyLabelScheme, LABEL_SCHEMES, type LabelSchemeState, type PreviousScheme } from '../core/labelSchemes.ts';
import { renderEditorHeader, type EditorHeader } from './editorHeader.ts';
import { renderColorPicker } from './colorPicker.ts';
import { LABEL_COLORS, newLabelId, labelDescription, labelTextColor, normalizeLabelColor, type BoardLabel } from '../core/labels.ts';

export type LabelPickerHost = {
  header?: HTMLElement;
  showSearch?: boolean;
  previousScheme?: PreviousScheme;
  saveScheme?(id: string): Promise<LabelSchemeState>;
  onClose?(): void;
  onBusyChange?(busy: boolean): void;
  icon(el: HTMLElement, name: string): void;
  saveSelection(ids: string[]): Promise<void>;
  /** The board's `label-next` counter, for numbering a new label. */
  labelNext?: number;
  /** Returns the current board palette after saving just this definition, which may renumber a new label. */
  saveLabel(label: BoardLabel, intent: 'create' | 'update'): Promise<{ labels: BoardLabel[]; savedId: string }>;
  /** Deletes only the board definition; existing task tags and filter rules stay intact. */
  deleteLabel(id: string): Promise<{ labels: BoardLabel[] }>;
};

/** Shared picker/editor used by the native Obsidian modal and browser preview. */
export function renderLabelPicker(root: HTMLElement, initial: BoardLabel[], assigned: string[], host: LabelPickerHost): { back(): boolean } {
  /** From a label's editor or the color schemes, back to the list, as their X does. */
  let goBack: (() => void) | null = null;
  let labels = initial.map((l) => ({ ...l }));
  let selected = [...assigned];
  let previous = { ...host.previousScheme };
  let query = '';
  let busy = false;
  let header: EditorHeader;
  const headerSlot = host.header ?? uiElement(root.ownerDocument, 'div');
  root.classList.add('tt-label-picker');
  root.dataset.ignoreSwipe = 'true';
  const node = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => {
    const el = uiElement(root.ownerDocument, tag); el.className = cls; el.textContent = text; return el;
  };
  const button = (text: string, cls = '') => { const b = node('button', cls, text); b.type = 'button'; return b; };
  const error = node('p', 'tt-label-error'); error.setAttribute('role', 'alert'); error.hidden = true;
  async function save(action: () => Promise<void>, progress?: string): Promise<void> {
    if (busy) return;
    busy = true; host.onBusyChange?.(true); error.hidden = true;
    const controls = [...root.querySelectorAll<HTMLInputElement | HTMLButtonElement>('input, button')];
    const disabled = controls.map((c) => c.disabled);
    header.setBusy(true, progress);
    controls.forEach((c) => { c.disabled = true; }); root.setAttribute('aria-busy', 'true');
    try { await action(); }
    catch (e) { error.textContent = e instanceof Error ? e.message : 'Could not save labels. Please try again.'; error.hidden = false; }
    finally { busy = false; host.onBusyChange?.(false); header.setBusy(false); controls.forEach((c, i) => { c.disabled = disabled[i]!; }); root.removeAttribute('aria-busy'); }
  }
  function picker(focusId?: string): void {
    goBack = null;
    root.replaceChildren(); if (!host.header) root.append(headerSlot); error.hidden = true;
    header = renderEditorHeader(headerSlot, 'Labels', (el, name) => host.icon(el, name), null, () => host.onClose?.());
    const search = node('input', 'tt-label-search'); search.type = 'search'; search.placeholder = 'Search labels…';
    search.setAttribute('aria-label', 'Search labels'); search.value = query;
    const list = node('div', 'tt-label-list');
    const create = button('', 'tt-add-button tt-label-create');
    const addIcon = node('span', 'tt-add-icon'); addIcon.setAttribute('aria-hidden', 'true');
    host.icon(addIcon, 'plus');
    create.append(addIcon, node('span', '', 'Add label'));
    create.onclick = () => editor({ id: newLabelId(labels, host.labelNext), name: '', color: LABEL_COLORS[0].color }, 'create');
    if (host.showSearch) root.append(search);
    root.append(list, create);
    if (host.saveScheme) {
      const schemes = button('Color scheme…', 'tt-label-schemes-button');
      schemes.onclick = () => schemePicker(); root.append(schemes);
    }
    root.append(error);
    function rows(): void {
      list.replaceChildren();
      for (const label of labels.filter((l) => labelDescription(l).toLowerCase().includes(query.toLowerCase()))) {
        const row = node('div', 'tt-label-row');
        const choice = node('label', 'tt-label-choice');
        const check = node('input'); check.type = 'checkbox'; check.checked = selected.includes(label.id);
        check.dataset.labelId = label.id; check.setAttribute('aria-label', labelDescription(label));
        const swatch = node('span', 'tt-label-swatch', label.name);
        swatch.style.backgroundColor = label.color; swatch.style.color = labelTextColor(label.color);
        swatch.title = labelDescription(label);
        choice.append(check, swatch);
        check.onchange = () => {
          const checked = check.checked;
          void save(async () => {
            const next = checked ? [...selected, label.id] : selected.filter((id) => id !== label.id);
            try { await host.saveSelection(next); selected = next; }
            catch (e) { check.checked = selected.includes(label.id); throw e; }
          });
        };
        const edit = button('', 'clickable-icon tt-label-edit'); edit.setAttribute('aria-label', `Edit ${labelDescription(label)}`);
        host.icon(edit, 'pencil');
        edit.onclick = () => editor(label);
        row.append(choice, edit); list.append(row);
      }
      if (!list.childElementCount) list.append(node('p', 'tt-label-empty', 'No matching labels.'));
    }
    search.oninput = () => { query = search.value; rows(); };
    rows();
    const check = [...list.querySelectorAll<HTMLInputElement>('input')].find((c) => c.dataset.labelId === focusId);
    if (focusId) (check ?? (host.showSearch ? search : create)).focus();
  }
  function schemePicker(): void {
    goBack = () => { picker(); root.querySelector<HTMLButtonElement>('.tt-label-schemes-button')?.focus(); };
    root.replaceChildren(); if (!host.header) root.append(headerSlot); error.hidden = true;
    let chosen: string | null = null;
    const options = node('div', 'tt-scheme-options');
    options.setAttribute('role', 'group'); options.setAttribute('aria-label', 'Available color schemes');
    const preview = node('div', 'tt-scheme-preview'); preview.setAttribute('aria-live', 'polite');
    const drawPreview = (palette: BoardLabel[]) => {
      preview.replaceChildren();
      for (const label of palette) {
        const swatch = node('div', 'tt-label-swatch', label.name || labelDescription(label));
        swatch.style.backgroundColor = label.color; swatch.style.color = labelTextColor(label.color);
        preview.append(swatch);
      }
    };
    header = renderEditorHeader(headerSlot, 'Color scheme', (el, name) => host.icon(el, name), () => {
      if (!chosen) return;
      const id = chosen;
      void save(async () => {
        const result = await host.saveScheme!(id);
        labels = result.labels; previous = result.previous;
        picker(); root.querySelector<HTMLButtonElement>('.tt-label-schemes-button')?.focus();
      });
    }, () => goBack?.(), 'Apply color scheme');
    const confirm = headerSlot.querySelector<HTMLButtonElement>('.tt-editor-save')!;
    confirm.disabled = true;
    const choices = [{ id: 'previous', name: 'Previous scheme', colors: labels.map((l) => Object.prototype.hasOwnProperty.call(previous, l.id) ? previous[l.id]! : l.color) }, ...LABEL_SCHEMES];
    for (const scheme of choices) {
      const choice = button('', 'tt-scheme-choice');
      choice.setAttribute('aria-pressed', 'false'); choice.setAttribute('aria-label', scheme.name);
      choice.disabled = !labels.length || (scheme.id === 'previous' && !labels.some((l) => Object.prototype.hasOwnProperty.call(previous, l.id)));
      const strip = node('span', 'tt-scheme-swatches'); strip.setAttribute('aria-hidden', 'true');
      for (const color of scheme.colors) { const swatch = node('span'); swatch.style.backgroundColor = color; strip.append(swatch); }
      choice.append(node('span', '', scheme.name), strip);
      choice.onclick = () => {
        chosen = scheme.id; confirm.disabled = false;
        options.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === choice)));
        drawPreview(applyLabelScheme({ labels, previous }, chosen).labels);
      };
      options.append(choice);
    }
    root.append(options, node('p', 'tt-label-help', 'Preview your labels below. Apply with the green checkmark. Names and task assignments stay the same.'));
    if (labels.length > 6) root.append(node('p', 'tt-label-help', 'Scheme colors repeat after every six labels.'));
    root.append(preview, error); drawPreview(labels);
    options.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
  }
  function editor(label: BoardLabel, intent: 'create' | 'update' = 'update'): void {
    goBack = () => picker(label.id);
    root.replaceChildren(); if (!host.header) root.append(headerSlot); error.hidden = true;
    const form = node('form', 'tt-label-editor');
    const nameField = node('label', 'tt-label-field', 'Label name');
    const name = node('input'); name.type = 'text'; name.value = label.name; name.placeholder = 'Optional';
    nameField.append(name);
    const preview = node('div', 'tt-label-swatch tt-label-preview', label.name || 'Label preview');
    let color = label.color;
    const hexField = node('label', 'tt-label-field', 'HTML color code');
    const hex = node('input'); hex.type = 'text'; hex.value = color.toUpperCase();
    hex.placeholder = '#AABBCC';
    hex.autocomplete = 'off'; hex.spellcheck = false; hexField.append(hex);
    const colors = renderColorPicker(root.ownerDocument, {
      color, code: hex,
      changed: (value) => {
        const next = normalizeLabelColor(value);
        hex.setCustomValidity(next ? '' : 'Enter a hex color such as #AABBCC or #ABC.');
        if (next) { color = next; update(); }
      },
    });
    function update(): void {
      preview.textContent = name.value.trim() || 'Label preview';
      preview.style.backgroundColor = color; preview.style.color = labelTextColor(color);
    }
    name.oninput = update;
    const editorHeader = () => {
      header = renderEditorHeader(headerSlot, 'Edit label', (el, name) => host.icon(el, name), () => form.requestSubmit(), () => goBack?.(), 'Save label');
    };
    editorHeader();
    form.append(preview, nameField, node('div', 'tt-label-field', 'Color'), colors.element, hexField,
      node('p', 'tt-label-help', 'Changes apply to every task using this label on this board.'),
      node('p', 'tt-label-help', intent === 'create' ? 'A permanent tag ID will be assigned when you save.' : `Permanent tag ID: ${label.id}`));
    if (intent === 'update') {
      const remove = button('', 'tt-button tt-button--danger tt-label-delete');
      const icon = node('span', 'tt-icon'); icon.setAttribute('aria-hidden', 'true'); host.icon(icon, 'trash-2');
      remove.append(icon, node('span', '', 'Delete label…'));
      remove.onclick = () => {
        const restore = () => {
          goBack = () => picker(label.id);
          root.replaceChildren(); if (!host.header) root.append(headerSlot);
          error.hidden = true; editorHeader(); root.append(form, error); remove.focus();
        };
        goBack = restore;
        root.replaceChildren(); if (!host.header) root.append(headerSlot); error.hidden = true;
        header = renderEditorHeader(headerSlot, 'Delete label', (el, name) => host.icon(el, name), null, restore);
        const warning = node('p', 'tt-label-delete-warning', `Delete “${label.name || labelDescription(label)}” from this board? It will disappear from the label picker and all card badges on this board.`);
        warning.tabIndex = -1;
        const actions = node('div', 'tt-confirm-actions');
        const cancel = button('Cancel', 'tt-button'); cancel.onclick = restore;
        const confirm = button('Delete label', 'tt-button tt-button--danger');
        confirm.onclick = () => {
          warning.focus();
          void save(async () => {
            let result: { labels: BoardLabel[] };
            try { result = await host.deleteLabel(label.id); }
            catch { throw new Error('Could not delete the label. Check that the board note is writable, then try again.'); }
            const index = labels.findIndex((l) => l.id === label.id);
            labels = result.labels;
            // Keep selected IDs: deleting a definition must not change task assignments on the next checkbox save.
            picker(labels[Math.min(index, labels.length - 1)]?.id ?? label.id);
          }, 'Deleting label…').then(() => { if (confirm.isConnected) confirm.focus(); });
        };
        actions.append(cancel, confirm);
        root.append(warning, node('p', 'tt-label-help', 'Task notes and their existing label tags stay unchanged. Filters using those tags or this label’s ID still match them. This cannot be undone with task Undo.'), actions, error);
        cancel.focus();
      };
      form.append(remove);
    }
    form.onsubmit = (e) => {
      e.preventDefault();
      const next = normalizeLabelColor(hex.value);
      if (!next) { hex.reportValidity(); return; }
      void save(async () => {
        const result = await host.saveLabel({ id: label.id, name: name.value.trim(), color: next }, intent);
        labels = result.labels;
        picker(result.savedId);
      });
    };
    root.append(form, error); update(); name.focus();
  }
  picker();
  return { back: () => { if (busy) return true; if (!goBack) return false; goBack(); return true; } };
}
