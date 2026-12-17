// marcleon — easter eggs. Shh.
// The Command Prompt calls these (CRASH, MATRIX, PARTY), and a few are hidden in the page itself:
//   ↑ ↑ ↓ ↓ ← → ← → B A anywhere  -> the desktop does a barrel roll
//   poke the profile picture 5 times -> the bio complains
// Hints for visitors are in SECRET.TXT (DIR /A, then TYPE SECRET.TXT in the Command Prompt).
(() => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let overlay = null;

  // ---------- Full-screen overlays (crash screen, matrix) ----------

  function openOverlay(className, label, onKey) {
    closeOverlay();
    const back = document.activeElement;
    const el = document.createElement('div');
    el.className = `secret-overlay ${className}`;
    el.tabIndex = -1;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', label);
    const close = () => {
      if (overlay !== el) return;
      overlay = null;
      el.dispatchEvent(new Event('secret:close'));
      el.remove();
      document.removeEventListener('keydown', key, true);
      if (back && back.focus) back.focus({ preventScroll: true });
    };
    const key = (e) => {
      if (e.repeat || ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      if (!onKey || onKey(e) !== false) close();
    };
    el.addEventListener('click', close);
    document.addEventListener('keydown', key, true);
    document.body.append(el);
    el.focus({ preventScroll: true });
    overlay = el;
    return el;
  }

  function closeOverlay() {
    if (overlay) overlay.click();
  }

  // ---------- CRASH: the blue screen ----------

  function crash() {
    const el = openOverlay('secret-crash', 'Pretend crash screen. Press any key to go back.', (e) => {
      if (e.key === 'r' || e.key === 'R') {
        try { sessionStorage.removeItem('marcleon:booted'); } catch { /* boots anyway */ }
        location.reload();
        return false;
      }
      return true;
    });
    const box = document.createElement('div');
    box.className = 'secret-crash-box';
    const title = document.createElement('p');
    title.className = 'secret-crash-title';
    title.textContent = ' marcleon ';
    const para = (text) => {
      const p = document.createElement('p');
      p.textContent = text;
      return p;
    };
    const code = `0420:C0FFEE${Math.floor(Math.random() * 90 + 10)}`;
    box.append(
      title,
      para(`A fatal vibe check has failed at ${code} in MARCLEON.EXE. The website you were looking at has been put on hold.`),
      para('*  Press any key to go back to the desktop.\n*  Press R to restart the computer. You will lose any unsaved homework.'),
    );
    const cont = para('Press any key to continue ');
    cont.className = 'secret-crash-continue';
    const cursor = document.createElement('span');
    cursor.className = 'secret-cursor';
    cursor.textContent = '_';
    cont.append(cursor);
    box.append(cont);
    el.append(box);
  }

  // ---------- MATRIX: falling green characters ----------

  function matrix() {
    const el = openOverlay('secret-matrix', 'Falling green characters. Press any key or click to stop.');
    const canvas = document.createElement('canvas');
    const hint = document.createElement('p');
    hint.className = 'secret-matrix-hint';
    hint.textContent = 'Wake up, visitor... (press any key)';
    el.append(canvas, hint);

    const ctx = canvas.getContext('2d');
    const glyphs = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉ0123456789MARCLEON$#@&%';
    const size = 16;
    let drops = [];
    let frame = 0;
    let raf = 0;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      drops = Array.from({ length: Math.ceil(canvas.width / size) }, () => Math.floor(Math.random() * (canvas.height / size)));
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    };
    const draw = () => {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.font = `bold ${size}px "Courier New", monospace`;
      drops.forEach((y, i) => {
        const ch = glyphs[Math.floor(Math.random() * glyphs.length)];
        ctx.fillStyle = Math.random() < 0.05 ? '#dfffdf' : '#22e04a';
        ctx.fillText(ch, i * size, y * size);
        drops[i] = y * size > canvas.height && Math.random() > 0.95 ? 0 : y + 1;
      });
    };
    const loop = () => {
      // About 30 frames a second is plenty, and kinder to laptops.
      if (frame++ % 2 === 0) draw();
      raf = requestAnimationFrame(loop);
    };

    resize();
    if (reduceMotion.matches) {
      for (let i = 0; i < 60; i++) draw(); // one still picture instead of motion
    } else {
      loop();
    }
    window.addEventListener('resize', resize);
    el.addEventListener('secret:close', () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    });
  }

  // ---------- Little pop-up windows ("achievement unlocked") ----------

  let toastTimer = 0;
  function toast(title, text) {
    document.querySelectorAll('.secret-toast').forEach((t) => t.remove());
    clearTimeout(toastTimer);
    const win = document.createElement('section');
    win.className = 'window secret-toast';
    win.setAttribute('role', 'status');
    const bar = document.createElement('div');
    bar.className = 'title-bar';
    const h = document.createElement('h2');
    h.className = 'title-bar-text';
    h.textContent = title;
    bar.append(h);
    const body = document.createElement('div');
    body.className = 'window-body';
    body.textContent = text;
    win.append(bar, body);
    win.addEventListener('click', () => win.remove());
    document.body.append(win);
    toastTimer = setTimeout(() => win.remove(), 5000);
  }

  // ---------- Whole-desktop effects ----------

  function effect(className, ms) {
    const body = document.body;
    if (reduceMotion.matches || body.classList.contains(className)) return;
    body.classList.add(className);
    setTimeout(() => body.classList.remove(className), ms);
  }

  function barrelRoll() {
    effect('secret-roll', 1200);
    toast('Achievement unlocked', 'Konami Code: you did a barrel roll. +30 lives.');
  }

  function party() {
    effect('secret-party', 6000);
    toast('Party mode', reduceMotion.matches
      ? 'Party mode is quiet today (your computer asked for less motion).'
      : 'Party mode on for 6 seconds. Woo!');
  }

  // ---------- ↑ ↑ ↓ ↓ ← → ← → B A ----------

  const CODE = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];
  let at = 0;
  document.addEventListener('keydown', (e) => {
    if (overlay || !e.key) return;
    const k = e.key.toLowerCase();
    at = k === CODE[at] ? at + 1 : k === CODE[0] ? (at === 2 && k === 'arrowup' ? 2 : 1) : 0;
    if (at === CODE.length) {
      at = 0;
      barrelRoll();
    }
  });

  // ---------- Poke the profile picture ----------

  const avatar = document.querySelector('.avatar img');
  const bio = document.querySelector('.profile-bio');
  if (avatar && bio) {
    const original = bio.textContent;
    const COMPLAINTS = ['ouch.', 'please stop poking me.', 'ok that one tickled.', 'i am calling the internet police.',
      'you have poked me too many times. i live here now.', 'fine. you win. here is a cookie: (::)'];
    let pokes = [];
    let said = 0;
    let resetTimer = 0;
    avatar.addEventListener('click', () => {
      const now = Date.now();
      pokes = pokes.filter((t) => now - t < 2500).concat(now);
      if (pokes.length < 5) return;
      bio.textContent = COMPLAINTS[Math.min(said++, COMPLAINTS.length - 1)];
      avatar.classList.remove('secret-wobble');
      void avatar.offsetWidth; // restart the wobble
      if (!reduceMotion.matches) avatar.classList.add('secret-wobble');
      clearTimeout(resetTimer);
      resetTimer = setTimeout(() => {
        bio.textContent = original;
        avatar.classList.remove('secret-wobble');
      }, 4000);
    });
  }

  window.marcleonSecrets = { crash, matrix, party, barrelRoll, toast, close: closeOverlay };
})();
