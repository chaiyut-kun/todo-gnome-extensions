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

proof:
	@python3 scripts/ui-proof/runner.py --scenario "$(SCENARIO)" --mode "$(or $(MODE),proof)" $(if $(OUT_DIR),--out-dir "$(OUT_DIR)",)

proof-all:
	@python3 scripts/ui-proof/runner.py --all --mode "$(or $(MODE),proof)" $(if $(OUT_DIR),--out-dir "$(OUT_DIR)",)
