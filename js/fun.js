// marcleon — the fun 90s extras:
// a boot screen once per visit, Display Properties (wallpaper + screen saver),
// a right-click menu on the desktop, and the screen saver itself.
(() => {
  'use strict';

  const root = document.documentElement;
  const desktop = document.getElementById('desktop');
  const api = window.marcleonDesktop || {};
  const wide = window.matchMedia('(min-width: 768px)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const read = (key, fallback) => {
    try {
      const v = localStorage.getItem(key);
      return v === null ? fallback : JSON.parse(v);
    } catch {
      return fallback;
    }
  };
  const write = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage blocked: the setting lasts until the page is closed */
    }
  };

  // ---------- Boot screen ----------

  function boot() {
    if (!root.classList.contains('booting')) return;

    const screen = document.createElement('div');
    screen.className = 'boot-screen';
    screen.setAttribute('role', 'status');
    screen.setAttribute('aria-label', 'Starting up');
    const pre = document.createElement('pre');
    const skip = document.createElement('p');
    skip.className = 'boot-skip';
    skip.textContent = 'Click or press any key to skip';
    screen.append(pre, skip);
    document.body.append(screen);

    const lines = [
      'marcleon BIOS v4.20, (C) 1998 marcleon Systems',
      '',
      'CPU : 233 MHz',
      'Memory Test : {mem}',
      '',
      'Detecting drives...',
      '  Primary Master : marcleon07.github.io',
      '  Primary Slave  : None',
      '',
      'Starting marcleon 98...',
    ];
    const MEM = 65536;
    const timers = [];
    let text = '';
    let i = 0;
    let done = false;

    const later = (fn, ms) => timers.push(setTimeout(fn, ms));

    function finish() {
      if (done) return;
      done = true;
      timers.forEach(clearTimeout);
      window.removeEventListener('keydown', finish, true);
      window.removeEventListener('pointerdown', finish, true);
      try {
        sessionStorage.setItem('marcleon:booted', '1');
      } catch {
        /* fine: it just plays again next time */
      }
      root.classList.remove('booting');
      screen.classList.add('fade');
      setTimeout(() => screen.remove(), 350);
    }

    function step() {
      if (done) return;
      if (i >= lines.length) return later(finish, 600);
      const line = lines[i++];
      if (line.includes('{mem}')) {
        const prefix = line.replace('{mem}', '');
        let kb = 0;
        const count = () => {
          if (done) return;
          kb = Math.min(MEM, kb + 4096);
          pre.textContent = text + prefix + kb + 'K' + (kb === MEM ? ' OK' : '');
          if (kb < MEM) later(count, 30);
          else {
            text += `${prefix}${MEM}K OK\n`;
            later(step, 150);
          }
        };
        count();
      } else {
        text += line + '\n';
        pre.textContent = text;
        later(step, line ? 140 : 60);
      }
    }

    window.addEventListener('keydown', finish, true);
    window.addEventListener('pointerdown', finish, true);

    if (reducedMotion.matches) {
      pre.textContent = lines.join('\n').replace('{mem}', `${MEM}K OK`);
      later(finish, 900);
    } else {
      step();
    }
  }

  boot();

  // ---------- Wallpaper ----------

  const WALLPAPERS = [
    ['Teal', '#008080'],
    ['Navy', '#000080'],
    ['Black', '#000000'],
    ['Maroon', '#800000'],
    ['Olive', '#808000'],
    ['Purple', '#800080'],
    ['Gray', '#808080'],
  ];
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  const wp = window.marcleonWallpaper; // from js/wallpaper.js

  function currentWallpaper() {
    return (getComputedStyle(root).getPropertyValue('--desktop').trim() || '#008080').toLowerCase();
  }

  function setWallpaper(color) {
    if (wp) wp.setColor(color);
    else root.style.setProperty('--desktop', color);
    if (themeMeta) themeMeta.content = color;
  }

  if (themeMeta) themeMeta.content = currentWallpaper();

  // ---------- Screen saver ----------

  const SS_TYPES = ['icons', 'stars', 'none'];
  const SS_WAITS = [1, 2, 5, 10];
  const ICONS = ['computer', 'folder', 'book', 'globe', 'display', 'gamepad', 'music', 'video']
    .map((n) => `assets/icons/${n}.svg`);

  const stored = read('marcleon:screensaver', {});
  const ss = {
    type: SS_TYPES.includes(stored.type) ? stored.type : reducedMotion.matches ? 'none' : 'icons',
    wait: SS_WAITS.includes(Number(stored.wait)) ? Number(stored.wait) : 2,
  };

  let saver = null;
  let idleTimer = null;

  function resetIdle() {
    clearTimeout(idleTimer);
    if (ss.type === 'none' || saver) return;
    idleTimer = setTimeout(() => {
      // Only start by itself on a big screen, on a visible tab, after booting.
      if (document.hidden || !wide.matches || root.classList.contains('booting')) resetIdle();
      else startSaver(ss.type);
    }, ss.wait * 60000);
  }

  ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach((type) => {
    window.addEventListener(type, () => { if (!saver) resetIdle(); }, { capture: true, passive: true });
  });
  resetIdle();

  function startSaver(type) {
    if (saver || type === 'none') return;

    const wrap = document.createElement('div');
    wrap.className = 'screensaver';
    wrap.setAttribute('aria-hidden', 'true');
    const canvas = document.createElement('canvas');
    wrap.append(canvas);
    document.body.append(wrap);
    const ctx = canvas.getContext('2d');

    let w = 0;
    let h = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
    };
    resize();
    window.addEventListener('resize', resize);

    const sprites = type === 'icons'
      ? ICONS.map((src) => { const im = new Image(); im.src = src; return im; })
      : [];
    const count = type === 'icons' ? 36 : 320;
    const speed = type === 'icons' ? 0.22 : 0.45; // depth units per second

    const spawn = (anywhere) => ({
      x: Math.random() * 2 - 1,
      y: Math.random() * 2 - 1,
      z: anywhere ? 0.05 + Math.random() : 1,
      sprite: sprites.length ? sprites[Math.floor(Math.random() * sprites.length)] : null,
    });
    const parts = Array.from({ length: count }, () => spawn(true));

    let last = performance.now();
    let raf = 0;

    function frame(t) {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h / 2;
      // Icons spread out more slowly so they grow big before leaving the screen.
      const scale = Math.max(w, h) * (sprites.length ? 0.25 : 0.5);
      if (sprites.length) parts.sort((a, b) => b.z - a.z); // far ones first

      for (const p of parts) {
        const oldZ = p.z;
        p.z -= speed * dt;
        const sx = cx + (p.x / p.z) * scale;
        const sy = cy + (p.y / p.z) * scale;
        if (p.z <= 0.03 || sx < -100 || sx > w + 100 || sy < -100 || sy > h + 100) {
          Object.assign(p, spawn(false));
          continue;
        }
        if (p.sprite) {
          if (p.sprite.complete && p.sprite.naturalWidth) {
            const size = Math.min(128, 12 / p.z);
            ctx.drawImage(p.sprite, sx - size / 2, sy - size / 2, size, size);
          }
        } else {
          const px = cx + (p.x / oldZ) * scale;
          const py = cy + (p.y / oldZ) * scale;
          const brightness = Math.min(1, (1 - p.z) * 1.6);
          ctx.strokeStyle = `rgba(255,255,255,${brightness})`;
          ctx.lineWidth = Math.max(1, 2.5 * (1 - p.z));
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(sx, sy);
          ctx.stroke();
        }
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    // Any key, click or real mouse movement wakes the desktop up.
    const startedAt = performance.now();
    let origin = null;
    const tooSoon = () => performance.now() - startedAt < 400;

    function stop() {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerdown', onWake, true);
      window.removeEventListener('keydown', onWake, true);
      window.removeEventListener('wheel', onWake, true);
      wrap.remove();
      saver = null;
      resetIdle();
    }
    function onMove(e) {
      if (tooSoon()) return;
      if (!origin) { origin = [e.clientX, e.clientY]; return; }
      if (Math.hypot(e.clientX - origin[0], e.clientY - origin[1]) > 8) stop();
    }
    function onWake(e) {
      if (tooSoon()) return;
      e.preventDefault();
      e.stopPropagation();
      stop();
    }
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerdown', onWake, true);
    window.addEventListener('keydown', onWake, true);
    window.addEventListener('wheel', onWake, { capture: true, passive: false });

    clearTimeout(idleTimer);
    saver = { stop };
  }

  // ---------- Display Properties window ----------

  const display = document.getElementById('display');
  if (display) {
    const options = display.querySelector('.wallpaper-options');
    const screenEl = display.querySelector('.monitor-screen');
    const typeSel = display.querySelector('#ss-type');
    const waitSel = display.querySelector('#ss-wait');
    const now = currentWallpaper();

    WALLPAPERS.forEach(([name, color]) => {
      const row = document.createElement('div');
      row.className = 'field-row';
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'wallpaper';
      input.id = `wallpaper-${name.toLowerCase()}`;
      input.value = color;
      input.checked = color === now;
      const label = document.createElement('label');
      label.htmlFor = input.id;
      const swatch = document.createElement('span');
      swatch.className = 'swatch';
      swatch.style.background = color;
      label.append(swatch, name);
      input.addEventListener('change', () => {
        setWallpaper(color);
        screenEl.style.setProperty('--preview', color);
      });
      row.append(input, label);
      options.append(row);
    });
    screenEl.style.setProperty('--preview', now);

    // Wallpaper image: random each visit, none, or one fixed picture.
    const imageSel = display.querySelector('#wp-image');
    const shuffle = display.querySelector('.wp-shuffle');
    const showPreviewImage = () => {
      const cur = wp && wp.current();
      screenEl.style.setProperty('--preview-image', wp ? wp.url(cur) : 'none');
      // The preview screen is about 1/8 of a real one, so shrink tiles to match.
      screenEl.style.setProperty('--preview-size', cur && cur.tile ? '16px auto' : 'cover');
      screenEl.style.setProperty('--preview-repeat', cur && cur.tile ? 'repeat' : 'no-repeat');
    };
    if (wp) {
      for (const entry of wp.list()) {
        const opt = document.createElement('option');
        opt.value = entry.file;
        opt.textContent = entry.name;
        imageSel.append(opt);
      }
      imageSel.value = wp.setting();
      shuffle.disabled = wp.list().length < 2;
      imageSel.addEventListener('change', () => {
        wp.choose(imageSel.value);
        showPreviewImage();
      });
      shuffle.addEventListener('click', () => {
        wp.shuffle();
        imageSel.value = 'random';
        showPreviewImage();
      });
      // Other places (the Command Prompt) can change the wallpaper too.
      window.addEventListener('marcleon:wallpaper', () => {
        imageSel.value = wp.setting();
        showPreviewImage();
      });
    } else {
      imageSel.closest('fieldset').hidden = true;
    }
    showPreviewImage();

    typeSel.value = ss.type;
    waitSel.value = String(ss.wait);
    typeSel.addEventListener('change', () => {
      ss.type = typeSel.value;
      write('marcleon:screensaver', ss);
      resetIdle();
    });
    waitSel.addEventListener('change', () => {
      ss.wait = Number(waitSel.value);
      write('marcleon:screensaver', ss);
      resetIdle();
    });

    display.querySelector('.ss-preview').addEventListener('click', () => {
      startSaver(typeSel.value === 'none' ? 'icons' : typeSel.value);
    });
    display.querySelector('.display-ok').addEventListener('click', () => {
      if (api.close) api.close('display');
    });
  }

  // ---------- Right-click menu ----------

  const menu = document.getElementById('context-menu');
  if (menu && desktop) {
    const items = () => [...menu.querySelectorAll('button')];

    function openMenu(x, y) {
      if (api.closeStart) api.closeStart();
      menu.hidden = false;
      const r = menu.getBoundingClientRect();
      menu.style.left = Math.max(0, Math.min(x, window.innerWidth - r.width - 2)) + 'px';
      menu.style.top = Math.max(0, Math.min(y, window.innerHeight - r.height - 2)) + 'px';
      items()[0].focus({ preventScroll: true });
    }

    function closeMenu() {
      menu.hidden = true;
    }

    desktop.addEventListener('contextmenu', (e) => {
      // Keep the browser's own menu on windows, icons, links and form fields.
      if (e.target.closest('.window, .desktop-icon, a, button, input, select, textarea')) return;
      e.preventDefault();
      openMenu(e.clientX, e.clientY);
    });

    document.addEventListener('pointerdown', (e) => {
      if (!menu.hidden && !menu.contains(e.target)) closeMenu();
    });
    window.addEventListener('blur', closeMenu);
    window.addEventListener('resize', closeMenu);

    menu.addEventListener('keydown', (e) => {
      const list = items();
      const i = list.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); list[(i + 1) % list.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); list[(i - 1 + list.length) % list.length].focus(); }
      else if (e.key === 'Escape') { e.preventDefault(); closeMenu(); }
    });

    menu.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      closeMenu();
      const action = b.dataset.action;
      if (action === 'arrange' && api.arrange) api.arrange();
      else if (action === 'refresh') location.reload();
      else if (action === 'screensaver') startSaver(ss.type === 'none' ? 'icons' : ss.type);
      else if (action === 'properties' && api.open) api.open('display');
    });
  }
})();
