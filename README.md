<div align="center">

# k.day

**The tiny, local-first menu bar & system tray calendar + daily to-do app.**<br>
Built-in **live AI session quota limits** and **Bagira**, a floating **`BGRA 4K` animated cat companion**.

No Dock icon. No accounts. No cloud. Just your day tucked quietly at the top (macOS) or bottom-right (Windows & Linux) of your screen — plus a standalone Android app.

<p>
  <a href="https://github.com/Khuxhy/K.day/releases/latest"><img src="https://img.shields.io/github/v/release/Khuxhy/K.day?style=flat-square&label=release&color=111827" alt="Latest release" /></a>
  <a href="https://github.com/Khuxhy/K.day/releases"><img src="https://img.shields.io/github/downloads/Khuxhy/K.day/total?style=flat-square&color=10b981" alt="Total downloads" /></a>
  <img src="https://img.shields.io/badge/platforms-macOS%20%7C%20Windows%20%7C%20Linux%20%7C%20Android-2563eb?style=flat-square" alt="Platforms" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-6366f1?style=flat-square" alt="MIT License" /></a>
  <a href="https://github.com/Khuxhy/K.day/stargazers"><img src="https://img.shields.io/github/stars/Khuxhy/K.day?style=flat-square&color=f59e0b" alt="GitHub stars" /></a>
</p>

<p>
  <a href="#download">Download</a> ·
  <a href="#why-kday">Why k.day?</a> ·
  <a href="#live-ai-session-quota-strip">AI Quota</a> ·
  <a href="#meet-bagira-">Bagira</a> ·
  <a href="#features">Features</a> ·
  <a href="#run-locally">Run Locally</a> ·
  <a href="https://github.com/Khuxhy/K.day/issues">Report Bug</a>
</p>

<br>

<img src="docs/preview.png" alt="k.day preview with Bagira in loaf mode" width="760" />

</div>

---

## Download

Grab the latest **k.day** release for your platform:

<div align="center">
  <a href="https://github.com/Khuxhy/K.day/releases/latest/download/k.day_0.2.0_universal.dmg">
    <img src="https://img.shields.io/badge/macOS-Universal_.dmg-111111?style=for-the-badge&logo=apple&logoColor=white" alt="Download for macOS" />
  </a>
  <a href="https://github.com/Khuxhy/K.day/releases/latest/download/k.day_0.2.0_x64-setup.exe">
    <img src="https://img.shields.io/badge/Windows-x64_.exe-0078D6?style=for-the-badge&logo=windows&logoColor=white" alt="Download for Windows" />
  </a>
  <a href="https://github.com/Khuxhy/K.day/releases/latest/download/k.day_0.2.0_amd64.deb">
    <img src="https://img.shields.io/badge/Linux-.deb-FCC624?style=for-the-badge&logo=linux&logoColor=black" alt="Download for Linux (.deb)" />
  </a>
  <a href="https://github.com/Khuxhy/K.day/releases/latest/download/k.day_0.2.0_amd64.AppImage">
    <img src="https://img.shields.io/badge/Linux-.AppImage-4B5563?style=for-the-badge&logo=linux&logoColor=white" alt="Download for Linux (.AppImage)" />
  </a>
  <a href="https://github.com/Khuxhy/K.day/releases/latest/download/k.day_android_arm64.apk">
    <img src="https://img.shields.io/badge/Android-.apk-3DDC84?style=for-the-badge&logo=android&logoColor=white" alt="Download for Android (.apk)" />
  </a>
</div>

<p align="center">
  Other packages:
  <a href="https://github.com/Khuxhy/K.day/releases/latest/download/k.day_0.2.0_x64_en-US.msi">Windows <code>.msi</code></a> ·
  <a href="https://github.com/Khuxhy/K.day/releases/latest/download/k.day-0.2.0-1.x86_64.rpm">Linux <code>.rpm</code></a> ·
  <a href="https://github.com/Khuxhy/K.day/releases/latest">All builds &amp; checksums</a>
</p>

<details>
<summary><b>First-launch notes (unsigned builds)</b></summary>

