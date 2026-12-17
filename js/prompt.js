// marcleon — Command Prompt: a small fake DOS shell in a window.
// Type HELP to see the commands. Everything is printed as plain text (no HTML from input).
(() => {
  'use strict';

  const win = document.getElementById('prompt');
  if (!win) return;

  const screen = win.querySelector('.prompt-screen');
  const output = win.querySelector('.prompt-output');
  const form = win.querySelector('.prompt-line');
  const input = win.querySelector('.prompt-input');
  const api = window.marcleonDesktop || {};
  const wp = window.marcleonWallpaper;
  const coarse = window.matchMedia('(pointer: coarse)');

  const COLOR_KEY = 'marcleon:prompt-color';
  const history = [];
  let historyAt = 0;
  let started = false;

  // ---------- Printing ----------

  function print(...parts) {
    const line = document.createElement('div');
    line.className = 'prompt-text';
    for (const p of parts) line.append(p);
    output.append(line);
    return line;
  }

  const lines = (text) => text.split('\n').forEach((t) => print(t || '\u00a0'));

  function link(text, href) {
    const a = document.createElement('a');
    a.href = href;
    a.textContent = text;
    if (/^https?:/.test(href)) {
      a.target = '_blank';
      a.rel = 'noopener';
    }
    return a;
  }

  function scrollDown() {
    screen.scrollTop = screen.scrollHeight;
  }

  // ---------- Colours (like DOS "COLOR 0A") ----------

  const DOS = ['#000000', '#000080', '#008000', '#008080', '#800000', '#800080', '#808000', '#c0c0c0',
    '#808080', '#0000ff', '#00ff00', '#00ffff', '#ff0000', '#ff00ff', '#ffff00', '#ffffff'];

  function applyColor(code) {
    const bg = DOS[parseInt(code[0], 16)];
    const fg = DOS[parseInt(code[1], 16)];
    screen.style.setProperty('--prompt-bg', bg);
    screen.style.setProperty('--prompt-fg', fg);
  }

  try {
    const saved = localStorage.getItem(COLOR_KEY);
    if (saved && /^[0-9a-f]{2}$/i.test(saved) && saved[0].toLowerCase() !== saved[1].toLowerCase()) applyColor(saved);
  } catch {
    /* default colours */
  }

  // ---------- Things on the "disk" ----------

  // Windows you can open by name, with a DOS-style file name for DIR.
  const PROGRAMS = {
    about: { file: 'ABOUT   EXE', win: 'about', desc: 'About Me' },
    repos: { file: 'REPOS      ', win: 'welcome', target: 'repos', desc: 'My GitHub repos', dir: true },
    guestbook: { file: 'GUESTBK EXE', win: 'guestbook', desc: 'Sign the guestbook' },
    music: { file: 'MEDIA   EXE', win: 'music', desc: 'Media Player' },
    display: { file: 'DISPLAY CPL', win: 'display', desc: 'Wallpaper and screen saver' },
    welcome: { file: 'WELCOME TXT', win: 'welcome', desc: 'The Welcome window' },
  };
  const ALIASES = {
    settings: 'display', properties: 'display', player: 'music', media: 'music', mediaplayer: 'music',
    'about.exe': 'about', 'guestbk.exe': 'guestbook', 'guestbk': 'guestbook', 'media.exe': 'music',
    'display.cpl': 'display', 'welcome.txt': 'welcome', 'aboutme': 'about',
  };

  function program(name) {
    const key = String(name || '').toLowerCase().replace(/^c:\\(marcleon\\)?/, '');
    return PROGRAMS[key] || PROGRAMS[ALIASES[key]] || null;
  }

  function run(p) {
    if (api.open) api.open(p.win, p.target);
  }

  // ---------- Commands ----------

  const COMMANDS = {
    help: {
      about: 'Lists the commands',
      run() {
        print('Commands:');
        for (const [name, c] of Object.entries(COMMANDS)) {
          if (!c.hidden) print(`  ${name.toUpperCase().padEnd(10)}${c.about}`);
        }
        print('\u00a0');
        print('Tip: type a program name from DIR to open it, use \u2191 \u2193 for old commands and Tab to complete.');
      },
    },
    about: {
      about: 'Who is marcleon?',
      run() {
        const bio = document.querySelector('.profile-bio');
        print('marcleon');
        print(bio ? bio.textContent.trim() : 'just some guy on the internet.');
        print('Type LINKS to find me elsewhere, or START ABOUT for the About Me window.');
      },
    },
    dir: {
      about: 'Lists the files here',
      run(args = []) {
        const today = new Date();
        const date = today.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: '2-digit' });
        print(' Volume in drive C is MARCLEON');
        print(' Directory of C:\\MARCLEON');
        print('\u00a0');
        let files = 0;
        let dirs = 0;
        for (const p of Object.values(PROGRAMS)) {
          // A made-up but steady file size for each program.
          const size = [...p.desc].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 90000, 7) + 2048;
          print(`${p.file}  ${p.dir ? '<DIR>   ' : size.toLocaleString('en-US').padStart(8)}  ${date}  ${p.desc}`);
          if (p.dir) dirs += 1;
          else files += 1;
        }
        // DIR /A also shows hidden files.
        if (args.some((a) => a.toLowerCase() === '/a')) {
          print(`SECRET  TXT       420  ${date}  (hidden) Type TYPE SECRET.TXT`);
          files += 1;
        }
        print(`${String(files).padStart(9)} file(s)`);
        print(`${String(dirs).padStart(9)} dir(s)     420,069 bytes free`);
      },
    },
    start: {
      about: 'Opens a program, e.g. START MUSIC',
      run(args) {
        if (!args[0]) return print('Which one? Try START ABOUT, START REPOS, START GUESTBOOK, START MUSIC or START DISPLAY.');
        const p = program(args[0]);
        if (!p) return print(`Cannot find '${args[0]}'. Type DIR to see what's here.`);
        run(p);
        print(`Starting ${p.desc}...`);
      },
    },
    repos: {
      about: 'Lists my GitHub repos',
      run() {
        const rows = [...document.querySelectorAll('.repos tbody tr:not(.repos-message)')];
        if (!rows.length) {
          print("The repo list isn't loaded yet. ", link('Open it on GitHub', 'https://github.com/marcleon07?tab=repositories'));
          return;
        }
        for (const tr of rows) {
          const a = tr.querySelector('a');
          const desc = tr.children[1] ? tr.children[1].textContent.trim() : '';
          print(link(a.textContent.trim(), a.href), desc && desc !== 'No description' ? `  ${desc}` : '');
        }
        print(`${rows.length} repo(s). START REPOS opens the list.`);
      },
    },
    links: {
      about: 'Where to find me online',
      run() {
        document.querySelectorAll('#about .link-list a').forEach((a) => {
          print(`  ${a.textContent.trim().padEnd(9)} `, link(a.href.replace(/^https?:\/\/(www\.)?/, ''), a.href));
        });
      },
    },
    wallpaper: {
      about: 'WALLPAPER [NEXT | LIST | NONE | RANDOM | name]',
      run(args) {
        if (!wp) return print('Wallpapers are not available.');
        const list = wp.list();
        const arg = args.join(' ').toLowerCase();
        if (arg === 'list') {
          const cur = wp.current();
          list.forEach((w) => print(`  ${cur && cur.file === w.file ? '*' : ' '} ${w.name}`));
          if (!list.length) print('No wallpapers in assets/wallpapers/ yet.');
          return;
        }
        if (arg === 'none' || arg === 'off') {
          wp.choose('none');
          return print('Wallpaper off. Just the background colour now.');
        }
        if (arg === 'random') {
          wp.choose('random');
          return print(`Random every visit. Now showing: ${wp.current() ? wp.current().name : '(none)'}`);
        }
        if (arg && arg !== 'next') {
          const match = list.find((w) => w.name.toLowerCase() === arg || w.file.toLowerCase() === arg)
            || list.find((w) => w.name.toLowerCase().startsWith(arg));
          if (!match) return print(`No wallpaper called '${args.join(' ')}'. Try WALLPAPER LIST.`);
          wp.choose(match.file);
          return print(`Wallpaper set to ${match.name}.`);
        }
        if (list.length < 2 && wp.current()) return print('There is only one wallpaper.');
        const w = wp.shuffle();
        print(w ? `Wallpaper: ${w.name}` : 'No wallpapers in assets/wallpapers/ yet.');
      },
    },
    theme: {
      about: 'THEME [CLASSIC|MIDNIGHT|PLATINUM|OLIVE]',
      run(args) {
        const t = window.marcleonTheme;
        if (!t) return print('Themes are not available.');
        const arg = (args[0] || '').toLowerCase();
        const alias = {
          classic: 'classic', '98': 'classic', win98: 'classic',
          midnight: 'midnight', dark: 'midnight', night: 'midnight',
          platinum: 'platinum', mac: 'platinum', os9: 'platinum', macos: 'platinum',
          olive: 'vgui', vgui: 'vgui', vgui2: 'vgui', steam: 'vgui',
        };
        if (!arg) {
          const cur = t.get();
          t.list().forEach(([id, name]) => print(`  ${id === cur ? '*' : ' '} ${name}`));
          return print('Usage: THEME CLASSIC, THEME MIDNIGHT, THEME PLATINUM or THEME OLIVE');
        }
        if (!alias[arg]) return print(`No theme called '${args[0]}'. Type THEME to see them.`);
        const set = t.set(alias[arg]);
        const name = (t.list().find(([id]) => id === set) || [])[1];
        print(`Theme set to ${name}.`);
      },
    },
    color: {
      about: 'COLOR 0A sets background + text colour',
      run(args) {
        const code = (args[0] || '').toLowerCase();
        if (!code) {
          screen.style.removeProperty('--prompt-bg');
          screen.style.removeProperty('--prompt-fg');
          try { localStorage.removeItem(COLOR_KEY); } catch { /* fine */ }
          return;
        }
        const full = code.length === 1 ? `0${code}` : code;
        if (!/^[0-9a-f]{2}$/.test(full)) {
          print('Usage: COLOR [bg][fg], e.g. COLOR 0A (green on black), COLOR 1F (white on blue).');
          print('0 Black  1 Blue   2 Green  3 Aqua   4 Red    5 Purple  6 Yellow  7 White');
          print('8 Gray   9 L.Blue A L.Green B L.Aqua C L.Red  D L.Purple E L.Yellow F Bright White');
          return;
        }
        if (full[0] === full[1]) return print('Background and text can\'t be the same colour.');
        applyColor(full);
        try { localStorage.setItem(COLOR_KEY, full); } catch { /* not remembered */ }
      },
    },
    echo: {
      about: 'Prints some text',
      run(args, raw) { print(raw || '\u00a0'); },
    },
    date: {
      about: 'Shows today\'s date',
      run() { print(`The current date is: ${new Date().toLocaleDateString([], { weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit' })}`); },
    },
    time: {
      about: 'Shows the time',
      run() { print(`The current time is: ${new Date().toLocaleTimeString()}`); },
    },
    ver: {
      about: 'Shows the version',
      run() { print('marcleon-DOS Version 4.20'); },
    },
    whoami: {
      about: 'Who are you?',
      run() { print('guest (thanks for visiting!)'); },
    },
    history: {
      about: 'Shows the commands you typed',
      run() {
        if (!history.length) return print('Nothing yet.');
        history.forEach((h, i) => print(`${String(i + 1).padStart(3)}  ${h}`));
      },
    },
    cls: {
      about: 'Clears the screen',
      run() { output.replaceChildren(); },
    },
    exit: {
      about: 'Closes this window',
      run() { if (api.close) api.close('prompt'); },
    },
    shutdown: {
      about: 'Turns the computer off',
      run() { if (api.shutdown) api.shutdown(); },
    },

    // Hidden extras
    clear: { hidden: true, run() { COMMANDS.cls.run(); } },
    ls: { hidden: true, run() { COMMANDS.dir.run(); } },
    open: { hidden: true, run(args) { COMMANDS.start.run(args); } },
    cd: { hidden: true, run(args) { print(args[0] ? 'There is only one folder on this disk. It\'s a small disk.' : 'C:\\MARCLEON'); } },
    sudo: { hidden: true, run() { print('Nice try. You are not the boss of this computer.'); } },
    rm: { hidden: true, run() { print('Access denied. My files are staying right here.'); } },
    format: { hidden: true, run() { print('Formatting C: ...'); setTimeout(() => { print('Just kidding.'); scrollDown(); }, 900); } },
    hello: { hidden: true, run() { print('hey :)'); } },
    hi: { hidden: true, run() { print('hey :)'); } },
    coffee: { hidden: true, run() { print('Error 418: this computer is a teapot.'); } },
    win: { hidden: true, run() { print('You are already in it.'); } },

    // Easter eggs (js/secrets.js). Hints for visitors: DIR /A, then TYPE SECRET.TXT.
    type: {
      hidden: true,
      run(args) {
        const file = (args[0] || '').toLowerCase();
        if (!file) return print('Required parameter missing');
        if (file === 'secret.txt' || file === 'secret') {
          return lines([
            'SECRET.TXT',
            '----------',
            'you found the hidden file. nice.',
            '',
            'things to try:',
            '  CRASH      ...what could go wrong?',
            '  MATRIX     follow the white rabbit',
            '  PARTY      woo',
            '  HACK       totally real hacking',
            '  FORTUNE    ask the computer',
            '',
            'and outside this window:',
            '  * poke my profile picture. a lot.',
            '  * \u2191 \u2191 \u2193 \u2193 \u2190 \u2192 \u2190 \u2192 B A',
          ].join('\n'));
        }
        const p = program(file);
        if (p) return print(`${p.file.replace(/\s+/, '.').replace(/\s+$/, '')} is a program, not a text file. Type its name to open it.`);
        print('File not found');
      },
    },
    crash: { hidden: true, run() { secret('crash', 'Something went wrong. Which is the opposite of what was supposed to happen.'); } },
    bsod: { hidden: true, run() { COMMANDS.crash.run(); } },
    matrix: { hidden: true, run() { secret('matrix', 'There is no spoon.'); } },
    party: { hidden: true, run() { secret('party', 'Woo!'); } },
    hack: {
      hidden: true,
      run() {
        const steps = [
          'Connecting to the mainframe...',
          'Bypassing the firewall... [##########] 100%',
          'Downloading more RAM... done (4 MB)',
          'Decrypting the password... "password123"',
          'ACCESS GRANTED.',
          'Just kidding. This is your own computer. Please don\'t hack it.',
        ];
        steps.forEach((text, i) => setTimeout(() => { print(text); scrollDown(); }, 450 * (i + 1)));
      },
    },
    fortune: {
      hidden: true,
      run() {
        const FORTUNES = [
          'You will find a bug. It will be a feature.',
          'A wallpaper change is in your future. Type WALLPAPER NEXT.',
          'The guestbook is lonely. Sign it.',
          'Today is a good day to clear your browser cache.',
          'Someone, somewhere, is still using Internet Explorer.',
          'Your next commit will build on the first try.',
          'Save often. Computers can smell fear.',
        ];
        print(FORTUNES[Math.floor(Math.random() * FORTUNES.length)]);
      },
    },
    xyzzy: { hidden: true, run() { print('Nothing happens.'); } },
    secret: { hidden: true, run() { print('What secrets? There are no secrets here. Definitely not. Don\'t try DIR /A.'); } },
    easter: { hidden: true, run() { COMMANDS.secret.run(); } },
  };

  // Runs one of the easter eggs in js/secrets.js, or says something if they aren't there.
  function secret(name, fallback) {
    const s = window.marcleonSecrets;
    if (s && s[name]) s[name]();
    else print(fallback);
  }

  function exec(line) {
    const trimmed = line.trim();
    print(`C:\\MARCLEON>${line}`);
    if (!trimmed) return;

    history.push(trimmed);
    if (history.length > 50) history.shift();
    historyAt = history.length;

    const [first, ...args] = trimmed.split(/\s+/);
    const name = first.toLowerCase();
    const raw = trimmed.slice(first.length).trim();
    if (name === '?' || name === '/?') return COMMANDS.help.run();
    const cmd = Object.prototype.hasOwnProperty.call(COMMANDS, name) ? COMMANDS[name] : null;
    if (cmd) return cmd.run(args, raw);

    // Typing a program's name runs it, like ABOUT.EXE
    const p = program(name);
    if (p) {
      run(p);
      return print(`Starting ${p.desc}...`);
    }
    print('Bad command or file name');
  }

  // ---------- Input ----------

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const line = input.value;
    input.value = '';
    exec(line);
    print('\u00a0');
    scrollDown();
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' && history.length) {
      e.preventDefault();
      historyAt = Math.max(0, historyAt - 1);
      input.value = history[historyAt];
    } else if (e.key === 'ArrowDown' && history.length) {
      e.preventDefault();
      historyAt = Math.min(history.length, historyAt + 1);
      input.value = history[historyAt] || '';
    } else if (e.key === 'Tab' && input.value.trim() && !input.value.includes(' ')) {
      const typed = input.value.trim().toLowerCase();
      const names = Object.keys(COMMANDS).filter((n) => !COMMANDS[n].hidden).concat(Object.keys(PROGRAMS));
      const hits = [...new Set(names.filter((n) => n.startsWith(typed)))];
      if (hits.length === 1) {
        e.preventDefault();
        input.value = hits[0] + ' ';
      } else if (hits.length > 1) {
        e.preventDefault();
        print(hits.join('  '));
        scrollDown();
      }
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      output.replaceChildren();
    }
  });

  // Clicking anywhere on the black screen puts the cursor in the input (unless you're selecting text).
  screen.addEventListener('click', (e) => {
    if (e.target.closest('a')) return;
    const sel = window.getSelection();
    if (sel && String(sel).length) return;
    input.focus({ preventScroll: true });
  });

  function banner() {
    lines('marcleon-DOS Version 4.20\n(C) Copyright marcleon 1998-2026.\n\nType HELP for a list of commands.\n');
  }

  win.addEventListener('win:open', () => {
    if (!started) {
      started = true;
      banner();
    }
    // Don't pop up the on-screen keyboard on phones just because the window opened.
    if (!coarse.matches) setTimeout(() => input.focus({ preventScroll: true }), 0);
    scrollDown();
  });
  if (!win.hidden) {
    started = true;
    banner();
  }
})();
