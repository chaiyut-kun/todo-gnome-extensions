testall:
	@gjs -m tests/runner.js

schemas:
	@glib-compile-schemas extension/schemas/
