/* =========================================================
   Chronos — Stopwatch Web Application
   Task-02: start / pause / reset + lap tracking
   ========================================================= */

document.addEventListener('DOMContentLoaded', function () {

  /* ---------- Elements ---------- */
  const stopwatch  = document.querySelector('.stopwatch');
  const timeMain   = document.getElementById('timeMain');
  const timeMs     = document.getElementById('timeMs');
  const statusText = document.getElementById('status');
  const ring       = document.getElementById('ringProgress');

  const startPauseBtn   = document.getElementById('startPauseBtn');
  const startPauseLabel = document.getElementById('startPauseLabel');
  const startPauseIcon  = startPauseBtn.querySelector('.btn-icon');
  const lapBtn          = document.getElementById('lapBtn');
  const resetBtn        = document.getElementById('resetBtn');
  const copyBtn         = document.getElementById('copyBtn');

  const lapTable = document.getElementById('lapTable');
  const lapBody  = document.getElementById('lapBody');
  const lapEmpty = document.getElementById('lapEmpty');
  const lapCount = document.getElementById('lapCount');

  const stats     = document.getElementById('stats');
  const statBest  = document.getElementById('statBest');
  const statWorst = document.getElementById('statWorst');
  const statAvg   = document.getElementById('statAvg');

  const announcer   = document.getElementById('announcer');
  const themeToggle = document.getElementById('themeToggle');
  const themeIcon   = themeToggle.querySelector('.theme-icon');

  const RING_LENGTH = 2 * Math.PI * 110;   // circumference of the progress ring

  /* -------------------------------------------------------
     1. STATE

     The stopwatch never counts frames or interval ticks —
     those drift. It stores the timestamp of the last start
     and the milliseconds banked by previous runs, then
     derives the elapsed time from the clock on every frame.
     ------------------------------------------------------- */
  let running   = false;   // is the timer currently counting?
  let startedAt = 0;       // performance.now() of the current run
  let banked    = 0;       // ms accumulated before the current run
  let lastLapAt = 0;       // elapsed time when the previous lap was taken
  let laps      = [];      // { no, lap, total }
  let frameId   = null;

  function elapsed() {
    return running ? banked + (performance.now() - startedAt) : banked;
  }

  /* -------------------------------------------------------
     2. TIME FORMATTING
        < 1 hour  ->  MM:SS.cc
        >= 1 hour ->  HH:MM:SS.cc
     ------------------------------------------------------- */
  function pad(value, size) {
    return String(value).padStart(size || 2, '0');
  }

  function splitTime(ms) {
    const total   = Math.max(0, Math.floor(ms));
    const centis  = Math.floor((total % 1000) / 10);
    const seconds = Math.floor(total / 1000) % 60;
    const minutes = Math.floor(total / 60000) % 60;
    const hours   = Math.floor(total / 3600000);

    const main = hours > 0
      ? pad(hours) + ':' + pad(minutes) + ':' + pad(seconds)
      : pad(minutes) + ':' + pad(seconds);

    return { main: main, ms: '.' + pad(centis) };
  }

  function formatTime(ms) {
    const parts = splitTime(ms);
    return parts.main + parts.ms;
  }

  /* -------------------------------------------------------
     3. RENDER
        Called from requestAnimationFrame while running, and
        once after every state change while paused.
     ------------------------------------------------------- */
  function render() {
    const ms    = elapsed();
    const parts = splitTime(ms);

    timeMain.textContent = parts.main;
    timeMs.textContent   = parts.ms;

    // the ring sweeps once per minute
    const progress = (ms % 60000) / 60000;
    ring.style.strokeDasharray  = RING_LENGTH;
    ring.style.strokeDashoffset = RING_LENGTH * (1 - progress);

    document.title = ms > 0
      ? formatTime(ms) + ' — Chronos'
      : 'Chronos — Stopwatch Web Application';
  }

  function tick() {
    render();
    frameId = requestAnimationFrame(tick);
  }

  /* -------------------------------------------------------
     4. BUTTON / STATUS STATE
     ------------------------------------------------------- */
  function syncControls() {
    const ms      = elapsed();
    const started = running || ms > 0;

    stopwatch.classList.toggle('is-running', running);
    stopwatch.classList.toggle('is-paused', !running && ms > 0);

    startPauseLabel.textContent = running ? 'Pause' : (ms > 0 ? 'Resume' : 'Start');
    startPauseIcon.textContent  = running ? '❚❚' : '▶';
    startPauseBtn.setAttribute('aria-label', running ? 'Pause stopwatch' : 'Start stopwatch');

    statusText.textContent = running ? 'Running' : (ms > 0 ? 'Paused' : 'Ready');

    lapBtn.disabled   = !running;
    resetBtn.disabled = !started;
    copyBtn.disabled  = laps.length === 0;
  }

  function announce(message) {
    announcer.textContent = message;
  }

  /* -------------------------------------------------------
     5. CORE ACTIONS — start, pause, reset, lap
     ------------------------------------------------------- */
  function start() {
    if (running) return;
    running   = true;
    startedAt = performance.now();
    syncControls();
    render();
    frameId = requestAnimationFrame(tick);
    announce('Stopwatch started');
    save();
  }

  function pause() {
    if (!running) return;
    banked  = elapsed();
    running = false;
    cancelAnimationFrame(frameId);
    frameId = null;
    syncControls();
    render();
    announce('Stopwatch paused at ' + formatTime(banked));
    save();
  }

  function toggle() {
    running ? pause() : start();
  }

  function reset() {
    if (running) {
      cancelAnimationFrame(frameId);
      frameId = null;
    }
    running   = false;
    banked    = 0;
    startedAt = 0;
    lastLapAt = 0;
    laps      = [];

    renderLaps();
    syncControls();
    render();
    announce('Stopwatch reset');
    save();
  }

  function addLap() {
    if (!running) return;

    const total   = elapsed();
    const lapTime = total - lastLapAt;
    lastLapAt     = total;

    laps.push({ no: laps.length + 1, lap: lapTime, total: total });

    renderLaps();
    syncControls();
    announce('Lap ' + laps.length + ' recorded at ' + formatTime(lapTime));
    save();
  }

  /* -------------------------------------------------------
     6. LAP LIST
        Newest lap first, with the fastest and slowest split
        highlighted and the delta against the previous lap.
     ------------------------------------------------------- */
  function renderLaps() {
    lapCount.textContent = laps.length;

    if (laps.length === 0) {
      lapBody.innerHTML = '';
      lapTable.hidden   = true;
      lapEmpty.hidden   = false;
      stats.hidden      = true;
      return;
    }

    lapTable.hidden = false;
    lapEmpty.hidden = true;

    const times = laps.map(function (l) { return l.lap; });
    const best  = Math.min.apply(null, times);
    const worst = Math.max.apply(null, times);
    const sum   = times.reduce(function (a, b) { return a + b; }, 0);

    stats.hidden          = false;
    statBest.textContent  = formatTime(best);
    statWorst.textContent = laps.length > 1 ? formatTime(worst) : '—';
    statAvg.textContent   = formatTime(sum / laps.length);

    const rows = laps.map(function (lap, index) {
      const previous = index > 0 ? laps[index - 1].lap : null;
      const diff     = previous === null ? null : lap.lap - previous;

      let diffClass = 'diff-none';
      let diffText  = '—';
      if (diff !== null) {
        diffClass = diff > 0 ? 'diff-up' : (diff < 0 ? 'diff-down' : 'diff-none');
        diffText  = (diff > 0 ? '+' : diff < 0 ? '−' : '') + formatTime(Math.abs(diff));
      }

      // only mark best/worst once there is something to compare
      let rowClass = '';
      let tag      = '';
      if (laps.length > 1) {
        if (lap.lap === best)  { rowClass = 'is-best';  tag = '<span class="tag">Fastest</span>'; }
        if (lap.lap === worst) { rowClass = 'is-worst'; tag = '<span class="tag">Slowest</span>'; }
      }

      return '<tr class="' + rowClass + '">' +
               '<td class="lap-no">' + pad(lap.no) + '</td>' +
               '<td class="lap-time">' + formatTime(lap.lap) + tag + '</td>' +
               '<td>' + formatTime(lap.total) + '</td>' +
               '<td class="' + diffClass + '">' + diffText + '</td>' +
             '</tr>';
    });

    lapBody.innerHTML = rows.reverse().join('');       // newest first

    const newest = lapBody.firstElementChild;
    if (newest) newest.classList.add('new');
  }

  /* -------------------------------------------------------
     7. COPY LAPS TO THE CLIPBOARD
     ------------------------------------------------------- */
  function lapsAsText() {
    const header = 'Lap\tLap time\tTotal';
    const body   = laps.map(function (lap) {
      return lap.no + '\t' + formatTime(lap.lap) + '\t' + formatTime(lap.total);
    });
    return [header].concat(body).join('\n');
  }

  // fallback for pages opened straight from the file system, and for the
  // cases the async API refuses (no permission, document not focused)
  function legacyCopy(text) {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity  = '0';
    document.body.appendChild(area);
    area.select();

    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch (err) {
      copied = false;
    }
    document.body.removeChild(area);
    return copied;
  }

  function copyLaps() {
    if (laps.length === 0) return;

    const text     = lapsAsText();
    const original = copyBtn.textContent;

    function done(success) {
      copyBtn.textContent = success ? 'Copied ✓' : 'Copy failed';
      setTimeout(function () { copyBtn.textContent = original; }, 1600);
    }

    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text)
        .then(function () { done(true); })
        .catch(function () { done(legacyCopy(text)); });
      return;
    }

    done(legacyCopy(text));
  }

  /* -------------------------------------------------------
     8. PERSISTENCE
        Survives a refresh: a running stopwatch keeps counting
        from the wall clock, a paused one restores its time.
     ------------------------------------------------------- */
  const STORE_KEY = 'chronos.state';

  function save() {
    try {
      // `banked` is the elapsed time at the moment of saving, and `wallStart`
      // the wall clock it was taken at — restore adds the gap between them.
      localStorage.setItem(STORE_KEY, JSON.stringify({
        running:   running,
        banked:    elapsed(),
        wallStart: running ? Date.now() : 0,
        lastLapAt: lastLapAt,
        laps:      laps
      }));
    } catch (err) { /* storage unavailable — run without it */ }
  }

  function restore() {
    let state = null;
    try {
      state = JSON.parse(localStorage.getItem(STORE_KEY));
    } catch (err) {
      state = null;
    }
    if (!state) return;

    laps      = Array.isArray(state.laps) ? state.laps : [];
    lastLapAt = Number(state.lastLapAt) || 0;
    banked    = Number(state.banked) || 0;

    if (state.running && state.wallStart) {
      banked   += Math.max(0, Date.now() - state.wallStart);
      running   = true;
      startedAt = performance.now();
      frameId   = requestAnimationFrame(tick);
    }

    renderLaps();
  }

  /* -------------------------------------------------------
     9. THEME
     ------------------------------------------------------- */
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    themeIcon.textContent = theme === 'light' ? '☀' : '☾';
    themeToggle.setAttribute(
      'aria-label',
      theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'
    );
    try { localStorage.setItem('chronos.theme', theme); } catch (err) { /* ignore */ }
  }

  function initTheme() {
    let saved = null;
    try { saved = localStorage.getItem('chronos.theme'); } catch (err) { /* ignore */ }

    if (!saved) {
      saved = window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    }
    applyTheme(saved);
  }

  /* -------------------------------------------------------
     10. EVENTS
     ------------------------------------------------------- */
  startPauseBtn.addEventListener('click', toggle);
  lapBtn.addEventListener('click', addLap);
  resetBtn.addEventListener('click', reset);
  copyBtn.addEventListener('click', copyLaps);

  themeToggle.addEventListener('click', function () {
    const current = document.documentElement.getAttribute('data-theme');
    applyTheme(current === 'light' ? 'dark' : 'light');
  });

  // keyboard shortcuts
  document.addEventListener('keydown', function (event) {
    const target = event.target;
    if (target && target.closest && target.closest('input, textarea, select')) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const key      = event.key.toLowerCase();
    const onButton = target && target.closest && target.closest('button');

    if (event.code === 'Space' || key === ' ') {
      // a focused button already activates on Space — don't fire twice
      if (onButton) return;
      event.preventDefault();
      toggle();
    } else if (key === 'l') {
      event.preventDefault();
      addLap();
    } else if (key === 'r') {
      event.preventDefault();
      reset();
    }
  });

  // keep the display honest when the tab is hidden (rAF is throttled there)
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) render();
  });

  window.addEventListener('beforeunload', save);

  /* -------------------------------------------------------
     11. BOOT
     ------------------------------------------------------- */
  initTheme();
  restore();
  syncControls();
  render();
});
