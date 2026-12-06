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

  /** id -> { el, btn, state: 'open' | 'minimized' | 'closed', placed } */
  const wins = new Map();
  let active = null;
  let zTop = 10;

  // ---------- Windows ----------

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
    const width = Math.min(Number(el.dataset.w) || 400, dw - 16);
    const x = Math.max(8, Math.min(Number(el.dataset.x) || 110, dw - width - 8));
    const y = Math.max(8, Math.min(Number(el.dataset.y) || 16, dh - 120));
    el.style.setProperty('--w', width + 'px');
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
    if (w.state === 'closed') tasks.append(w.btn);
    w.state = 'open';
    w.el.hidden = false;
    if (!w.placed) place(w);
    focusWin(id);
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
    const w = { el, btn: makeTaskButton(el), state: 'open', placed: false };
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
      if (drag && e.pointerId === drag.id) drag = null;
    };
    bar.addEventListener('pointerup', end);
    bar.addEventListener('pointercancel', end);
  }

  // Keep windows reachable when the browser is resized.
  window.addEventListener('resize', () => {
    if (!wide.matches) return;
    const d = desktop.getBoundingClientRect();
    for (const w of wins.values()) {
      if (!w.placed) continue;
      const x = parseFloat(w.el.style.getPropertyValue('--x')) || 0;
      const y = parseFloat(w.el.style.getPropertyValue('--y')) || 0;
      const width = Math.min(Number(w.el.dataset.w) || 400, d.width - 16);
      w.el.style.setProperty('--w', width + 'px');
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

  // ---------- Deep links: #about, #welcome, #repos ----------

  const hash = location.hash.slice(1);
  if (hash) {
    if (wins.has(hash)) openWin(hash);
    else if (hash === 'repos') openWin('welcome', 'repos');
  }
})();
