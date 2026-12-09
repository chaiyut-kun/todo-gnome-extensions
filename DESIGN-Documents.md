# Design Document

## Overview

Gnome Browser Switcher is a lightweight Gnome Shell extension that provides a quick way to switch the default browser through the system panel. The extension uses standard Gnome Shell APIs for panel integration and GIO/GSettings for managing system browser settings.

**Design Principles:**

- **Simplicity First**: Minimal code, no configuration UI, straightforward functionality
- **Zero External Dependencies**: Uses only APIs included in Gnome Shell
- **Standard Compliance**: Follows XDG Desktop Entry Specification for browser detection

The extension consists of three main components:

- **Indicator** - displays an icon in the system panel
- **Browser Manager** - detects and manages browsers
- **Menu Builder** - creates the popup menu with browsers

## Architecture

```mermaid
graph TD
    A[Extension Entry Point] --> B[Browser Manager]
    A --> C[Indicator]
    C --> D[Menu Builder]
    B --> D
    B --> E[GSettings/xdg-settings]
    D --> F[User Interaction]
    F --> B
    B --> C
```

### Technology Stack

- **Gnome Shell Extension API** - for panel integration
- **GJS (GNOME JavaScript)** - programming language
- **GIO/GSettings** - for system settings management
- **xdg-settings** - for changing the default browser
- **Desktop Entry Specification** - for detecting installed browsers

## Components and Interfaces

### 1. Extension Entry Point (extension.js)

Main extension file that manages the lifecycle.

**Responsibilities:**

- Initialize extension when Gnome Shell loads
- Create and destroy components
- Handle enable/disable events

**Key Methods:**

```javascript
function init() // Initialize metadata
function enable() // Activate extension
function disable() // Deactivate and cleanup resources
```

### 2. Browser Manager (browserManager.js)

Responsible for browser detection and default browser management.

**Responsibilities:**

- Scan system to detect installed browsers
- Get current default browser
- Change default browser
- Monitor default browser changes

**Key Methods:**

```javascript
getInstalledBrowsers(); // Returns array of browser objects
getCurrentDefaultBrowser(); // Returns ID of current browser
setDefaultBrowser(browserId); // Sets new default browser
watchDefaultBrowser(callback); // Subscribe to changes
```

**Browser Object Structure:**

```javascript
{
  id: 'firefox.desktop',
  name: 'Firefox',
  icon: 'firefox',
  execPath: '/usr/bin/firefox'
}
```

### 3. Indicator (indicator.js)

System tray component that displays the icon and menu.

**Responsibilities:**

- Display current browser icon in the panel
- Update icon when browser changes
- Show popup menu on click
- Position in system tray near clock

**Key Methods:**

```javascript
constructor(browserManager);
updateIcon(browserId); // Updates indicator icon
show(); // Shows indicator in panel
hide(); // Hides indicator
destroy(); // Cleans up resources
```

**Integration:**

- Extends `PanelMenu.Button` from Gnome Shell
- Added to `Main.panel.addToStatusArea()`

### 4. Menu Builder (menuBuilder.js)

Creates and manages the popup menu with browsers.

**Responsibilities:**

- Build menu with browser list
- Display browser icons and names
- Mark current browser
- Handle user browser selection

**Key Methods:**

```javascript
buildMenu(browsers, currentBrowserId); // Creates menu
updateCurrentBrowser(browserId); // Updates marker
onBrowserSelected(callback); // Selection handler
```

**Menu Structure:**

- PopupMenuItem for each browser
- Icon + browser name
- Checkmark for current browser
- Separator between browsers (optional)

## Data Models

### Browser Information

Browsers are represented as objects with the following fields:

```javascript
{
  id: String,           // Desktop file ID (e.g., 'firefox.desktop')
  name: String,         // Display name (e.g., 'Mozilla Firefox')
  icon: String,         // Icon name or path (e.g., 'firefox')
  execPath: String,     // Path to executable
  desktopFile: String   // Full path to .desktop file
}
```

### Extension Metadata (metadata.json)

```json
{
  "uuid": "browser-switcher@gnome-shell-extensions",
  "name": "Browser Switcher",
  "description": "Quick default browser switching",
  "shell-version": ["45", "46"],
  "url": "https://github.com/[username]/gnome-browser-switcher"
}
```

## Implementation Details

### Browser Detection

Browsers are detected by scanning `.desktop` files in standard directories:

- `/usr/share/applications/`
- `/usr/local/share/applications/`
- `~/.local/share/applications/`

Filtered by `WebBrowser` category in desktop entry.

### Default Browser Management

Two approaches are used:

1. **xdg-settings** (primary):

```bash
xdg-settings get default-web-browser  # Get current
xdg-settings set default-web-browser firefox.desktop  # Set
```

1. **GSettings** (fallback):

```javascript
const settings = new Gio.Settings({
  schema_id: "org.gnome.desktop.default-applications.web",
});
settings.get_string("browser");
settings.set_string("browser", "firefox.desktop");
```

### Icon Management

Icons are loaded through Gnome Shell Icon Theme:

