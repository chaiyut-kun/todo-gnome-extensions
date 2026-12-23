UUID := simple-todo@chaiyut-kun
DIST_DIR := dist
BUNDLE := $(DIST_DIR)/$(UUID).shell-extension.zip

.PHONY: testall check schemas hooks link kit enable proof proof-all demos package install uninstall clean

testall:
	@gjs -m tests/runner.js

check:
	@./scripts/check.sh

schemas:
	@glib-compile-schemas extension/schemas/

hooks:
	@cp scripts/pre-commit .git/hooks/pre-commit && chmod +x .git/hooks/pre-commit

link:
	@ln -sfn "$(CURDIR)/extension" ~/.local/share/gnome-shell/extensions/$(UUID)

kit:
	@dbus-run-session gnome-shell --devkit --wayland

enable:
	@gnome-extensions enable $(UUID)

package:
	@mkdir -p $(DIST_DIR)
	@gnome-extensions pack extension \
		--extra-source=core \
		--extra-source=services \
		--extra-source=ui \
		--extra-source=icons \
		--schema=schemas/org.gnome.shell.extensions.simple-todo.gschema.xml \
		--out-dir=$(DIST_DIR) \
		--force
	@echo "Built $(BUNDLE)"

install: package
	@gnome-extensions install --force "$(BUNDLE)"
	@echo "Installed $(UUID)."
	@echo "If this is a first-time install on Wayland, log out and log back in, then run:"
	@echo "  gnome-extensions enable $(UUID)"

uninstall:
	@gnome-extensions uninstall $(UUID)

clean:
	@rm -rf $(DIST_DIR)

proof:
	@python3 scripts/ui-proof/runner.py --scenario "$(SCENARIO)" --mode "$(or $(MODE),proof)" $(if $(OUT_DIR),--out-dir "$(OUT_DIR)",)

proof-all:
	@python3 scripts/ui-proof/runner.py --all --mode "$(or $(MODE),proof)" $(if $(OUT_DIR),--out-dir "$(OUT_DIR)",)

demos:
	@python3 scripts/demos/record_demos.py
