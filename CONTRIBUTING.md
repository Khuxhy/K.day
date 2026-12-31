# Contributing to k.day

## Submitting a Theme

1. Copy [`themes/lavender-mist.json`](themes/lavender-mist.json) to `themes/<your-theme-id>.json`.
2. Customize the `id`, `name`, `mode` (`"dark"` or `"light"`), `author`, and `colors` palette.
3. Optional: set `font` or `radius` (e.g., `"8px"` or `"16px"`).
4. Test locally by dropping the file into **Settings → Themes folder**, then open a PR!

## Running Checks

```bash
npm test
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
```

## Bagira Sprites & Renderer

- Pixel and chibi sprite frames live under `public/bagira/pixel/` and `public/bagira/chibi/`.
- The pure-Rust `64 × 64` (4,096-cell) `BgraBuffer` 4-frame animator lives in `src-tauri/src/pet_renderer.rs`.
- Desktop-only integrations (active app detection, fullscreen auto-hide, live AI quota reader, wellness scheduler) are gated with `#[cfg(not(mobile))]` so Android builds stay clean.
