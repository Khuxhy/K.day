# k.day

A tiny, minimal, fun **menu bar / system tray calendar** and daily to-do utility you can download straight from GitHub. No Dock icon, no accounts, no cloud—just your day, tucked quietly at the top (macOS) or bottom-right (Windows/Linux) of your screen.

![k.day preview with Bagira in loaf mode](docs/preview.png)

## Download

Get the latest prebuilt desktop app in one click from GitHub Releases:

[![Download Latest Release](https://img.shields.io/github/v/release/Khuxhy/K.day?label=Download%20k.day&style=for-the-badge)](https://github.com/Khuxhy/K.day/releases/latest)

- **macOS:** download the `.dmg` (universal for Apple Silicon & Intel) and drag **k.day** to Applications.  
  *First launch note (unsigned build):* if macOS warns about an unidentified developer, right-click **k.day** → **Open** (or run `xattr -cr /Applications/k.day.app`).
- **Windows:** download the `.msi` or `.exe` installer.
- **Linux:** download the `.AppImage` or `.deb`.

## Meet Bagira 🐈‍⬛

**Bagira** is my beloved babycat, hope he keeps u company and cheers u up just like he cheers me up.

He's a tiny, optional black Persian cat with orange eyes animated with **real pose-by-pose cat sprites** (`sit`, alternating `walk`, mid-air `jump`, play-bow `stretch`, tucked `loaf`, and curled-up `sleep`!). Every task you complete feeds him a **treat** (`🐟`, `🍣`, `🍤`, `🍗`), tap him for varied emoticon chats (including *"hi my name is bagira :3"*), and pick between **Pixel** and **Chibi** styles or toggle him on/off anytime using the **cat icon in the header** or at the top of **Settings**.

## Features

- **Menu bar / tray popover** — anchors cleanly beneath (or above) your tray icon and closes on blur or `Esc`.
- **Live progress ring icon** — fills up as you check off today's tasks.
- **Future-day planning** — schedule tasks on any date; they appear automatically when the day arrives.
- **Natural-language quick add** — type `"gym fri 7pm"`, `"call mom tomorrow"`, or `"read book someday"`.
- **Carry-forward ritual** — unfinished past tasks appear in a gentle **Sweep** card with **Today · Tomorrow · Drop** actions, age badges (`↪ 2d`), and a friendly nudge after 3 carries.
- **Daily emoji stickers** — stick one tiny emoji on any day square like a paper wall calendar.
- **Someday drawer** — keep undated ideas handy and drag them onto any date when ready.
- **Notifications** — native morning digest (*"Your to-do for today"*), optional evening sweep nudge, and timed task reminders.
- **Themes** — 6 built-in themes (*Midnight Ink*, *Warm Paper*, *Matcha*, *Terminal*, *Sunset*, *Pixel Pop*), auto light/dark mode, and drop-in community `.json` themes.
- **Local-first** — everything lives in one readable `tasks.json` file on your machine.
- **Subtle micro-delight** — checkbox pop animation, optional Web Audio chimes, and a tiny confetti burst when you clear today's list.

## Run Locally

### 1. Browser preview (fastest way to try the UI)
```bash
npm install
npm run dev
```
Runs at `http://localhost:1420` with a `localStorage` fallback so anyone can preview **k.day** in a browser without Rust.

### 2. Full desktop menu bar / tray app (Tauri v2)
Prerequisites: Node.js 18+ and Rust (`rustup`).

```bash
npm install
npm run tauri dev
```

Build an installer for your OS:
```bash
npm run tauri build
```

## Custom Themes

Drop any `.json` theme file (see [`themes/lavender-mist.json`](themes/lavender-mist.json)) into your **k.day** themes folder (**Settings → Themes folder**) and restart **k.day**. Pull requests with new themes are super welcome! See [CONTRIBUTING.md](CONTRIBUTING.md).

## Keyboard Shortcuts

- `Cmd/Ctrl + Shift + T` — toggle **k.day** and focus quick-add
- `Esc` — close menu / exit settings / hide popover
- Double-click any task — edit title inline
