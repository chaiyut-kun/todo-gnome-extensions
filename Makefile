testall:
	@gjs -m tests/runner.js

schemas:
	@glib-compile-schemas extension/schemas/

link:
	@ln -sfn "$(CURDIR)/extension" ~/.local/share/gnome-shell/extensions/simple-todo@chaiyut-kun

kit:
	@dbus-run-session gnome-shell --devkit --wayland

enable:
	@gnome-extensions enable simple-todo@chaiyut-kun
