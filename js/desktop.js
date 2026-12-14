// marcleon — desktop behaviour: windows, taskbar, start menu, clock.
// The page works without this file; it only adds the "desktop" feel.
(() => {
  'use strict';

  document.documentElement.classList.add('js');

  const desktop = document.getElementById('desktop');
  const tasks = document.querySelector('.tasks');
  const startButton = document.querySelector('.start-button');
  const startMenu = document.getElementById('start-menu');
  const clock = document.querySelector('.clock');
  const shutdownScreen = document.querySelector('.shutdown-screen');
  const wide = window.matchMedia('(min-width: 768px)');
  const coarse = window.matchMedia('(pointer: coarse)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /** id -> { el, btn, state: 'open' | 'minimized' | 'closed', placed } */
  const wins = new Map();
  let active = null;
  let zTop = 10;

  // Where visitors last dragged each window, and how big they made it, kept in this browser only.
  const POS_KEY = 'marcleon:window-positions';
  const MIN_W = 220;
  const MIN_H = 120;
  let savedPos = {};
  try {
    savedPos = JSON.parse(localStorage.getItem(POS_KEY)) || {};
  } catch {
    savedPos = {};
  }

  const px = (el, prop) => parseFloat(el.style.getPropertyValue(prop));

  function savePos(w) {
    const x = px(w.el, '--x');
    const y = px(w.el, '--y');
    if (Number.isNaN(x) || Number.isNaN(y)) return;
    const entry = { x: Math.round(x), y: Math.round(y) };
    if (w.width) entry.w = Math.round(w.width);
    if (w.height) entry.h = Math.round(w.height);
    savedPos[w.el.dataset.win] = entry;
    try {
      localStorage.setItem(POS_KEY, JSON.stringify(savedPos));
    } catch {
      /* storage blocked: positions just won't be remembered */
    }
  }

  // Width the window wants: what the visitor resized it to, else its starting width.
  const wantWidth = (w) => w.width || Number(w.el.dataset.w) || 400;

  function applySize(w, dw, dh) {
    const width = Math.max(Math.min(MIN_W, dw - 16), Math.min(wantWidth(w), dw - 16));
    w.el.style.setProperty('--w', width + 'px');
    if (w.height) {
      w.el.style.setProperty('--h', Math.max(MIN_H, Math.min(w.height, dh - 16)) + 'px');
      w.el.classList.add('sized');
    } else {
      w.el.style.removeProperty('--h');
      w.el.classList.remove('sized');
    }
    return width;
  }

  // ---------- Windows ----------

  // The 90s "zoom" effect: an outline that flies between a taskbar button and its window.
  function zoomRect(from, to) {
    if (!wide.matches || reducedMotion.matches || !from || !to || !from.width || !to.width) return;
    if (typeof Element.prototype.animate !== 'function') return;
    const r = document.createElement('div');
    r.className = 'zoom-rect';
    document.body.append(r);
    const frame = (b) => ({ left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px' });
    const anim = r.animate([frame(from), frame(to)], { duration: 180, easing: 'ease-out' });
    anim.onfinish = () => r.remove();
    anim.oncancel = () => r.remove();
  }

  function makeTaskButton(el) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'task-button';
    btn.setAttribute('aria-pressed', 'false');
    const img = document.createElement('img');
    img.src = el.dataset.icon;
    img.alt = '';
    img.width = 16;
    img.height = 16;
    const label = document.createElement('span');
    label.textContent = el.querySelector('.title-bar-text').textContent;
    btn.append(img, label);
    return btn;
  }

  function place(w) {
    if (!wide.matches) return;
    const { el } = w;
    const dw = desktop.clientWidth;
    const dh = desktop.clientHeight;
    const saved = savedPos[el.dataset.win];
    w.width = saved && Number.isFinite(saved.w) ? saved.w : 0;
    w.height = saved && Number.isFinite(saved.h) ? saved.h : 0;
    const width = applySize(w, dw, dh);
    const x0 = saved && Number.isFinite(saved.x) ? saved.x : Number(el.dataset.x) || 110;
    const y0 = saved && Number.isFinite(saved.y) ? saved.y : Number(el.dataset.y) || 16;
    const x = Math.max(8, Math.min(x0, dw - width - 8));
    const y = Math.max(8, Math.min(y0, dh - 120));
    el.style.setProperty('--x', x + 'px');
    el.style.setProperty('--y', y + 'px');
    w.placed = true;
  }

  function focusWin(id) {
    const w = wins.get(id);
    if (!w || w.state !== 'open') return;
    active = id;
    w.el.style.zIndex = ++zTop;
    for (const [otherId, o] of wins) {
      const isActive = otherId === id;
      o.el.querySelector('.title-bar').classList.toggle('inactive', !isActive);
      o.btn.setAttribute('aria-pressed', String(isActive));
    }
  }

  function focusTopmost() {
    let best = null;
    let bestZ = -1;
    for (const [id, w] of wins) {
      const z = Number(w.el.style.zIndex) || 0;
      if (w.state === 'open' && z > bestZ) { best = id; bestZ = z; }
    }
    if (best) focusWin(best);
    else {
      active = null;
      for (const w of wins.values()) w.btn.setAttribute('aria-pressed', 'false');
    }
  }

  function openWin(id, targetId) {
    const w = wins.get(id);
    if (!w) return;
    const wasHidden = w.state !== 'open';
    if (w.state === 'closed') tasks.append(w.btn);
    w.state = 'open';
    w.el.hidden = false;
    if (!w.placed) place(w);
    focusWin(id);
    if (wasHidden) zoomRect(w.btn.getBoundingClientRect(), w.el.getBoundingClientRect());
    w.el.dispatchEvent(new CustomEvent('win:open'));

    const target = targetId ? document.getElementById(targetId) : null;
    if (wide.matches) {
      // Scroll only inside the window, never the desktop itself.
      const body = target && target.closest('.window-body');
      if (body) body.scrollTop = target.offsetTop - body.offsetTop - 4;
    } else {
      (target || w.el).scrollIntoView({ block: 'start' });
    }
  }

  function minimizeWin(id) {
    const w = wins.get(id);
    if (!w || w.state !== 'open') return;
    zoomRect(w.el.getBoundingClientRect(), w.btn.getBoundingClientRect());
    w.state = 'minimized';
    w.el.hidden = true;
    w.btn.setAttribute('aria-pressed', 'false');
    focusTopmost();
  }

  function closeWin(id) {
    const w = wins.get(id);
    if (!w) return;
    w.state = 'closed';
    w.el.hidden = true;
    w.el.classList.remove('maximized');
    setMaxLabel(w.el, false);
    w.btn.remove();
    focusTopmost();
    w.el.dispatchEvent(new CustomEvent('win:close'));
  }

  function setMaxLabel(el, maximized) {
    const b = el.querySelector('[aria-label="Maximize"], [aria-label="Restore"]');
    if (b) b.setAttribute('aria-label', maximized ? 'Restore' : 'Maximize');
  }

  function toggleMax(id) {
    const w = wins.get(id);
    if (!w || !wide.matches || !w.el.querySelector('[aria-label="Maximize"], [aria-label="Restore"]')) return;
    const max = w.el.classList.toggle('maximized');
    setMaxLabel(w.el, max);
    focusWin(id);
  }

  document.querySelectorAll('.window[data-win]').forEach((el) => {
    const id = el.dataset.win;
    const w = { el, btn: makeTaskButton(el), state: 'open', placed: false, width: 0, height: 0 };
    wins.set(id, w);

    if (el.hasAttribute('data-closed')) {
      w.state = 'closed';
      el.hidden = true;
    } else {
      tasks.append(w.btn);
      place(w);
    }

    w.btn.addEventListener('click', () => {
      if (w.state !== 'open') openWin(id);
      else if (active === id) minimizeWin(id);
      else focusWin(id);
    });

    el.addEventListener('pointerdown', () => focusWin(id));
    el.addEventListener('focusin', () => { if (active !== id) focusWin(id); });

    el.querySelector('.title-bar-controls').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const action = b.getAttribute('aria-label');
      if (action === 'Minimize') minimizeWin(id);
      else if (action === 'Close') closeWin(id);
      else toggleMax(id);
    });

    const bar = el.querySelector('.title-bar');
    bar.addEventListener('dblclick', (e) => {
      if (!e.target.closest('.title-bar-controls')) toggleMax(id);
    });
    makeDraggable(w, bar);
    if (!el.hasAttribute('data-fixed-size')) makeResizable(w);
  });

  // Start with "Welcome" focused.
  focusWin('welcome');

  // ---------- Dragging ----------

  function makeDraggable(w, bar) {
    let drag = null;

    bar.addEventListener('pointerdown', (e) => {
      if (!wide.matches || e.button !== 0 || w.el.classList.contains('maximized')) return;
      if (e.target.closest('.title-bar-controls')) return;
      const r = w.el.getBoundingClientRect();
      drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, id: e.pointerId };
      bar.setPointerCapture(e.pointerId);
      e.preventDefault();
    });

    bar.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = desktop.getBoundingClientRect();
      const width = w.el.offsetWidth;
      const x = Math.max(60 - width, Math.min(e.clientX - d.left - drag.dx, d.width - 60));
      const y = Math.max(0, Math.min(e.clientY - d.top - drag.dy, d.height - 24));
      w.el.style.setProperty('--x', x + 'px');
      w.el.style.setProperty('--y', y + 'px');
    });

    const end = (e) => {
      if (drag && e.pointerId === drag.id) {
        drag = null;
        savePos(w);
      }
    };
    bar.addEventListener('pointerup', end);
    bar.addEventListener('pointercancel', end);
  }

  // ---------- Resizing: drag the right edge, bottom edge or the corner grip ----------

  function makeResizable(w) {
    const { el } = w;
    for (const dir of ['e', 's', 'se']) {
      const h = document.createElement('div');
      h.className = `resize-handle resize-${dir}`;
      h.setAttribute('aria-hidden', 'true');
      el.append(h);

      let drag = null;
      h.addEventListener('pointerdown', (e) => {
        if (!wide.matches || e.button !== 0 || el.classList.contains('maximized')) return;
        const r = el.getBoundingClientRect();
        drag = { x: e.clientX, y: e.clientY, w: r.width, h: r.height, id: e.pointerId };
        h.setPointerCapture(e.pointerId);
        focusWin(el.dataset.win);
        document.documentElement.classList.add(`resizing-${dir}`);
        e.preventDefault();
      });

      h.addEventListener('pointermove', (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const d = desktop.getBoundingClientRect();
        const r = el.getBoundingClientRect();
        if (dir !== 's') {
          const maxW = d.right - r.left - 2;
          w.width = Math.max(MIN_W, Math.min(drag.w + e.clientX - drag.x, maxW));
        }
        if (dir !== 'e') {
          const maxH = d.bottom - r.top - 2;
          w.height = Math.max(MIN_H, Math.min(drag.h + e.clientY - drag.y, maxH));
        }
        el.style.setProperty('--w', wantWidth(w) + 'px');
        if (w.height) {
          el.style.setProperty('--h', w.height + 'px');
          el.classList.add('sized');
        }
        el.dispatchEvent(new CustomEvent('win:resize'));
      });

      const end = (e) => {
        if (drag && e.pointerId === drag.id) {
          drag = null;
          document.documentElement.classList.remove(`resizing-${dir}`);
          savePos(w);
        }
      };
      h.addEventListener('pointerup', end);
      h.addEventListener('pointercancel', end);
    }
  }

  // Keep windows reachable when the browser is resized.
  window.addEventListener('resize', () => {
    if (!wide.matches) return;
    const d = desktop.getBoundingClientRect();
    for (const w of wins.values()) {
      if (!w.placed) continue;
      const x = parseFloat(w.el.style.getPropertyValue('--x')) || 0;
      const y = parseFloat(w.el.style.getPropertyValue('--y')) || 0;
      const width = applySize(w, d.width, d.height);
      w.el.style.setProperty('--x', Math.max(8, Math.min(x, d.width - width - 8)) + 'px');
      w.el.style.setProperty('--y', Math.max(8, Math.min(y, d.height - 120)) + 'px');
    }
  });

  wide.addEventListener('change', () => {
    for (const w of wins.values()) {
      if (w.state === 'open' && !w.placed) place(w);
      if (!wide.matches) {
        w.el.classList.remove('maximized');
        setMaxLabel(w.el, false);
      }
    }
  });

  // ---------- Opening things: icons, menu bar, start menu ----------

  const icons = document.querySelectorAll('.desktop-icon');

  function selectIcon(icon) {
    icons.forEach((i) => i.classList.toggle('selected', i === icon));
  }

  function openFrom(link) {
    openWin(link.dataset.open, link.dataset.target);
    if (link.dataset.target) history.replaceState(null, '', '#' + link.dataset.target);
  }

  icons.forEach((icon) => {
    icon.addEventListener('click', (e) => {
      e.preventDefault();
      selectIcon(icon);
      // Phones and touch screens: one tap opens. Mouse: double-click opens.
      if (coarse.matches || e.detail === 0) openFrom(icon);
    });
    icon.addEventListener('dblclick', (e) => {
      e.preventDefault();
      openFrom(icon);
    });
  });

  desktop.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.desktop-icon')) selectIcon(null);
  });

  document.querySelectorAll('.menubar [data-open], .start-menu [data-open]').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      closeStart();
      openFrom(link);
    });
  });

  // ---------- Start menu ----------

  function openStart() {
    startMenu.hidden = false;
    startButton.setAttribute('aria-expanded', 'true');
  }

  function closeStart(returnFocus) {
    if (startMenu.hidden) return;
    startMenu.hidden = true;
    startButton.setAttribute('aria-expanded', 'false');
    if (returnFocus) startButton.focus();
  }

  startButton.addEventListener('click', () => {
    if (startMenu.hidden) {
      openStart();
      startMenu.querySelector('a, button').focus();
    } else {
      closeStart();
    }
  });

  document.addEventListener('pointerdown', (e) => {
    if (!startMenu.hidden && !startMenu.contains(e.target) && !startButton.contains(e.target)) closeStart();
  });

  startMenu.addEventListener('keydown', (e) => {
    const items = [...startMenu.querySelectorAll('a, button')];
    const i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
  });

  startMenu.addEventListener('focusout', (e) => {
    if (e.relatedTarget && !startMenu.contains(e.relatedTarget) && e.relatedTarget !== startButton) closeStart();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeStart(true);
  });

  startMenu.querySelectorAll('a[target="_blank"]').forEach((a) => {
    a.addEventListener('click', () => closeStart());
  });

  // ---------- Shut down ----------

  document.querySelector('.shutdown-button').addEventListener('click', () => {
    closeStart();
    shutdownScreen.hidden = false;
    shutdownScreen.focus();
  });

  const wake = () => {
    shutdownScreen.hidden = true;
    startButton.focus();
  };
  shutdownScreen.addEventListener('click', wake);
  shutdownScreen.addEventListener('keydown', (e) => { e.preventDefault(); wake(); });

  // ---------- Clock ----------

  function tick() {
    const now = new Date();
    clock.textContent = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    clock.dateTime = now.toISOString();
    clock.title = now.toLocaleDateString([], { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  }
  tick();
  setInterval(tick, 10000);

  // ---------- Arrange: put every window back where it started ----------

  function arrangeWindows() {
    savedPos = {};
    try {
      localStorage.removeItem(POS_KEY);
    } catch {
      /* nothing saved */
    }
    for (const w of wins.values()) {
      w.el.classList.remove('maximized');
      setMaxLabel(w.el, false);
      w.placed = false;
      if (w.state === 'open') place(w);
    }
  }

  // Small API for the other scripts (context menu, Display Properties, Command Prompt...).
  window.marcleonDesktop = {
    open: openWin,
    close: closeWin,
    minimize: minimizeWin,
    arrange: arrangeWindows,
    closeStart,
    shutdown: () => document.querySelector('.shutdown-button').click(),
    windows: () => [...wins.keys()],
  };

  // ---------- Deep links: #about, #welcome, #repos ----------

  const hash = location.hash.slice(1);
  if (hash) {
    if (wins.has(hash)) openWin(hash);
    else if (hash === 'repos') openWin('welcome', 'repos');
  }
})();
