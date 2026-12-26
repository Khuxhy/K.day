# Contributing to k.day

## Submitting a Theme

1. Copy [`themes/lavender-mist.json`](themes/lavender-mist.json) to `themes/<your-theme-id>.json`.
2. Customize the `id`, `name`, `mode` (`"dark"` or `"light"`), `author`, and `colors` palette.
3. Optional: set `font` or `radius` (e.g., `"8px"` or `"16px"`).
4. Test locally by dropping the file into **Settings → Themes folder**, then open a PR!

## Running Checks

```bash
npm run build
```
