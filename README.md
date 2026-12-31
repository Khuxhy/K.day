<div align="center">

# k.day

**Tiny, local-first menu bar & system tray calendar + daily to-do app** — with **live AI session quota limits** (`Antigravity`, `Claude Code`, `Codex`, `Gemini CLI`, `Z.ai`) and **Bagira**, a floating **`BGRA 4K` animated cat companion**.

No Dock icon. No accounts. No cloud. Just your day tucked quietly at the top (macOS) or bottom-right (Windows / Linux) of your screen — plus a standalone Android companion.

<p>
  <a href="https://github.com/Khuxhy/K.day/releases/latest"><img src="https://img.shields.io/github/v/release/Khuxhy/K.day?style=flat-square&label=release&color=111827" alt="Latest release" /></a>
  <a href="https://github.com/Khuxhy/K.day/releases"><img src="https://img.shields.io/github/downloads/Khuxhy/K.day/total?style=flat-square&color=10b981" alt="Total downloads" /></a>
  <img src="https://img.shields.io/badge/platforms-macOS%20%7C%20Windows%20%7C%20Linux%20%7C%20Android-2563eb?style=flat-square" alt="Platforms" />
  <img src="https://img.shields.io/badge/Tauri-v2-24C8D8?style=flat-square&logo=tauri&logoColor=white" alt="Tauri v2" />
  <img src="https://img.shields.io/badge/Rust-backend-CE422B?style=flat-square&logo=rust&logoColor=white" alt="Rust" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-6366f1?style=flat-square" alt="MIT License" /></a>
  <a href="https://github.com/Khuxhy/K.day/stargazers"><img src="https://img.shields.io/github/stars/Khuxhy/K.day?style=flat-square&color=f59e0b" alt="GitHub stars" /></a>
</p>

![k.day preview with Bagira in loaf mode](docs/preview.png)

</div>

## Download

Click your platform below to download the latest **k.day** release directly:

<p>
  <a href="https://github.com/Khuxhy/K.day/releases/latest/download/k.day_0.2.0_universal.dmg">
    <img src="https://img.shields.io/badge/Download_for_macOS-Universal_.dmg-111111?style=for-the-badge&logo=apple&logoColor=white" alt="Download for macOS" />
  </a>
  <a href="https://github.com/Khuxhy/K.day/releases/latest/download/k.day_0.2.0_x64-setup.exe">
    <img src="https://img.shields.io/badge/Download_for_Windows-x64_.exe-0078D6?style=for-the-badge&logo=windows&logoColor=white" alt="Download for Windows" />
  </a>
  <a href="https://github.com/Khuxhy/K.day/releases/latest/download/k.day_0.2.0_amd64.deb">
    <img src="https://img.shields.io/badge/Download_for_Linux-.deb-FCC624?style=for-the-badge&logo=linux&logoColor=black" alt="Download for Linux (.deb)" />
  </a>
  <a href="https://github.com/Khuxhy/K.day/releases/latest/download/k.day_0.2.0_amd64.AppImage">
    <img src="https://img.shields.io/badge/Download_for_Linux-.AppImage-4B5563?style=for-the-badge&logo=linux&logoColor=white" alt="Download for Linux (.AppImage)" />
  </a>
  <a href="https://github.com/Khuxhy/K.day/releases/latest/download/k.day_android_arm64.apk">
    <img src="https://img.shields.io/badge/Download_for_Android-.apk-3DDC84?style=for-the-badge&logo=android&logoColor=white" alt="Download for Android (.apk)" />
  </a>
</p>

