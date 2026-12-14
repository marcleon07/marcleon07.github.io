// marcleon — Media Player: a Spotify embed with 90s-style controls, an LCD and a fake visualizer.
// The playlist is set by data-spotify on .player in index.html (any open.spotify.com link works).
// Spotify's player only loads the first time the window is opened, so the page stays fast.
(() => {
  'use strict';

  const win = document.getElementById('music');
  const el = win && win.querySelector('.player');
  if (!el) return;

  const api = window.marcleonDesktop || {};
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const marquee = el.querySelector('.player-marquee span');
  const statusEl = el.querySelector('.player-status');
  const timeEl = el.querySelector('.player-time');
  const viz = el.querySelector('.player-viz');
  const playBtn = el.querySelector('.player-play');
  const pauseBtn = el.querySelector('.player-pause');
  const stopBtn = el.querySelector('.player-stop');
  const seek = el.querySelector('.player-seek');
  const seekFill = el.querySelector('.player-seek-fill');
  const messageEl = el.querySelector('.player-message');
  const embed = el.querySelector('.player-embed');
  const trayBtn = document.querySelector('.tray-music');

  const title = el.dataset.title || 'Media Player';

  // ---------- Which music ----------

  function parse(value) {
    const s = String(value || '').trim();
    const m = s.match(/^spotify:(playlist|album|track|artist|episode|show):([A-Za-z0-9]{22})$/)
      || s.match(/^https:\/\/open\.spotify\.com\/(?:intl-[a-z]{2}(?:-[a-z]{2})?\/)?(?:embed\/)?(playlist|album|track|artist|episode|show)\/([A-Za-z0-9]{22})(?:[/?#]|$)/);
    return m ? { type: m[1], id: m[2] } : null;
  }

  const media = parse(el.dataset.spotify);
  const embedHeight = media && (media.type === 'track' || media.type === 'episode') ? 152 : 352;

  // ---------- Display ----------

  // stopped: the Stop button was pressed (shown as STOP 00:00 until Play), started: played at least once.
  const state = { paused: true, position: 0, duration: 0, controller: null, fallback: false, stopped: true, started: false };

  const mmss = (ms) => {
    const s = Math.max(0, Math.floor((ms || 0) / 1000));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  };

  function setMarquee(text) {
    marquee.textContent = text;
  }

  function message(text, href, linkText) {
    messageEl.replaceChildren(text);
    if (href) {
      const a = document.createElement('a');
      a.href = href;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = linkText;
      messageEl.append(' ', a);
    }
    messageEl.hidden = !text && !href;
  }

  function render() {
    const playing = !state.paused;
    const stopped = state.paused && (state.stopped || state.position === 0);
    const pos = stopped ? 0 : state.position;
    statusEl.textContent = playing ? '▶ PLAY' : stopped ? '■ STOP' : '❚❚ PAUSE';
    timeEl.textContent = state.duration ? `${mmss(pos)} / ${mmss(state.duration)}` : mmss(pos);
    seekFill.style.width = state.duration ? `${Math.min(100, (pos / state.duration) * 100)}%` : '0';
    el.classList.toggle('is-playing', playing);
    if (trayBtn) trayBtn.hidden = !playing;
    if (playing) startViz();
  }

  // ---------- Visualizer: LED bars that bounce while music plays ----------

  const ctx = viz.getContext('2d');
  const BARS = 16;
  const levels = new Array(BARS).fill(0);
  const peaks = new Array(BARS).fill(0);
  let vizRaf = 0;

  function drawViz() {
    const w = viz.width;
    const h = viz.height;
    const barW = Math.floor(w / BARS) - 2;
    const seg = 3;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < BARS; i++) {
      const x = i * (barW + 2) + 1;
      const lit = Math.round(levels[i] * (h / seg));
      for (let s = 0; s < lit; s++) {
        const y = h - (s + 1) * seg;
        const frac = s / (h / seg);
        ctx.fillStyle = frac > 0.8 ? '#ff3030' : frac > 0.55 ? '#ffd800' : '#00e000';
        ctx.fillRect(x, y + 1, barW, seg - 1);
      }
      // Falling peak dot
      const py = h - Math.round(peaks[i] * (h / seg)) * seg;
      if (peaks[i] > 0.04) {
        ctx.fillStyle = '#c0ffc0';
        ctx.fillRect(x, Math.max(0, py), barW, 1);
      }
    }
  }

  function vizFrame() {
    vizRaf = 0;
    const playing = !state.paused;
    for (let i = 0; i < BARS; i++) {
      if (playing) {
        // Lower bars (bass) bounce higher; a random walk keeps it lively.
        const ceiling = 1 - i / (BARS * 1.6);
        const target = Math.random() * ceiling;
        levels[i] += (target - levels[i]) * 0.45;
      } else {
        levels[i] *= 0.85;
      }
      peaks[i] = levels[i] > peaks[i] ? levels[i] : Math.max(0, peaks[i] - 0.02);
    }
    drawViz();
    const stillMoving = playing || levels.some((l) => l > 0.01) || peaks.some((p) => p > 0.01);
    if (stillMoving && !win.hidden && !document.hidden) vizRaf = requestAnimationFrame(vizFrame);
  }

  function startViz() {
    if (reducedMotion.matches) {
      // Still picture instead of animation.
      for (let i = 0; i < BARS; i++) levels[i] = state.paused ? 0 : 0.6 - i * 0.025;
      peaks.fill(0);
      drawViz();
      return;
    }
    if (!vizRaf && !win.hidden && !document.hidden) vizRaf = requestAnimationFrame(vizFrame);
  }

  drawViz();
  document.addEventListener('visibilitychange', startViz);

  // ---------- Spotify ----------

  function enableControls(on) {
    [playBtn, pauseBtn, stopBtn].forEach((b) => { b.disabled = !on; });
    seek.classList.toggle('enabled', on);
  }

  function plainIframe() {
    // No remote control: just Spotify's own player. Our buttons stay disabled.
    if (state.controller || state.fallback) return;
    state.fallback = true;
    embed.replaceChildren();
    const f = document.createElement('iframe');
    f.src = `https://open.spotify.com/embed/${media.type}/${media.id}`;
    f.title = 'Spotify player';
    f.height = String(embedHeight);
    f.loading = 'lazy';
    f.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
    embed.append(f);
    message('Use the Spotify controls below.');
  }

  let loaded = false;

  function load() {
    if (loaded) return;
    loaded = true;

    if (!media) {
      setMarquee('NO DISC  •  NO DISC  •  ');
      message('No playlist picked yet.', el.dataset.profile, 'My Spotify');
      render();
      return;
    }

    setMarquee(`${title}  •  ${title}  •  `);
    message('Loading Spotify...');

    const target = document.createElement('div');
    embed.append(target);

    window.onSpotifyIframeApiReady = (IFrameAPI) => {
      if (state.fallback) return;
      IFrameAPI.createController(
        target,
        { uri: `spotify:${media.type}:${media.id}`, width: '100%', height: embedHeight },
        (controller) => {
          if (state.fallback) return;
          state.controller = controller;
          controller.addListener('ready', () => {
            message('');
            enableControls(true);
          });
          controller.addListener('playback_update', (e) => {
            const d = (e && e.data) || {};
            state.paused = !!d.isPaused;
            state.position = Number(d.position) || 0;
            state.duration = Number(d.duration) || 0;
            if (!state.paused) {
              state.stopped = false;
              state.started = true;
            }
            render();
          });
        },
      );
    };

    const s = document.createElement('script');
    s.src = 'https://open.spotify.com/embed/iframe-api/v1';
    s.async = true;
    s.addEventListener('error', plainIframe);
    document.head.append(s);
    // If Spotify's remote-control script is blocked or slow, fall back to the plain player.
    setTimeout(() => { if (!state.controller) plainIframe(); }, 10000);
    render();
  }

  playBtn.addEventListener('click', () => {
    const c = state.controller;
    if (!c) return;
    if (!state.started) {
      c.play();
    } else if (state.stopped) {
      // After Stop: back to the start of the song.
      c.seek(0);
      c.resume();
    } else {
      c.resume();
    }
  });
  pauseBtn.addEventListener('click', () => { if (state.controller) state.controller.pause(); });
  stopBtn.addEventListener('click', () => {
    const c = state.controller;
    if (!c) return;
    c.pause();
    state.stopped = true;
    render();
  });
  seek.addEventListener('pointerdown', (e) => {
    if (!state.controller || !state.duration) return;
    const r = seek.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    state.stopped = false;
    state.controller.seek(Math.floor((frac * state.duration) / 1000));
  });

  if (trayBtn) trayBtn.addEventListener('click', () => { if (api.open) api.open('music'); });

  win.addEventListener('win:open', () => {
    load();
    startViz();
  });
  // Closing the player stops the music (minimizing keeps it playing).
  win.addEventListener('win:close', () => {
    if (state.controller && !state.paused) state.controller.pause();
  });

  render();
  // Already open (for example via a #music link)?
  if (!win.hidden) load();
})();
