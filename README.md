# World Racer — Omarchy Bar Widget

A checkered-flag [World Racer](https://world-racer.vercel.app) widget for your Omarchy bar — hover or open it for today's daily track, with one click to race it in Game Vibes.

![World Racer bar widget preview](preview.png)

## What it does

- Shows a compact checkered-flag icon in your Omarchy bar (icon-only in every state, horizontal or vertical), with today's World Racer daily track in the hover tooltip.
- Left-clicking opens a themed popup card with the full daily track name, country, and a **Play World Racer** button that launches the game in Game Vibes.
- If World Racer is not installed in `~/Games/vibes/world-racer/`, the card offers a one-click **Install World Racer** button backed by Omarchy's own Game Vibes installer.

## Requirements

- Omarchy 4.6+ (Quattro)
- Game Vibes (included with Omarchy)
- `curl` (included with Omarchy)
- Internet access for fetching today's daily track (optional; local launch still works offline)

## Install the plugin

```bash
omarchy plugin add https://github.com/parth4/omarchy-world-racer-plugin --enable
omarchy bar put io.github.parth4.world-racer --section right
```

You can replace `right` with any bar section (`left`, `centerBegin`, `centerEnd`, `tray`, or `right`).

## Install the game

Install World Racer from the popup card's **Install World Racer** button, or from a terminal:

```bash
omarchy games vibes install https://github.com/parth4/omarchy-world-racer-game
```

## Usage

- **Left click**: open or close the popup card.
- **Middle click**: refresh today's daily track immediately.
- **Right click**: launch World Racer directly in Game Vibes (opens the card if the game is not installed yet).

### Open from a keybinding or script

You can open, toggle, or close the popup card from a Hyprland keybinding or script using `omarchy-shell`:

```bash
omarchy-shell shell summon io.github.parth4.world-racer
omarchy-shell shell toggle io.github.parth4.world-racer
omarchy-shell shell hide io.github.parth4.world-racer
```

## Settings

The widget supports two per-widget settings in your bar layout configuration (`~/.config/omarchy/shell.json` under the `io.github.parth4.world-racer` entry, or through Omarchy's bar widget settings):

| Setting | Type | Default | Description |
| --- | --- | --- | --- |
| `backgroundRefresh` | boolean | `true` | Enable or disable periodic background checks for the daily track. When disabled, no background timer runs and checks only happen on load, popup open (when stale), or middle click. |
| `refreshMinutes` | integer | `60` | Minutes between background checks (`30`–`720`, step `30`). |

## Network & privacy

- When enabled, the widget performs a single read-only `GET https://world-racer.vercel.app/api/daily-bake` request (5 s timeout, 64 KB size cap) once per refresh interval, plus on shell load, manual refresh, or when opening the popup after 10 minutes.
- No account, no API keys, no scores written, and no telemetry.
- Clicking **Install World Racer** invokes Omarchy's built-in `omarchy-games-vibes-install` command to clone `https://github.com/parth4/omarchy-world-racer-game.git` into `~/Games/vibes/world-racer`.

## Remove

```bash
omarchy plugin remove io.github.parth4.world-racer
```

Removing the plugin leaves the World Racer game installed. To remove the game as well:

```bash
omarchy games vibes remove world-racer
```

## External dependencies

No bundled binaries or third-party packages. Uses Omarchy's built-in Game Vibes commands (`omarchy-games-vibes-launch`, `omarchy-games-vibes-install`), `omarchy-notification-send`, `xdg-open`, and `curl`.

## License

MIT — see [LICENSE](LICENSE). Applies to this plugin repository only; the World Racer game itself is not covered by this license.
