# Task-02 — Stopwatch Web Application

A stopwatch built with plain **HTML, CSS and JavaScript** — start, pause, reset and lap
tracking, with no frameworks, no build step and no external requests.

## Files

| File | Purpose |
|------|---------|
| `index.html` | Page structure — dial, controls, lap table, stats |
| `style.css`  | Design tokens, dial/ring styling, dark & light themes, responsive layout |
| `script.js`  | Timing engine, start/pause/reset, lap recording, stats, persistence |

## How to run

Open `index.html` in a browser. Or serve it locally:

```bash
python -m http.server 5500
```

Then visit `http://localhost:5500`.

## How the task requirements are met

**HTML structures the elements** — a dial (SVG ring + time readout), three controls, and a
lap table with `<thead>`/`<tbody>`, all in semantic sections.

**CSS styles the application** — everything is driven by custom properties in `:root`, so the
whole page re-themes from one block. The dial ring, button states and lap highlighting are
pure CSS; JavaScript only toggles classes.

**Start, pause and reset** — one primary button switches between *Start → Pause → Resume*
depending on state, and `Reset` clears the time and the laps.

**Lap times are tracked and displayed** — each lap records the split (time since the previous
lap) and the total elapsed time. The table lists laps newest-first with the delta against the
previous lap, and tags the fastest and slowest splits.

**Accurate measurement** — the timer never counts interval ticks, which drift. It stores the
timestamp of the current run plus the milliseconds banked by previous runs, and derives the
elapsed time from `performance.now()` on every animation frame:

```js
function elapsed() {
  return running ? banked + (performance.now() - startedAt) : banked;
}
```

Even if the browser throttles frames (background tab, heavy page), the next frame shows the
correct time rather than an accumulated error.

## Features

- **Centisecond display** — `MM:SS.cc`, rolling over to `HH:MM:SS.cc` past an hour.
- **Progress ring** — sweeps once per minute and changes colour with state
  (cyan = ready, green = running, amber = paused).
- **Lap statistics** — fastest, slowest and average split, updated on every lap.
- **Keyboard shortcuts** — <kbd>Space</kbd> start/pause, <kbd>L</kbd> lap, <kbd>R</kbd> reset.
  Space is skipped while a button has focus, since the button already activates on Space —
  otherwise a click on *Start* followed by Space would toggle twice.
- **Copy laps** — copies the lap table as tab-separated text, ready to paste into a
  spreadsheet. Falls back to `execCommand` when the page is opened directly from disk.
- **Live tab title** — the running time shows in the browser tab.
- **Dark / light theme** — follows the system preference on first load and remembers the
  choice afterwards.
- **Survives a refresh** — state is saved to `localStorage`; a stopwatch left running keeps
  counting across a reload, and the laps come back with it.

## Accessibility

- `role="timer"` on the readout and a polite `aria-live` region announcing start, pause,
  reset and each lap — so the state is not conveyed by colour alone.
- `aria-keyshortcuts` on the controls, and `aria-label` that changes with the button state.
- Visible `:focus-visible` outlines, a `sr-only` table caption, and a
  `prefers-reduced-motion` block that disables animation for users who ask for it.

## Responsive layout

| Width | Layout |
|-------|--------|
| ≥ 601px | Dial at 320px, three controls in a row, three stat tiles side by side |
| ≤ 600px | Full-width stacked buttons, single-column stats, the `+/−` column is hidden |

The dial itself is sized with `min(320px, 78vw)`, so it scales with the viewport rather than
snapping at a breakpoint.
