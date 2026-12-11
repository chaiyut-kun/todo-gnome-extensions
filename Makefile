testall:
	@gjs -m tests/runner.js

check:
	@./scripts/check.sh

schemas:
	@glib-compile-schemas extension/schemas/

hooks:
	@cp scripts/pre-commit .git/hooks/pre-commit && chmod +x .git/hooks/pre-commit

link:
	@ln -sfn "$(CURDIR)/extension" ~/.local/share/gnome-shell/extensions/simple-todo@chaiyut-kun

kit:
	@dbus-run-session gnome-shell --devkit --wayland

enable:
	@gnome-extensions enable simple-todo@chaiyut-kun