- **macOS:** Drag **k.day** to Applications. If Gatekeeper warns about an unidentified developer, right-click **k.day** → **Open** (or run `xattr -cr /Applications/k.day.app`).
- **Windows:** If SmartScreen prompts, click **More info → Run anyway**.
- **Linux:** Use `.deb`, `.AppImage`, or `.rpm`.
- **Android:** Tap the ARM64 `.apk` on your phone and allow *Install unknown apps* if prompted.

</details>

---

## Why k.day?

Most menu bar planners are either macOS-only, paid/subscription, or cloud-locked. **k.day** puts a tiny calendar, daily to-do ritual, AI session-limit strip, and animated desktop pet inside one fast, local-first Tauri v2 app.

| Feature | **k.day** | Typical macOS Menu Bar Apps | Cloud To-Do Apps |
| :--- | :---: | :---: | :---: |
| **Cross-platform** | macOS, Windows, Linux, Android | macOS only | Varies |
| **Local-first (single `tasks.json`)** | Yes — zero accounts | Sometimes | No |
| **Live AI session quota strip** | Yes (`5h` / `7d` limits) | No | No |
| **Floating animated cat companion** | Yes (Bagira, `BGRA 4K`) | No | No |
| **Built-in wellness reminders** | Hydration & 20-20-20 eye care | No | Rarely |
| **Price & License** | Free & MIT Open Source | Usually paid | Freemium |

---

## Live AI Session Quota Strip

*(Desktop only)* — Keep an eye on your coding-agent session limits right on the main screen, with **zero clutter**: **k.day** only shows AI tools that are **currently running**.

| Tool | What's Shown | Data Source |
| :--- | :--- | :--- |
| **Antigravity** | Live quota `% left` & reset timer | Local `agy usage --json` |
| **Claude Code** | `5h` & `7d` session limits | Read-only local credentials → API |
| **Codex** | Session limits + offline fallback | API + `~/.codex/sessions/**/*.jsonl` |
| **Gemini CLI** | Session quota window | Local CLI config → API |
| **Z.ai GLM** | Usage quota window | Local config → API |

