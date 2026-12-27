[← Task Trellis](../README.md)

# Configure a board

A board is a note in the boards folder (`Task Trellis/` by default, set in the plugin settings). Opening the note shows the board. **Settings** on the board opens a form with Appearance, Quick filters, Setup, New tasks and General tabs. It opens on the tab you last had open, on any board, unless you got there from a button that goes somewhere specific, such as **Review filters**. The **green checkmark** at the top validates and writes the note's properties; The **X**, Escape and clicking outside the dialog close it; if you've changed anything, it first asks whether to **Keep editing** or **Discard changes**. **Save** at the end of the form does the same as the checkmark. Saving an unchanged draft does not rewrite the note. Renaming a column there retags its tasks. Removing a column leaves its tasks' tags alone: its open cards show in the first column other than Done and the No due date column, and adding a column with the same name brings them back. Before you save, **Columns** in the Setup tab says how many open cards will move and where. **Create board** in the command palette makes one from a template, such as a plain Kanban board or a weekly planner; see [Board templates](getting-started.md#board-templates).

Open the **Task Trellis boards** sidebar from the ribbon icon or the **Show boards sidebar** command. It lists your boards and offers **Create new board**. Selecting a board focuses its existing tab, including one in another window, or opens it if needed. Under the open board, **+ Add task** adds a task to the top of that board's backlog; see [Add a task](tasks.md#add-a-task).

