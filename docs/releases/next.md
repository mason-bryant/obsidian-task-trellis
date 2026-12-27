[← Release notes](README.md)

# Next release

What has changed since the last release (1.4.1), so the maintainer knows what to validate before tagging. Every pull request that changes something users see adds a line here. A version bump starts its release notes from this list, then empties it.

- **Hide empty weeks** beside **Arrange** lets each board skip gaps while keeping Due now and the rest of the current week visible. Future week rows count weeks with matching cards across all columns. Check distant dates, filters, moving cards, and restoring consecutive weeks. The preference starts off and leaves board and task notes unchanged. ([#82](https://github.com/mason-bryant/obsidian-task-trellis/issues/82))

- The column picker beside the new toggle keeps its full touch height in WebKit. Check alignment when the toolbar wraps.

- A label’s pencil editor now offers **Delete label…**, with confirmation. Deleting removes its definition and card badges on that board while preserving task tags and filter rules; task Undo does not restore it. Deleted numeric IDs are not reused, including on boards with a missing or outdated `label-next`. Check deletion from card and composer pickers, cancelling with an unsaved edit, keyboard focus, failed-write retry, and deleting the last label. Existing vault formats remain compatible. ([#84](https://github.com/mason-bryant/obsidian-task-trellis/issues/84))

- Quick filters have a **Single select** option (`single-select: true` in the board note), off by default. Selecting one clears all other quick filters. Selecting any other quick filter clears it. Check both directions across the toolbar and menu, including the announcement count, and check that regular filters still combine. Devices on 1.4.1 ignore the option and remove it from the board note when saving quick filter settings. ([#80](https://github.com/mason-bryant/obsidian-task-trellis/issues/80))
