[← UX rules](README.md)

# Accessibility

## Rules

- Every essential action done by dragging or swiping also has a keyboard or button alternative. Prefer native buttons, inputs and checkboxes; a custom role carries its own state and keyboard behavior. Icon-only controls have names that say what they do, and which item, where several look alike.
- Focus is always visible. After a redraw, focus returns to the same item or control, found by a stable id rather than a reference to the old element, or to its card if the control has no id of its own, as a link in a card's text doesn't. Menus return focus to their trigger, and nested editors to the control that opened them. A button that is disabled while its work saves first moves focus to its editor's text box, so focus never falls to the page: the composer's check, the board name editors' and Task not saved's do this. Background updates never take focus from another window.
- Headings and groups describe a form's structure. Visual placeholders and drag copies are hidden from assistive technology and contain no focusable controls.
- Results are said from the board's or dialog's live region: a new Undo action (Task moved), a new reorder position, a changed selection count or bulk result, how many cards a new search matches, and a new filter warning or note on a removed column. The boards sidebar says Task added to ‹board›, since the board may not be in view. Errors that need attention are said as alerts. Each board, dialog and boards sidebar has one status region and one alert region, kept across redraws, and the text is set just after the redraw, because VoiceOver says nothing for a status drawn with its text or created and filled at once. The visible Undo bar, bulk status and filter warnings aren't live regions themselves, so nothing is said twice.
- Obsidian's notices aren't spoken, so every notice goes through the shared helper and is also said from the region of the board in the active view, or of its settings dialog: failures as alerts, other notices, such as a task added to a note the board's filters hide, as statuses.
- Color is never the only signal. Label squares have descriptions, and the labels on cards are named after their label, and selections and active filters have a checkmark or a pressed state. Label text is chosen for at least 4.5:1 contrast with its label's color. Surfaces and text use Obsidian's theme colors.
- The color picker's sliders are native range inputs, so arrow keys, Page Up/Down and Home/End move them and screen readers can adjust them. Each is named, and says its value with its unit; hue adds a rough color name, such as 216°, blue. When a color rule's opacity would leave a card's details below 4.5:1 contrast in the current theme, the picker shows a warning, and the opacity slider's value says so too.
- Touch targets are 44px, with space between them. A small control can keep its look with a bigger area to tap around it, as a card's completion checkbox and source link do.
- Reduced motion turns animation off, and nothing depends on it: rows sliding aside and columns settling aren't needed to understand the result, and the drop indicator shows without animation. Long and enlarged text stays usable without covering nearby controls.

### Keyboard alternatives today

- **Search:** Cmd/Ctrl+F in a board view focuses the search box. Enter moves to the first matching card; Escape clears the box, and with it empty, does what Escape does on the board.
- **Cards and subtasks:** Tab to a card or subtask. Enter edits it, or opens its source line when the Tasks plugin isn't installed. Alt+Up/Down moves an open card within its cell, and ⋯ Move to… moves a card or subtask to another column or date row.
- **One-column boards:** the Previous column and Next column buttons beside the page dots.
- **Desktop subtasks:** Alt+Up/Down on an open subtask's row moves it past its visible neighbor, including in narrow desktop panes. Saving keeps focus on the moved row, and the Undo status says Subtask reordered.
- **Quick filters** say whether they're on. When a selection clears other filters, announce how many were turned off. This includes switching from a Single select filter to a regular filter. For example, “Work on. 1 other quick filter turned off.”
- **Settings lists:** column and quick-filter grips move with Arrow Up/Down and Home/End, with the new position announced.
- **Column separators:** Arrow Left/Right resize, with Shift for bigger steps, and Home resets all widths. VoiceOver reads a separator's value but not its name, so the value names the column: Backlog column, 240 pixels.
- **Settings and editors:** the settings tabs work with the keyboard, and editor headers have named save and close buttons.

## Exceptions

- Drag grips on cards, desktop subtasks and settings rows, and the column-resize separators, are narrower than 44px, so they don't take space from or cover what's beside them. They keep their full height, and what they do has an alternative that isn't a drag. This doesn't extend to other buttons.
- A color rule's solid tint is a color-only signal on the card; a pattern tells rules apart without relying on color. The tint repeats what the rule matched, which the card mostly shows already (its note, labels, priority and due date), so it's a quicker way to scan rather than the only way to know. Screen readers hear the rule's name first in the card's description.
- Board settings and the board name editor have status regions of their own besides the dialog's one: a filter's message, the destination advice and the saving progress. They haven't been checked with VoiceOver, and might repeat or skip something.
- On touch screens, a filter's parts, its dropdowns, value box and trash button, are 44px tall but sit edge to edge in one box, with dividers between them rather than space, as in Bases' filter editor, which the maintainer wants it to match.

## Where it lives

- Focus after a redraw: `renderBoard` in [renderBoard.ts](../../src/ui/renderBoard.ts) refocuses the control whose `data-board-focus` key matches the one that had focus. Menu triggers find their current button the same way.
- Label text contrast: [labels.ts](../../src/core/labels.ts). The color picker's slider names, values and contrast warning: [colorPicker.ts](../../src/ui/colorPicker.ts). Focus outlines, 44px sizing and reduced motion: [styles.css](../../styles.css).
- Live regions: `announce` and `clearForRedraw` in [announce.ts](../../src/ui/announce.ts), used by [renderBoard.ts](../../src/ui/renderBoard.ts) and [renderBoardSettings.ts](../../src/ui/renderBoardSettings.ts). Notices said from them: [notice.ts](../../src/obsidian/notice.ts).
- Keyboard reordering and its announcement: [reorderRows.ts](../../src/ui/reorderRows.ts) and [renderBoardSettings.ts](../../src/ui/renderBoardSettings.ts). Column separators: [columnResize.ts](../../src/ui/columnResize.ts). The touch drag copy is hidden and inert: [touchCardDrag.ts](../../src/ui/touchCardDrag.ts).
