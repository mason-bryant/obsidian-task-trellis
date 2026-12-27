[← Testing rules](README.md)

# UI checklists

What to check for each kind of UI change. The rules being checked are in the [UX rules](../design/README.md).

## By kind of change

| Change | Check at least |
| --- | --- |
| Settings styles or shared controls | The edited settings section, the main toolbar, card actions, long names, and quick filters both on the toolbar and in the menu |
| Drag, resize or scroll | Mouse and touch, cancelling and closing mid-gesture, edge scrolling, the keyboard alternative, and the scroll position afterwards; native Obsidian when available |
| Editors and saving | Success; failure with the draft kept; no duplicate submit; IME; focus; the layout with the phone keyboard open |
| Board columns | Renaming, reordering and removing a column, then the board: renamed columns keep their cards, and a removed column's note in Setup's Columns names where its open cards went |
| Filters and bulk selection | Matches versus context-only tasks, scope and counts, stale tasks, partial writes and Undo |
| Shared CSS or layout | Wide desktop, a narrow desktop pane, phone width, one chosen column, light and dark themes, the user's installed theme, enlarged text |

## Look and feel

- Long names, several label squares, no labels, and disabled and active states.
- Light and dark themes, and the user's installed theme when available.
- After changing the settings editor or the toolbar, look at both.
- Long cells, in an ordinary cell and in Done or No due date with their limits: More moves focus to the first card it adds, and a focused or just-moved card past the limit stays shown.
- After changing what a card or cell draws, open a large board: `npm run harness`, then `dev/harness.html?load=2000`, at phone width and wide. The [development guide](../development.md#repeatable-readiness-checks) says how to measure its memory. Long cells are tested in [cellPaging](../../tests/cellPaging.test.ts).

## Wording

- Read every new or changed string against the [wording rules](../design/wording.md): sentence case, verbs, "…", counts.
- Read each new notice as the user would see it: it says what failed, whether anything was saved, and what to do next.

## Buttons, icons and menus

- Toolbar wrapping and menu placement in narrow panes. Settings stays last in visual and keyboard order, with the column selector shown or hidden and selection mode on or off.
- Every checkbox for Appearance's own settings checks to hide and unchecks to show. Existing saved preferences open unchanged; Save and Cancel preserve their meanings.
- Open and dismiss each menu with the pointer and with the keyboard. Check focus and checkmarks after a redraw.
- Tests: [quickFilterMenu](../../tests/quickFilterMenu.test.ts) (overflow, checked state, active count and focus on dismissal; its toggle doesn't redraw; Single select from the toolbar and the menu), [subtaskVisibility](../../tests/subtaskVisibility.test.ts) (the Subtasks menu and focus after a redraw), [narrowBoard](../../tests/narrowBoard.test.ts) (Move to…), [quickFilters](../../tests/quickFilters.test.ts) (copy, remove and reorder) and [editorHeader](../../tests/editorHeader.test.ts) (header order).

## Editing and saving

- Save, Cancel, Escape, returning from a nested editor, and successful navigation.
- An unavailable destination and a failed write: the draft is kept, and retrying doesn't add a duplicate.
- The phone keyboard open at phone width, long forms and enlarged text. Resizing a desktop browser doesn't prove keyboard clearance.
- IME confirmation, multiline entry, and focus after a redraw.
- Composer labels: pick labels on a board cell's composer and in the boards sidebar's; the box stays open while the picker is, the labels show above the text, focus returns to the Labels button, and the task is added with them. Check the action row fits a 240px column on a touch screen.
- Delete label: open the pencil from a card and from each composer, cancel the warning with Cancel, X and Escape, and keep the unsaved name and color. Confirm deletion, check the picker and card badges, then inspect unchanged task tags. Delete the last label and a search’s only match, and check focus. Fail a write, retry, and try closing or submitting again while it is pending. A later new label must not reuse the deleted ID; concurrent palette edits must survive. Adapter coverage: [labelPalette](../../tests/labelPalette.test.ts); picker coverage: [labelPicker](../../tests/labelPicker.test.ts).
- Board settings tabs: a first open starts on Appearance. Close from another tab with the X, Escape, Save and Discard changes, and it opens there next time, on another board and after a reload too. Review filters and Choose task destination still go where they say. Dragging a color rule works with the rest of Appearance below it, in a long list too.
- Two composers: type in one and open another, on a board, for a subtask, and in the boards sidebar with another board open. The first closes, and opening it again brings back its text and labels; X and Escape discard them.
- First run: in a new vault with no `data.json` and no boards, turn Task Trellis on in Settings → Community plugins. The notice shows over the settings, and closing them shows the boards sidebar in front, listing the templates. Each template opens New board with it chosen. Restarting Obsidian, or turning it on in a vault that already has boards, leaves the sidebar where it was. On a phone, the sidebar opens as the left drawer.
- Reinstall: with boards in a folder other than Task Trellis, uninstall and reinstall the plugin. It restores the settings copy with a notice; without the copy, one folder of boards becomes the boards folder with a notice, and several are offered in the sidebar, Use ‹folder› making the boards appear. With Sync, the other device keeps its settings, and a settings change made on one device shows on the other.
- A board's tab: opening a note that isn't a board there, from the file explorer or a link, opens it in the editor with the note unchanged; another board opens as a board; Back returns to the board.
- Boards sidebar: + Add task follows the open board, adds to the top of its backlog with the board out of view, and keeps a draft with its board when another board is opened.
- What's new: the toolbar button, just before Settings, lists every feature, and focus returns to it on closing. Create board… opens the new board dialog, and Add suggested color rules… opens this board's Appearance tab at Card color rules with the three rules unsaved. Scroll this board's No due date column on its own changes only `undated-scroll` in the note, at once, with the window still open and the board changing behind it, and Appearance shows the same choice; a failed write restores the box and says so; on a board with no such column, the box is disabled and says why. See all release notes on GitHub opens the browser, on desktop and phone, and leaves Obsidian where it was. With an older `whatsNewSeen` in the plugin data, the first board opened shows it once with just the new features, and not again after a reload; Don't show this again, and the plugin setting, stop it; a new install doesn't show it. Click with real input in the window the board is in, since dialogs open in whichever window is active.
- New board, from the command and the boards sidebar: each template's preview shows its columns, quick filters and colors, changes with the choice and not with typing, and can't be clicked, focused or heard; on a phone it comes above the choices. Each template, checking its columns, rules and quick filters, that its name fills in until one is typed, and that a taken name shows in the dialog. The example board: its sample tasks' note, a card in every row, nothing from other notes, Add task going to that note, and the notice saying where it is.
- Rename board… and Duplicate board… in General. Renaming returns to the settings with their draft and the new title; save afterwards and check the right note changed, also after renaming the tags. Duplicating makes one note next to the original with the same settings and a new slug, and opens it; compare the task notes before and after. With unsaved settings, the dialog says they aren't copied, and the settings stay open with them.
- Add task to ‹board›: ‹column›: run it from the command palette and from a hotkey with another note open, with and without the Tasks plugin. The task goes to the top of that column's undated cell in the board's New tasks destination, the notice names the board and column, and closing the editor adds nothing. On a board with a No due date column, the editor starts with Due now's last day and the task goes to the top of that column's Due now cell; that column's own command adds it undated. Rename a column and check its command follows.
- Unsaved board settings: change a setting, then try the X, Escape and a click outside. Each asks, with Keep editing focused; Keep editing returns to the draft, and Discard changes closes without writing the note. With nothing changed, or after saving, they close at once.
- Delete board: Cancel has focus first and changes nothing. Delete board moves only the board note to the trash: compare the task notes before and after, and check the board's tab, sidebar entry and Open board command are gone. Restoring the note brings the board back.
- Tests: [editorHeader](../../tests/editorHeader.test.ts), [deleteBoard](../../tests/deleteBoard.test.ts) (the General tab and the delete warning), [settingsTabs](../../tests/settingsTabs.test.ts) (the order of the tabs, what each holds, and opening at Filters), [discardSettings](../../tests/discardSettings.test.ts) (the unsaved-changes warning, and opening on the last tab), [boardCommands](../../tests/boardCommands.test.ts) (the per-column Add task commands), [duplicateBoard](../../tests/duplicateBoard.test.ts) (Rename board… and Duplicate board… from the settings, and the copy), [saveReliability](../../tests/saveReliability.test.ts), [editorClose](../../tests/editorClose.test.ts) (dialogs that can't close while saving), [boardFocus](../../tests/boardFocus.test.ts) (composer focus, and the composer above the keyboard), [labelPicker](../../tests/labelPicker.test.ts), [NotePopup](../../tests/NotePopup.test.ts), [boardRename](../../tests/boardRename.test.ts) (the board name editor: retry, IME and spinners), [boardList](../../tests/boardList.test.ts) (the boards sidebar's composer and composer labels), [boardTemplates](../../tests/boardTemplates.test.ts) (each template's settings, the example board's tasks and the new board dialog), [whatsNew](../../tests/whatsNew.test.ts) (which features show after an update, the window and its checkboxes, and the toolbar button) and [QuickAdd](../../tests/QuickAdd.test.ts) (a missing destination, and adding to the top of the backlog).

## Drag and drop

- Move the first, a middle and the last item in both directions, including an expanded filter between collapsed ones.
- The item follows the pointer, the insertion point holds still, the edges scroll, and reduced motion works.
- Cancel, release outside any destination, and redraw or close mid-gesture: nothing is written and no drag is left stuck.
- Mouse and touch, the keyboard alternatives, settings Save and Cancel, a failed card write, and Undo.
- Settings lists in a pop-out window as well as the main one: columns, quick filters and color rules.
- Desktop subtasks: drag an open row up and down, including one with descendants and in a nested list, with Note order, with Completed last and with completed subtasks hidden. During the drag the row dims and the card insertion marker shows where it will land. Completed subtasks can't be reordered. Check Undo, Alt+Up/Down and focus after saving, a drop outside the list (it becomes a card) and into another list (nothing), a narrow desktop pane and one selected column. No subtask reordering on mobile or coarse pointers.
- Ordinary vertical scrolling, column paging, Obsidian's sidebar gestures and the toolbar layout still work.
- A No due date column longer than the board, with several columns showing and Settings → Appearance → No due date column scrolls at With the board, the default: it scrolls with the rows and has no scrollbar of its own, its outline and drop highlight reach its last card, a drop in any gap between its cards lands there, its Add task stays pinned, and the rows beside it aren't stretched. At On its own: it stays below the headers while the rows scroll, scrolls on its own with a mouse wheel and a trackpad, doesn't scroll the board at either end, and keeps its place through a redraw. Its Add task box stays at its bottom edge. Drag a card into it, within it and out of it, with edge scrolling on both sides. Check it in the middle of the columns, with every row collapsed, and with a board wider than the window. With only that column chosen, it scrolls with the board. At 600px or narrower it scrolls with the rest, as before.
- Arrange → Show completed subtasks: its checkmark follows what the board shows, and choosing it changes only `hide-completed-subtasks` in the note. Settings → Appearance → Hide completed subtasks shows the opposite. A completed subtask with open subtasks stays, the counts don't change, and focus returns to Arrange. Check it with native menus on and off, and with no subtasks on the board, where it isn't offered.
- Arrange → Sort by due date: every dated cell ends sooner-first, the notes show only the moved cards' tags changed, Done and the No due date row are untouched, and one Undo restores every note. Try it with a quick filter on, and on a board that's already sorted.
- Toggle Hide empty weeks beside Arrange with a gap of several months. Keep Due now and any remaining days of this week. Count weeks with matching cards across all columns, including after searching or changing filters. Check the dates offered by Move to… and Add task, restore consecutive weeks and collapsed rows, then reopen two boards to verify independent choices.
- Tests: [reorderRows](../../tests/reorderRows.test.ts) (the settings-list grip), [columnSettings](../../tests/columnSettings.test.ts) (reordering columns keeps the Done column), [quickFilters](../../tests/quickFilters.test.ts) (keyboard reordering keeps state and focus, and announces), [touchCardDrag](../../tests/touchCardDrag.test.ts) (the card grip), [narrowBoard](../../tests/narrowBoard.test.ts) (touch drops, native desktop drag and Alt+Down), [promoteSubtask](../../tests/promoteSubtask.test.ts) (dragging a subtask out of its card) [dueSort](../../tests/dueSort.test.ts) (fewest moves to due-date order) and [BoardView](../../tests/BoardView.test.ts) (writing a drop or a sort, previews and Undo). How Obsidian intercepts events needs native testing.

## Responsive layouts and gestures

- Wide desktop, tablet, a narrow desktop pane and phone width, and one chosen column separately. Resize a board across 600px rather than only loading it at one width.
- Scroll every column vertically, including after paging and after the index updates.
- Slow partial swipes, flicks, diagonal movement, taps on links, pinch zoom, and handle drags near the edges.
- Reach the last card above the floating toolbar, with short and long lists.
- On a real phone, tap just outside a card's completion checkbox and source link, and a settings checkbox's text: each still does what it should, and nothing looks bigger than it did.
- Pointer and keyboard resizing, resetting, and a failed save.
- Editors with the keyboard open on native iOS when available. Record browser and simulator coverage separately from devices.
- On a wide board, open a subtask composer on the last card showing above a cell's pinned Add task box, in an ordinary cell and in a No due date column: its text box and buttons sit above that box, and typing doesn't move the board again.
- Open a task and a nested subtask composer near the end of a list with an overlay keyboard. Check the input remains visible with real scroll limits, viewport resize and pan, paging and one chosen column, and after redraw. Close or move focus out and check the board regains its height. A mocked `scrollTop` that accepts unlimited values cannot validate this case.
- Tests: [columnSwipe](../../tests/columnSwipe.test.ts), [narrowBoard](../../tests/narrowBoard.test.ts), [columnResize](../../tests/columnResize.test.ts), [touchCardDrag](../../tests/touchCardDrag.test.ts) and [quickFilterMenu](../../tests/quickFilterMenu.test.ts). They set the one-column layout by hand, so the breakpoint itself needs a browser.

## Filters and selection

- Filter groups: build a nested filter, such as ((A or B) and C) or D, save it, and check the board and the note's `filter` property, then reopen the settings. Turn the groups back into plain filters and check `filter` is gone. Compare the editor with a base's filter editor, and check three levels at phone width.
- Compare what's shown, the selected count and what was actually written, including filtered subtasks and context-only parents.
- A rule that can't be read, such as a mapping under `include-tags`, on the board, a quick filter and a color rule: no tasks and a warning. Save something else and it stays; choose new rules and it goes.
- A board and a column called Constructor and `__proto__`: cards stay in their columns, moves stick, widths and collapsed rows are kept.
- Tasks without labels, renamed labels, hidden filters, the overflow menu and one chosen column.
- Try two Single select filters and two regular filters on the toolbar and in the menu. Combine the regular filters, select a Single select filter, switch to the other Single select filter, then select a regular filter. Only the regular filters can stay on together. Check the menu count, checkmarks and announcements in both directions. Press an active filter again to turn it off.
- Completed cards stay struck through and overdue cards keep their red bar while selecting, and a click in the bulk bar that misses its buttons keeps the selection.
- Modifier-click, ranges within a column, Select all with collapsed rows, clicking away to stop selecting, and selection kept while the bulk editor is open. Closing the bulk editor, saved or cancelled, returns focus to its button, and Undo while selecting keeps focus on the board, so Escape still ends selecting.
- Partial writes, edits made after selecting, selection kept after an edit, and Undo.
- Search: words in the card, the note name, labels and a subtask, accents, combined with quick filters, no results, Escape, Enter and Cmd/Ctrl+F; at phone width, that the keyboard stays open while typing.
- Color picker, in the label editor and in color rules: a palette color, each slider with a mouse, the keyboard and touch, and a typed code, checking that all three stay in step and that a gray keeps the hue slider still. For a color rule, an opacity, each pattern on the sample card and on cards, the contrast warning in light and dark themes, and Use automatic opacity. At phone width the sliders sit under their names.
- Color rules: add, clone, reorder and remove rules, a palette color and a hex code, the first matching rule winning, an overdue card's red edge, light and dark themes, selection mode, and Card color rules at phone width. Check the note's `color-rules` property after saving, and that removing the last rule removes it.
- Tests: [boardSearch](../../tests/boardSearch.test.ts), [colorRules](../../tests/colorRules.test.ts), [quickFilterHierarchy](../../tests/quickFilterHierarchy.test.ts), [quickFilters](../../tests/quickFilters.test.ts), [quickFilterMenu](../../tests/quickFilterMenu.test.ts), [bulkTriage](../../tests/bulkTriage.test.ts), [filters](../../tests/filters.test.ts) (groups read from the note, simplified and saved), [filterEditor](../../tests/filterEditor.test.ts) (the group editor) and [BoardView](../../tests/BoardView.test.ts). These include adding a column to an existing selection, Undo clearing selected snapshots, the status for selected tasks outside the view, and a mixed main-task/subtask label edit followed by Undo.

## Feedback and recovery

- Force a failed destination, a failed write, a stale snapshot and a partly successful bulk edit, with synthetic tasks or a disposable vault.
- No lost input, false success, spinner left running, duplicate submission or card preview left in the wrong place.
- Edit a note before using Undo, and check that the edit survives.
- A write that fails during Undo, such as a read-only note: the others are restored, the note is named, Undo stays, and choosing it again finishes. The same with `task-trellis:undo`.
- A damaged file beside a good one in Task Trellis recovery: the file is named at startup and in Restore board rename, the good one restores, and a new tag rename says which file to deal with.
- A successful save followed by failed navigation, and a retry after a failure. Task not saved can't be dismissed during a retry, and a successful retry from a column's command or the boards sidebar says where the task went.
- A card's source link when its note has gone, and a failed save of the plugin's own settings: each says so, and Don't show this again goes back.
- Tests: [saveReliability](../../tests/saveReliability.test.ts), [TaskWriter](../../tests/TaskWriter.test.ts), [BoardView](../../tests/BoardView.test.ts), [boardTagRename](../../tests/boardTagRename.test.ts) (the rename service), [boardRename](../../tests/boardRename.test.ts) (the board name editor), [NotePopup](../../tests/NotePopup.test.ts) and [ShortcutActions](../../tests/ShortcutActions.test.ts) (saved, then the board fails to open).

## Accessibility

- Complete the changed workflow without a pointer, and check where focus lands after saving, cancelling, a redraw and closing a menu.
- When a screen reader is available, check its names, state changes and reading order.
- Light and dark themes, enlarged text, reduced motion and narrow layouts. On native iOS, include the keyboard and touch exploration.
- Tests: [boardFocus](../../tests/boardFocus.test.ts) (focus after redraws, menus and composers, including while the composer saves; names; keyboard subtasks), [announcements](../../tests/announcements.test.ts) (live regions kept across redraws: Undo, selection, filter warnings and notices), [editorHeader](../../tests/editorHeader.test.ts), [labelPicker](../../tests/labelPicker.test.ts), [reorderRows](../../tests/reorderRows.test.ts) (keys), [quickFilters](../../tests/quickFilters.test.ts) (the position announcement), [columnResize](../../tests/columnResize.test.ts), [columnSwipe](../../tests/columnSwipe.test.ts) (reduced motion), [subtaskVisibility](../../tests/subtaskVisibility.test.ts) and [quickFilterMenu](../../tests/quickFilterMenu.test.ts) (menu state and focus), and [readiness](../../tests/readiness.test.ts) and [labels](../../tests/labels.test.ts) (label contrast). Record what was actually exercised; automation alone doesn't establish accessibility.