Use **Settings → Appearance** for **Card color rules**, which tint the cards they match (see [Color cards](filters.md#color-cards)), and for label shape, card spacing, column-selector visibility, and how subtasks and overdue cards look, **Quick filters** for toolbar toggles that narrow the board, **Setup** for what you usually choose once, when you create a board (**Columns** to name your workflow stages and drag the grip at a column’s right edge to put them in order, or focus it and use the arrow keys, **Date rows** to choose the planning window, and **Filters** to decide which tasks appear, in groups like Obsidian's Bases), **New tasks** to choose where captured tasks are saved, and **General** to rename, duplicate or delete the board. The checkboxes for those Appearance settings all mean **hide when checked, show when unchecked**; in **Card color rules**, checkboxes choose what a rule matches. Card spacing, subtask order and **No due date column scrolls** use dropdowns. The toolbar always puts **Settings** last, after **Select** or **Done selecting** and [**What’s new**](getting-started.md#see-whats-new). These labels do not change the existing frontmatter keys or their meaning. For filter examples, see [Choose which tasks appear](filters.md).

## Hide empty weeks

Select **Hide empty weeks** beside **Arrange** to skip gaps in your schedule. **Due now** stays visible, along with any remaining days of the current week. If your next task is two months away, its week can appear right below them.

**Future week rows** in **Settings → Setup → Date rows** now counts weeks with cards. Later dates still go in **Later**. The board counts cards that match your search and quick filters across all columns, even when you're viewing just one column. A subtask that appears inside a card doesn't create a separate week.

Select **Hide empty weeks** again to restore consecutive weeks for scheduling. Task Trellis remembers the choice per board. It doesn't change any tasks or board notes. With **Future week rows** set to zero, there are no week rows to hide and the button is omitted.

## Rename a board

Click or tap the board title in the upper left, or select **Rename board…** in **Settings → General**. Edit its name and select the **green checkmark** to save, or **X** to cancel. Enter also saves, except while confirming an input-method conversion. Invalid or already-used filenames are rejected; a failed save keeps your draft available to retry.

By default, this renames only the board note in its existing folder. Obsidian updates links according to your link-update preferences. Task tags, label assignments and the board's internal `slug` stay unchanged. If an iOS shortcut identifies the board by its old name or file path, update that shortcut; shortcuts using the stable slug keep working.

To change the tags too, select **Also rename board tags**, then **Preview tag changes**. Review the old and new prefixes, the tag count and the affected notes. The green checkmark applies the reviewed changes. Editing the name requires a new preview; closing the editor cancels without changing notes.

For example, renaming House to Home changes `#tt/house/doing/100` to `#tt/home/doing/100` and `#tt/house/label/red` to `#tt/home/label/red`. Column positions, label IDs, names and colors are preserved. The migration includes completed tasks and subtasks, even in folders excluded from the board, and updates other boards' include/exclude tag filters and the tag rules in their `filter` groups. It rejects a prefix already used by another board, tag or reference.

Saved searches, queries, prose and ordinary note properties are not rewritten. The preview lists notes containing those references for you to check. Also update shortcuts and custom board hotkeys that use the old name or prefix. Keep other devices idle during the rename and allow sync to finish afterward: several note writes cannot be one atomic operation across devices.

Before writing, Task Trellis saves full snapshots of affected notes in **Task Trellis recovery/** inside the vault. Use **Task Trellis: Restore board rename** from the command palette to review and restore a rename, including one interrupted by an error or restart. Restoration refuses to overwrite later edits or ignore new tasks using the new prefix; those cases require reconciling the notes with the saved snapshots. If a recovery file is damaged, Task Trellis names it and can still restore the others, but won't start another tag rename until it's moved out of that folder, since it might be a rename that never finished. Recovery files remain until you remove them. They contain full note content; see [Privacy and integrations](privacy.md).

From the settings, the rename returns you to them, with any changes you haven't saved yet still there.

## Duplicate a board

Open **Settings → General** and select **Duplicate board…**. Name the new board, such as the suggested **House copy**, and select the **green checkmark** (or press Enter). It's made next to the original, with its own tag prefix, and it opens in a new tab.

The new board starts with the original's saved settings: its columns, labels, filters, quick filters, appearance, column widths and where new tasks go. The board note's other properties, such as aliases, aren't copied.

No task is copied or changed. Since the new board has the same filters, it shows the same tasks, but the original's tags don't place them on it: open cards start in its first column, such as Backlog, without labels. Moving or labeling a card on one board doesn't change it on the other. Change the new board's **Filters**, in its **Setup** tab, to show different tasks.

If you have unsaved changes in the settings, they aren't copied, and the settings stay open, in front of the new board, so you can still save them.

## Delete a board

Open **Settings → General** and select **Delete board…** at the end. A warning names the board note and asks you to confirm; **Delete board** then moves the note to the trash, following Obsidian's **Files and links → Deleted files** setting, and closes the board.

None of your tasks are deleted. Every task stays in its note exactly as it was, including this board's tags, such as `#tt/house/doing/100` and `#tt/house/label/2`. Those tags do nothing without the board. Restoring the board note from the trash brings the board back with its tasks in place, and so does creating a new board with the same name, since it gets the same slug. Other boards aren't affected.

## Property reference

On desktop and tablet multi-column layouts, drag a column header's right boundary to resize it. Other columns keep their widths. Widths are saved with the board and survive reopening or renaming a column. Double-click a boundary to return all columns to equal, responsive widths. Keyboard users can focus a boundary and press Left/Right (10 pixels), Shift+Left/Right (50 pixels), or Home to reset all widths. Escape cancels an active drag. Boards 600px wide or narrower, and a single column chosen in the column picker, keep full-width columns and can’t be resized.

These properties are stored in the board note. The settings form handles the usual configuration; you do not need to edit YAML to get started.

| Property | Default | Meaning |
|---|---|---|
| `slug` | from the note name | Used in placement tags and the board's command id. Keep it stable, or change it through the reviewed tag-rename flow above. |
| `labels` | Six unnamed colors | Board-specific label definitions, managed through a card’s tag icon. |
| `previous-label-scheme` | none | Exact previous colors keyed by label ID, managed by the color scheme picker. |
| `columns` | Backlog, Doing, Waiting, Done | Columns, left to right. |
| `column-widths` | automatic | Optional column-ID-to-pixel-width map, managed by dragging header boundaries. Widths are limited to 240–1000 pixels; boards 600px wide or narrower ignore them. |
| `done-column` | `Done` if there is one | Column kept in step with the checkbox. Leave empty for none. Listed newest completed first. |
| `limit-done` | true | Cap the completed cards shown in each row of the Done column. |
| `done-limit` | 5 | How many completed cards show per row before the rest go behind "more". |
| `undated-column` | none | Column that holds every open task with no due date, as one list down the board, in place of the No due date row. |
| `limit-undated` | true | Cap the cards shown in the No due date column. |
| `undated-limit` | 10 | How many show there before the rest go behind "more". |
| `undated-scroll` | false | With several columns showing, keep the No due date column in view and scroll it separately from the board. **No due date column scrolls** in the Appearance tab. |
| `due-now` | 7, or 1 for weeks | Size of the Due now window, in `due-now-unit`s. Due now also holds overdue tasks. |
| `due-now-unit` | days | `days`: through today + `due-now` days. `weeks`: through the last day of the `due-now`-th week, counting this week as 1 (Sunday, with Monday week starts). |
| `week-horizon` | 2 | Number of week rows after Due now. With [Hide empty weeks](#hide-empty-weeks) on, only weeks with cards count toward this limit. Everything later goes in Later. |
| `week-start` | monday | First day of a week row. |
| `filter` | none | The board's filters as `and`, `or` and `not` groups, when the lists below can't hold them. Written by **Filters** in the Setup tab; see [How filters are saved](filters.md#how-filters-are-saved). With `filter`, the lists below are ignored. |
| `filter-properties` | none | `key: value1, value2` per item. The task's note must match every item. |
| `exclude-properties` | none | Same rule syntax as `filter-properties`. Any matching item excludes the note's tasks. |
| `include-tags` / `exclude-tags` | none | Tags on the task or its page; `house` also matches `#house/kitchen`. Page tags apply to every task in the note. |
| `include-folders` / `exclude-folders` | none | Folders the task's note must, or must not, be in. |
| `color-rules` | none | Rules that tint the cards they match; the first matching rule colors a card. Each has a name, a color, an optional `opacity` in percent, an optional `pattern` and a quick filter's criteria. Written by **Card color rules** in the Appearance tab; see [Color cards](filters.md#color-cards). |
| `compact` | false | Compact card spacing. |
| `label-shape` | pill | How labels show on cards: `pill`, `circle` or `square`. |
| `show-column-selector` | true | Show the toolbar column dropdown. Hiding it clears the chosen-column filter; narrow-board navigation stays available. |
| `show-completed-days` | 7 | Completed tasks show for this many days after their done date. 0 hides them. |
| `sort-completed-subtasks` | false | List a card's completed subtasks after its open ones. **Subtask order** in the Appearance tab. |
| `hide-completed-subtasks` | false | Hide a card's completed subtasks, unless they have open subtasks. |
| `overdue-bar` | true | Show the red bar on overdue cards. |
| `open-links` | popup | Where a card's note and the links in its text open: `popup` or `tab`. |
| `quick-filters` | High priority, Overdue and the first label | The board's quick filters; see [Quick filters](filters.md#quick-filters). |
| `quick-filters-menu` | false | **Group filters in a menu**. |
| `quick-filters-visible` | none | **Filters to keep visible**, the first few left on the toolbar. |
| `quick-filters-visible-mobile` | none | **Filters to keep visible in single-column view**. |
| `label-next` | 1 | The next new label's permanent number, managed by the label editor. |
| `new-tasks` | default | Where tasks added on this board go: `default` (the plugin setting), `daily` or `note`. |
| `new-tasks-note` | | The note for `new-tasks: note`, created if missing. |
| `new-tasks-heading` | | The section new tasks go at the end of; empty adds to the end of the note. |

A cell with more than 25 cards shows the first 25, then **N more**, which shows the next 25 each time you select it; **Show fewer** goes back. Done and No due date start from `done-limit` and `undated-limit` instead. The extra cards stay shown while the board is open, but not after you close it, so a large board opens without drawing every card. Done and No due date do remember being expanded, and then start from their first 25. Column and row counts, **Select all** and **Select column** still include every card.

Every board gets an **Open board: ‹name›** command, so you can give each board its own hotkey, and an **Add task to ‹name›: ‹column›** command for each column but Done; see [Add a task](tasks.md#add-a-task). Command ids come from the slug and the column, so hotkeys survive renaming the note. Renaming a column, or renaming the board's tags, gives its commands new ids, so set those hotkeys again.

The column name `Label` is reserved for the `#tt/<board>/label/<id>` tag namespace. Use a different column name.
