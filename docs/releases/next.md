[← Release notes](README.md)

# Next release

What has changed since the last release (1.4.1), so the maintainer knows what to validate before tagging. Every pull request that changes something users see adds a line here. A version bump starts its release notes from this list, then empties it.

- Quick filters have a **Single select** option (`single-select: true` in the board note), off by default. Selecting a filter with it on clears the other quick filter selections, on the toolbar and in the filter menu. Selecting one that turns others off announces how many. Check that a board whose filters don't use it combines them as before. Compatibility: a device still on 1.4.1 ignores the option, and saving quick filter settings there removes it from the board note. ([#80](https://github.com/mason-bryant/obsidian-task-trellis/issues/80))
