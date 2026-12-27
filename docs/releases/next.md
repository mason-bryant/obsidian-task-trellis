[← Release notes](README.md)

# Next release

What has changed since the last release (1.4.1), so the maintainer knows what to validate before tagging. Every pull request that changes something users see adds a line here. A version bump starts its release notes from this list, then empties it.

- **Hide empty weeks** beside **Arrange** lets each board skip gaps while keeping Due now and the rest of the current week visible. Future week rows count weeks with matching cards across all columns. Check distant dates, filters, moving cards, and restoring consecutive weeks. The preference starts off and leaves board and task notes unchanged. ([#82](https://github.com/mason-bryant/obsidian-task-trellis/issues/82))

- The column picker beside the new toggle keeps its full touch height in WebKit. Check alignment when the toolbar wraps.

- A label’s pencil editor now offers **Delete label…**, with confirmation. Deleting removes its definition and card badges on that board while preserving task tags and filter rules; task Undo does not restore it. Deleted numeric IDs are not reused, including on boards with a missing or outdated `label-next`. Check deletion from card and composer pickers, cancelling with an unsaved edit, keyboard focus, failed-write retry, and deleting the last label. Existing vault formats remain compatible. ([#84](https://github.com/mason-bryant/obsidian-task-trellis/issues/84))

- Quick filters have a **Single select** option (`single-select: true` in the board note), off by default. Selecting a filter with it on clears the other quick filter selections, on the toolbar and in the filter menu. Selecting one that turns others off announces how many. Check that a board whose filters don't use it combines them as before. Compatibility: a device still on 1.4.1 ignores the option, and saving quick filter settings there removes it from the board note. ([#80](https://github.com/mason-bryant/obsidian-task-trellis/issues/80))