- **Threshold alerts** at **`50%`**, **`90%`**, and **`100%`** trigger Bagira notifications (persisted so alerts don't repeat on restart).
- **Private by design:** Auth tokens stay strictly inside local memory/`curl --config -` stdin and are never exposed to the frontend UI.

---

## Meet Bagira 🐈‍⬛

**Bagira** is my beloved babycat — hope he keeps you company and cheers you up just like he cheers me up.

He's an optional black Persian cat with amber eyes and **15 event-driven poses** (no random switching!). Pick his rendering style anytime in **Settings**:

| Style | How It Renders |
| :--- | :--- |
| **`BGRA 4K`** | Pure-Rust **`64 × 64` (4,096-cell) BGRA pixel-buffer** engine with crisp **4-frame animations** across all 15 poses (laptop glow, pulsing mic LED + soundwaves, crackling lightning bolt, blinking low-battery bar, glasses glint, rising `zZ`, water bubbles, fish treat, and celebration stars). |
| **`Pixel`** | High-res `64 × 64` pixel-art sprites with 3/4 side views and per-pose CSS animations. |
| **`Chibi`** | Cute sticker sprites (including `drink` and `watch`). |

On **macOS & Windows**, Bagira also lives in his own **independent floating overlay window** — draggable with saved position, configurable modes (**`Events`** / **`Always`** / **`Off`**), configurable message duration (**`1–15s`**, default `4s`), and **automatic fullscreen hide** during videos and apps.

| Trigger | Bagira's Reaction |
| :--- | :--- |
| Coding apps (VS Code, Antigravity, Cursor, Codex, Claude, etc.) | `coding` — laptop pose |
| Meetings (Teams, Zoom, Slack) | `meeting` — headset pose |
| Browsers (Chrome, Edge, Safari) | `entertainment` — popcorn pose |
| Typing in any **k.day** input | `watch` — `!` indicator + bounce |
| Power plugged in / full / unplugged / `≤ 20%` | `charge` / `lowbat` |
| Hydration & 20-20-20 eye-care reminders | `drink` / `glasses` |
| Checking off tasks / finishing all tasks | `snack` / `celebrate` |

> Tip: Click **Settings → Preview all 15 Bagira poses** to test every animation live.

---

## Features

**Daily Planning & Calendar**
- **Menu bar / tray popover** — anchors cleanly beneath (macOS) or above (Windows/Linux) your tray icon and closes on blur or `Esc`.
- **Live progress ring tray icon** — fills up as you check off today's tasks (skips redundant redraws).
- **Natural-language quick add** — type `"gym fri 7pm"`, `"call mom tomorrow"`, `"stretch daily"`, or `"read book someday"`.
- **Future-day planning** — schedule tasks on any date; they appear automatically when the day arrives.
- **Carry-forward ritual** — unfinished past tasks appear in a gentle **Sweep** card with **Today · Tomorrow · Drop**, age badges (`↪ 2d`), and a nudge after 3 carries.
- **Daily emoji stickers** — pin one emoji onto any day square like a paper wall calendar.
- **Someday drawer** — park undated ideas and drag them onto any date when ready.

**Notifications, Updates & Customization**
- **Desktop scheduler** — native morning digest, evening sweep nudge, timed reminders, hydration reminders, and 20-20-20 eye breaks.
- **Built-in auto updater** — checks GitHub Releases automatically (or manually from **Settings → Updates**) and links directly to your OS installer.
- **Themes** — 6 built-in themes (*Midnight Ink*, *Warm Paper*, *Matcha*, *Terminal*, *Sunset*, *Pixel Pop*), auto light/dark mode, and drop-in community `.json` themes.
- **Local-first & lightweight** — single readable `tasks.json` with atomic debounced writes, an in-memory Rust state cache (no 30s disk polling), paused animations when hidden, and stripped LTO release builds.
- **One-click backup** — export or import your entire `tasks.json` from **Settings**.

**Android Companion**
- Standalone full-screen mobile planner with calendar, tasks, stickers, themes, JSON backup, update checks, and in-app Bagira *(no tray, global hotkey, floating overlay, active-app/AI strip, or background scheduler on Android)*.

---

## Tech Stack

<p>
  <img src="https://img.shields.io/badge/Tauri-v2-24C8D8?style=flat-square&logo=tauri&logoColor=white" alt="Tauri v2" />
  <img src="https://img.shields.io/badge/Rust-CE422B?style=flat-square&logo=rust&logoColor=white" alt="Rust" />
  <img src="https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 18" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-38BDF8?style=flat-square&logo=tailwind-css&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite" />
</p>

---

## Run Locally

### Browser preview (fastest way to try the UI)
```bash
npm install
npm run dev
```
Opens at `http://localhost:1420` with a `localStorage` fallback so you can preview **k.day** without installing Rust.

### Full desktop menu bar / tray app (Tauri v2)
Prerequisites: Node.js 18+ and Rust (`rustup`). On Windows, also install MSVC C++ Build Tools and WebView2 Runtime (built into Windows 11).

```bash
npm install
npm run tauri dev
```

Build an installer for your OS:
```bash
npm run tauri build
```

### Tests & checks
```bash
npm test
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
```

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Cmd/Ctrl + Shift + T` | Toggle **k.day** and focus quick-add |
| `Esc` | Close modal / exit settings / hide popover |
| `Double-click task` | Edit task title inline |

---

## Custom Themes & Contributing

Drop any `.json` theme file (see [`themes/lavender-mist.json`](themes/lavender-mist.json)) into your **k.day** themes folder (**Settings → Themes folder**) and restart **k.day**.

New themes, bug fixes, and feature PRs are super welcome! See [CONTRIBUTING.md](CONTRIBUTING.md) to get started.

---

## Star History

If **k.day** (or Bagira) made your desktop a little nicer, consider giving it a ⭐ — it helps others discover the project!

<div align="center">
  <a href="https://star-history.com/#Khuxhy/K.day&Date">
    <img src="https://api.star-history.com/svg?repos=Khuxhy/K.day&type=Date" alt="Star History Chart" width="600" />
  </a>
</div>

---

## License

Released under the [MIT License](LICENSE) · Copyright (c) 2026 **Khuxhy**.
