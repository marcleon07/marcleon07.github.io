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

  // ---------- Boot screen: a 90s BIOS start-up ----------
  // Screen 1 is the power-on self test (logo, memory count, drive detection),
  // screen 2 the system summary table, then it cuts straight to the desktop.

  function boot() {
    if (!root.classList.contains('booting')) return;

    const fast = reducedMotion.matches;
    const MEM = 65536;
    const today = new Date();
    const biosDate = `${String(today.getMonth() + 1).padStart(2, '0')}/${String(today.getDate()).padStart(2, '0')}/98`;

    const make = (tag, className, text) => {
      const n = document.createElement(tag);
      if (className) n.className = className;
      if (text !== undefined) n.textContent = text;
      return n;
    };

    const screen = make('div', 'boot-screen');
    screen.setAttribute('role', 'status');
    screen.setAttribute('aria-label', 'Starting up');

    // --- Screen 1: power-on self test ---
    const post = make('div', 'bios-page');
    const header = make('div', 'bios-header');
    header.append(
      make('div', 'bios-line bios-white', 'marcleon Modular BIOS v4.20, Built for the Information Superhighway'),
      make('div', 'bios-line', 'Copyright (C) 1998-2026, marcleon Systems, Inc.'),
    );
    const postLines = make('div');
    const footer = make('div', 'bios-footer');
    footer.append(
      make('div', 'bios-line bios-white', 'Press DEL to enter SETUP, any other key to skip'),
      make('div', 'bios-line', `${biosDate}-ML98-TURBO-2A69KM4BC-00`),
    );
    post.append(header, postLines);
    screen.append(post, footer);
    document.body.append(screen);

    const cursor = make('span', 'bios-cursor', '_');
    let target = postLines; // where new lines go

    function print(text = '', cls = '') {
      const line = make('div', `bios-line${cls ? ` ${cls}` : ''}`, text);
      target.append(line);
      line.append(cursor);
      return line;
    }
    function add(text) {
      cursor.before(text);
    }

    // --- Timing helpers: everything stops the moment the visitor skips ---
    const timers = [];
    let done = false; // the desktop is showing
    let halted = false; // the sequence was stopped (skipped, or DEL pressed)
    let setup = false;
    const sleep = (ms) => new Promise((resolve) => {
      if (!halted) timers.push(setTimeout(resolve, fast ? Math.min(ms, 60) : ms));
    });

    function finish() {
      if (done) return;
      done = true;
      halted = true;
      timers.forEach(clearTimeout);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onPointer, true);
      try {
        sessionStorage.setItem('marcleon:booted', '1');
      } catch {
        /* fine: it just plays again next time */
      }
      // Straight cut to the desktop, like a real mode switch.
      root.classList.remove('booting');
      screen.remove();
      if (setup && api.open) api.open('display');
    }

    function enterSetup() {
      setup = true;
      halted = true;
      timers.forEach(clearTimeout);
      print('');
      print('Entering SETUP...', 'bios-white');
      setTimeout(finish, 700);
    }

    function onKey(e) {
      if (setup) return;
      if (e.key === 'Delete' || e.key === 'Del') {
        e.preventDefault();
        enterSetup();
      } else {
        finish();
      }
    }
    function onPointer() {
      if (!setup) finish();
    }
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onPointer, true);

    // --- The sequence ---
    async function run() {
      await sleep(250);
      print('ML-98 TURBO ATX BIOS Revision 1.07');
      print('');
      print('Main Processor : MMX 233MHz (66x3.5)');
      print('Memory Testing : ');
      const memText = document.createTextNode('0K');
      add(memText);
      for (let kb = 0; kb < MEM;) {
        kb = Math.min(MEM, kb + (fast ? MEM : 2048));
        memText.textContent = `${kb}K${kb === MEM ? ' OK' : ''}`;
        await sleep(18);
      }
      await sleep(300);
      print('');
      print('Plug and Play BIOS Extension v1.0A');
      print('Copyright (C) 1998, marcleon Systems, Inc.');
      const drives = [
        ['Primary Master', 'MARCLEON07.GITHUB.IO'],
        ['Primary Slave', 'None'],
        ['Secondary Master', 'LETO-FM CD-ROM 52X'],
        ['Secondary Slave', 'None'],
      ];
      for (const [slot, found] of drives) {
        print(`   Detecting IDE ${slot.padEnd(17)}... `);
        await sleep(found === 'None' ? 450 : 300);
        add(found);
      }
      await sleep(900);

      // --- Screen 2: system summary ---
      screen.replaceChildren();
      const summary = make('div', 'bios-page');
      const table = make('div', 'bios-table');
      table.append(make('div', 'bios-table-title', 'System Configurations  (C) Copyright 1998, marcleon Systems'));
      const cols = make('div', 'bios-cols');
      const wp = window.marcleonWallpaper && window.marcleonWallpaper.current();
      const wpName = (wp ? wp.name : 'None').toUpperCase().slice(0, 14);
      const row = (label, value) => make('div', 'bios-line', `${label.padEnd(16)}: ${value}`);
      const left = make('div');
      left.append(
        row('CPU Type', 'MMX-233'),
        row('Co-Processor', 'Installed'),
        row('CPU Clock', '233MHz'),
        row('Diskette Drive A', '1.44M, 3.5 in.'),
        row('Diskette Drive B', 'None'),
        row('Pri. Master Disk', 'LBA,Mode 4,4300MB'),
        row('Pri. Slave  Disk', 'None'),
        row('Sec. Master Disk', 'CDROM,Mode 4'),
        row('Sec. Slave  Disk', 'None'),
      );
      const right = make('div');
      right.append(
        row('Display Type', 'EGA/VGA'),
        row('Serial Port(s)', '3F8 2F8'),
        row('Parallel Port(s)', '378'),
        row('Base Memory', '640K'),
        row('Extended Memory', `${MEM - 1024}K`),
        row('Cache Memory', '512K'),
        row('Wallpaper', wpName),
        row('Visitor', 'GUEST'),
        row('Guestbook', 'ONLINE'),
      );
      cols.append(left, right);
      table.append(cols);
      target = make('div');
      summary.append(table, target);
      screen.append(summary);

      await sleep(1100);
      print('Verifying DMI Pool Data ');
      for (let i = 0; i < 12; i++) {
        add('.');
        await sleep(55);
      }
      await sleep(250);
      print('Boot from Primary Master: MARCLEON07.GITHUB.IO');
      await sleep(350);
      print('');
      print('Starting marcleon 98...', 'bios-white');
      await sleep(900);
      finish();
    }

    run();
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

  // ---------- Themes: the look of windows, buttons and the taskbar ----------
  // "classic" is plain 98.css; any other theme is a stylesheet scoped to <html data-ui="...">.
  // The script in <head> applies the saved theme before the first paint.

  const THEMES = [
    ['classic', 'Classic 98'],
    ['midnight', 'Midnight'],
    ['platinum', 'Platinum (Mac OS 9)'],
    ['vgui', 'Olive (VGUI2)'],
  ];
  const THEME_KEY = 'marcleon:theme';

  function getTheme() {
    return root.getAttribute('data-ui') || 'classic';
  }

  // A theme can sit on a library that replaces 98.css's look. It's only on the page while
  // that theme is on: index.html adds it at load time, and this swaps it when the theme changes.
  // Keep this list in step with the loader script in index.html.
  // None right now; a theme would map to its file here, e.g. { name: 'css/vendor/lib.css' }.
  const THEME_LIBS = {};
  let themeRequest = 0;

  function applyTheme(theme) {
    if (theme === 'classic') root.removeAttribute('data-ui');
    else root.setAttribute('data-ui', theme);
    const lib = document.getElementById('ui-lib');
    if (lib && lib.getAttribute('href') !== THEME_LIBS[theme]) lib.remove();
    window.dispatchEvent(new CustomEvent('marcleon:theme', { detail: theme }));
  }

  function setTheme(name) {
    const theme = THEMES.some(([id]) => id === name) ? name : 'classic';
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* lasts until the page is closed */
    }
    const request = ++themeRequest;
    const href = THEME_LIBS[theme];
    const current = document.getElementById('ui-lib');
    if (!href || (current && current.getAttribute('href') === href)) {
      applyTheme(theme);
      return theme;
    }
    // Load the library first and switch once it's in, so windows never show half-styled.
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    const ready = () => {
      if (request !== themeRequest) return link.remove(); // another theme was picked meanwhile
      if (current) current.remove();
      link.id = 'ui-lib';
      applyTheme(theme);
    };
    link.addEventListener('load', ready, { once: true });
    link.addEventListener('error', ready, { once: true });
    const base = document.querySelector('link[href$="vendor/98.css"]');
    if (base) base.after(link);
    else document.head.append(link);
    return theme;
  }

  window.marcleonTheme = { list: () => THEMES.slice(), get: getTheme, set: setTheme };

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
      // The preview screen follows --desktop by itself (css/site.css), so it keeps up with themes too.
      input.addEventListener('change', () => setWallpaper(color));
      row.append(input, label);
      options.append(row);
    });

    // Theme
    const themeSel = display.querySelector('#ui-theme');
    themeSel.value = getTheme();
    themeSel.addEventListener('change', () => setTheme(themeSel.value));
    window.addEventListener('marcleon:theme', () => { themeSel.value = getTheme(); });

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