```javascript
const icon = new St.Icon({
  gicon: Gio.icon_new_for_string(browser.icon),
  style_class: "system-status-icon",
});
```

Fallback to generic browser icon if browser icon is not found.

### File Structure

```
gnome-browser-switcher/
├── extension.js           # Entry point (~150 lines)
├── metadata.json          # Extension metadata
├── browserManager.js      # Browser detection and management (~300 lines)
├── indicator.js           # System tray indicator (~200 lines)
├── menuBuilder.js         # Menu construction (~150 lines)
├── stylesheet.css         # Minimal custom styling (optional, ~50 lines)
├── LICENSE                # GPL-3.0 license
└── README.md              # Installation and usage instructions
```

**Note**: No prefs.js or GSettings schemas - keeping it simple with zero configuration.

## Error Handling

### Browser Detection Failures

- **Scenario**: No browsers found
- **Handling**: Show "No browsers found" message in menu
- **Logging**: Log to journal via `log()`

### Default Browser Change Failures

- **Scenario**: xdg-settings returns error
- **Handling**:
  1. Try fallback via GSettings
  2. Show notification to user
  3. Do not change indicator icon
- **Logging**: Log error details

### Permission Issues

- **Scenario**: Insufficient permissions to change settings
- **Handling**: Show notification with explanation
- **Recovery**: Do not block extension operation

### Icon Loading Failures

- **Scenario**: Browser icon not found
- **Handling**: Use fallback icon 'web-browser'
- **Logging**: Warning to journal

## Testing Strategy

### Manual Testing

1. **Installation Testing**
   - Install extension via `gnome-extensions install`
   - Verify appearance in extensions list
   - Activate via `gnome-extensions enable`

2. **Functional Testing**
   - Verify icon display in tray
   - Open menu and verify browser list
   - Switch browser and verify icon change
   - Open link and verify correct browser opens

3. **Edge Cases**
   - Test with one browser
   - Test with no browsers (remove all)
   - Test with custom .desktop files
   - Gnome Shell reload (Alt+F2, 'r')

### Integration Testing

- Verify compatibility with different Gnome Shell versions (45, 46)
- Test on different distributions (Ubuntu, Fedora, Arch)
- Check conflicts with other extensions

### Performance Considerations

- Browser scanning performed once at initialization
- Browser list caching
- Minimal memory usage (single indicator)
- Fast icon updates (<1 second)

## Security Considerations

- Use only system APIs
- Validate desktop file paths
- Safe execution of xdg-settings via GLib.spawn_command_line_sync
- Do not execute arbitrary user commands

## Distribution and Publishing

### extensions.gnome.org Requirements

The extension will be published on extensions.gnome.org after local testing. Requirements:

1. **Metadata Completeness**
   - Valid UUID format
   - Accurate shell-version compatibility
   - Clear description and name
   - Valid URL to source repository

2. **Code Quality**
   - No syntax errors
   - Proper resource cleanup
   - No memory leaks
   - Follows Gnome Shell extension best practices

3. **Packaging**
   - ZIP file with all required files
   - Proper directory structure
   - LICENSE file included
   - README with clear instructions

4. **Testing**
   - Tested on Gnome Shell 45 and 46
   - No conflicts with common extensions
   - Proper error handling
   - Clean enable/disable cycle

### Publication Process

1. Complete local development and testing
2. Create ZIP package: `gnome-extensions pack`
3. Test installation from ZIP
4. Submit to extensions.gnome.org
5. Respond to review feedback
6. Publish approved extension

## Future Enhancements

**Note**: These are explicitly out of scope for v1.0 to maintain simplicity.

1. **Browser Profiles** - Support switching between profiles of same browser
2. **Keyboard Shortcuts** - Global shortcuts for quick switching
3. **Browser Filtering** - Hide specific browsers from the list
4. **Custom Icons** - User-provided icons for browsers

## Dependencies

### Runtime Dependencies

**Zero External Dependencies** - The extension uses only what's included in Gnome Shell:

- Gnome Shell 45+ (required)
- GJS (included in Gnome Shell)
- GIO/GLib (included in Gnome Shell)
- xdg-utils (typically pre-installed on all Gnome systems)

### Development Dependencies

- gnome-extensions CLI tool (for packaging and testing)
- Text editor (no build system required)

## Deployment

### Installation Methods

1. **Manual Installation**

```bash
mkdir -p ~/.local/share/gnome-shell/extensions/browser-switcher@gnome-shell-extensions
cp -r * ~/.local/share/gnome-shell/extensions/browser-switcher@gnome-shell-extensions/
gnome-extensions enable browser-switcher@gnome-shell-extensions
```

1. **ZIP Package**

```bash
zip -r browser-switcher@gnome-shell-extensions.zip *
gnome-extensions install browser-switcher@gnome-shell-extensions.zip
```

1. **GNOME Extensions Website** (future)
   - Publish on extensions.gnome.org
   - Automatic updates

### Uninstallation

```bash
gnome-extensions disable browser-switcher@gnome-shell-extensions
gnome-extensions uninstall browser-switcher@gnome-shell-extensions
```