All builds & checksums: [Releases → latest](https://github.com/Khuxhy/K.day/releases/latest)

- **macOS:** download the `.dmg` (universal for Apple Silicon & Intel) and drag **k.day** to Applications.  
  *First launch note (unsigned build):* if macOS warns about an unidentified developer, right-click **k.day** → **Open** (or run `xattr -cr /Applications/k.day.app`).
- **Windows:** download `.exe` (above) or [`.msi`](https://github.com/Khuxhy/K.day/releases/latest/download/k.day_0.2.0_x64_en-US.msi).  
  *First launch note (unsigned build):* if SmartScreen prompts, click **More info → Run anyway**.
- **Linux:** download `.deb`, `.AppImage`, or [`.rpm`](https://github.com/Khuxhy/K.day/releases/latest/download/k.day-0.2.0-1.x86_64.rpm).
- **Android:** download the `.apk` (ARM64) above on your phone and tap to install *(allow "Install unknown apps" if prompted)*.

## Meet Bagira 🐈‍⬛

**Bagira** is my beloved babycat, hope he keeps u company and cheers u up just like he cheers me up.

He's a tiny, optional black Persian cat with amber eyes and **15 event-driven poses** — no random switching! Choose between three styles anytime in **Settings**:
- **`BGRA 4K`** — pure-Rust **`64 × 64` (4,096-cell) BGRA pixel-buffer** renderer with crisp **4-frame animations** across all 15 poses (laptop glow/cursor, pulsing mic LED + soundwaves, popcorn hop, crackling lightning bolt, blinking red low-battery bar, glasses glint sweep, rising `zZ`, water bubbles, fish treat, and celebration stars).
- **`Pixel`** — high-res `64 × 64` pixel-art sprites with 3/4 side views and per-pose CSS animations.
- **`Chibi`** — cute sticker sprites (including `drink` and `watch`).

On **macOS & Windows**, Bagira also lives in his own **independent floating overlay window**:
- **Modes:** **`Events`** (pops out only for reminders/alerts), **`Always`** (stays on screen), or **`Off`**.
- **Draggable & persistent:** drag him anywhere on screen (or inside the popover); his position is saved automatically.
- **Fullscreen auto-hide:** disappears automatically during fullscreen videos and apps, then returns when you exit fullscreen.
- **Configurable message duration:** `1–15s` slider in **Settings** (default `4s`).
- **Event-driven reactions:**
  - Active app detection (coding apps → laptop, Teams/Zoom/Slack → headset, Chrome/Edge/Safari → popcorn)
  - Typing in any **k.day** input → `watch` pose with `!` indicator & bounce
  - Power events (plugged in, battery full, unplugged, power saving `≤ 20%`)
  - Wellness reminders (hydration & 20-20-20 eye care)
  - Task check-off (treats & `snack`), all-done (`celebrate`), morning digest, evening sweep, timed reminders, and AI usage thresholds (`50% / 90% / 100%`)
  - Click **Settings → Preview all 15 Bagira poses** to test any pose live.

## Features

- **Menu bar / tray popover** — anchors cleanly beneath (or above) your tray icon and closes on blur or `Esc`.
- **Live progress ring icon** — fills up as you check off today's tasks (skips redundant redraws).
- **Live AI Usage strip** *(desktop)* — compact, main-screen hairline bars showing **only** currently running AI tools with real session limits (`5h` / `7d` `% left` and reset time): **Antigravity** (`agy usage --json`), **Claude Code**, **Codex** (with offline session-log fallback), **Gemini CLI**, and **Z.ai GLM**. Tokens stay strictly in memory/config and are never exposed to the UI.
- **Future-day planning** — schedule tasks on any date; they appear automatically when the day arrives.
- **Natural-language quick add** — type `"gym fri 7pm"`, `"call mom tomorrow"`, `"stretch daily"`, or `"read book someday"`.
- **Carry-forward ritual** — unfinished past tasks appear in a gentle **Sweep** card with **Today · Tomorrow · Drop** actions, age badges (`↪ 2d`), and a friendly nudge after 3 carries.
- **Daily emoji stickers** — stick one tiny emoji on any day square like a paper wall calendar.
- **Someday drawer** — keep undated ideas handy and drag them onto any date when ready.
- **Notifications & wellness** *(desktop)* — native morning digest, evening sweep nudge, timed task reminders, hydration reminders, and 20-20-20 eye breaks.
- **Built-in auto updater** — checks GitHub Releases automatically (or manually from **Settings → Updates**) and opens the matching `.dmg`, `.exe`/`.msi`, `.AppImage`/`.deb`, or `.apk` download.
- **Themes** — 6 built-in themes (*Midnight Ink*, *Warm Paper*, *Matcha*, *Terminal*, *Sunset*, *Pixel Pop*), auto light/dark mode, and drop-in community `.json` themes.
- **Local-first & lightweight** — everything lives in one readable `tasks.json` file with atomic debounced writes, an in-memory Rust state cache (no 30s disk polling), paused animations when hidden, and stripped LTO release builds.
- **Backup** — export or import your entire `tasks.json` from **Settings**.
- **Android companion** — standalone full-screen mobile planner with calendar, tasks, stickers, themes, JSON backup, update checks, and in-app Bagira *(no tray, global hotkey, floating overlay, active-app/AI strip, or background scheduler on Android)*.

## Run Locally

### 1. Browser preview (fastest way to try the UI)
```bash
npm install
npm run dev
```
Runs at `http://localhost:1420` with a `localStorage` fallback so anyone can preview **k.day** in a browser without Rust.

### 2. Full desktop menu bar / tray app (Tauri v2)
Prerequisites: Node.js 18+ and Rust (`rustup`). On Windows, also install MSVC C++ Build Tools and WebView2 Runtime (built into Windows 11).

```bash
npm install
npm run tauri dev
```

Build an installer for your OS:
```bash
npm run tauri build
```

### 3. Tests & checks
```bash
npm test
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
```

## Custom Themes

Drop any `.json` theme file (see [`themes/lavender-mist.json`](themes/lavender-mist.json)) into your **k.day** themes folder (**Settings → Themes folder**) and restart **k.day**. Pull requests with new themes are super welcome! See [CONTRIBUTING.md](CONTRIBUTING.md).

## Keyboard Shortcuts

- `Cmd/Ctrl + Shift + T` — toggle **k.day** and focus quick-add
- `Esc` — close modal / exit settings / hide popover
- Double-click any task — edit title inline
