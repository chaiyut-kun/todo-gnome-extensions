## Summary
<!-- Briefly describe what this PR changes and why. -->

## Related Issue
<!-- Closes #... -->

## Verification
- [ ] `make check` passes locally (core isolation, GNOME 50 lint, strict schema check, core unit tests)
- [ ] Pure `extension/core/` isolation preserved (no `St`/`Clutter`/`Shell`/`Main` imports)
- [ ] `disable()` cleans up any newly added signals, timers, keybindings, or actors
- [ ] Documentation updated (`README.md` / `docs/` / `CHANGELOG.md`) if user-facing behavior changed
- [ ] Tested in GNOME Shell (`make kit` or `make proof`) for UI changes
