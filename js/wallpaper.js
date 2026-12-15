// marcleon — wallpaper: a background colour, plus an image from assets/wallpapers/.
// Loaded in <head> (not deferred) so the wallpaper is there before the first paint.
// By default every visit gets a random image from assets/wallpapers/list.js;
// a visitor can pick a fixed one (or none) in Display Properties.
(function () {
  'use strict';

  var FOLDER = 'assets/wallpapers/';
  var COLOR_KEY = 'marcleon:wallpaper'; // background colour, e.g. "#008080"
  var IMAGE_KEY = 'marcleon:wallpaper-image'; // "random", "none" or a file name
  var LAST_KEY = 'marcleon:wallpaper-last'; // last random pick, so the next visit gets a different one
  var root = document.documentElement;

  function get(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  function set(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* not remembered */ }
  }

  // Normalise the list: plain strings or { file, name, tile } objects.
  var list = [];
  (window.MARCLEON_WALLPAPERS || []).forEach(function (item) {
    var entry = typeof item === 'string' ? { file: item } : item;
    if (!entry || typeof entry.file !== 'string' || !entry.file) return;
    var name = entry.name || entry.file
      .replace(/\.[a-z0-9]+$/i, '')
      .replace(/[-_]+/g, ' ')
      .replace(/\b\w/g, function (c) { return c.toUpperCase(); });
    list.push({ file: entry.file, name: String(name), tile: !!entry.tile });
  });

  function find(file) {
    for (var i = 0; i < list.length; i++) if (list[i].file === file) return list[i];
    return null;
  }

  // Absolute address: a relative url() inside a CSS variable would be read relative to css/site.css.
  function cssUrl(file) {
    var href;
    try { href = new URL(FOLDER + file, document.baseURI).href; } catch (e) { href = encodeURI(FOLDER + file); }
    return 'url("' + href.replace(/["\\\n]/g, '\\$&') + '")';
  }

  var current = null; // the image picked now, or null
  var pending = 0;

  // Changing pictures keeps the old one up until the new one has downloaded, so the desktop
  // never flashes the plain background colour in between (which looks like "(None)").
  function show(entry, now) {
    current = entry;
    var request = ++pending;
    if (!entry || now || !root.classList.contains('has-wallpaper')) return apply(entry);
    var img = new Image();
    img.onload = img.onerror = function () {
      if (request === pending) apply(entry);
    };
    img.src = FOLDER + entry.file;
  }

  function apply(entry) {
    root.classList.toggle('has-wallpaper', !!entry);
    if (entry) {
      root.style.setProperty('--wallpaper', cssUrl(entry.file));
      root.style.setProperty('--wallpaper-size', entry.tile ? 'auto' : 'cover');
      root.style.setProperty('--wallpaper-repeat', entry.tile ? 'repeat' : 'no-repeat');
    } else {
      root.style.removeProperty('--wallpaper');
      root.style.removeProperty('--wallpaper-size');
      root.style.removeProperty('--wallpaper-repeat');
    }
    // Lets Display Properties keep its controls in step when something else changes it.
    try { window.dispatchEvent(new Event('marcleon:wallpaper')); } catch (e) { /* very old browser */ }
  }

  function randomPick() {
    if (!list.length) return null;
    var last = get(LAST_KEY);
    var choices = list.length > 1 ? list.filter(function (w) { return w.file !== last; }) : list;
    var pick = choices[Math.floor(Math.random() * choices.length)];
    set(LAST_KEY, pick.file);
    return pick;
  }

  function setting() {
    var s = get(IMAGE_KEY) || 'random';
    return s === 'random' || s === 'none' || find(s) ? s : 'random';
  }

  // ---- On load ----
  var color = get(COLOR_KEY);
  if (color && /^#[0-9a-f]{6}$/i.test(color)) root.style.setProperty('--desktop', color);

  var s = setting();
  show(s === 'random' ? randomPick() : s === 'none' ? null : find(s), true);

  // ---- For Display Properties and the Command Prompt ----
  window.marcleonWallpaper = {
    list: function () { return list.slice(); },
    current: function () { return current; },
    setting: setting,
    url: function (entry) { return entry ? cssUrl(entry.file) : 'none'; },
    // "random" shows a new random image now; "none" or a file name sticks.
    choose: function (value) {
      if (value !== 'random' && value !== 'none' && !find(value)) return false;
      set(IMAGE_KEY, value);
      show(value === 'random' ? randomPick() : value === 'none' ? null : find(value));
      return true;
    },
    shuffle: function () {
      set(IMAGE_KEY, 'random');
      show(randomPick());
      return current;
    },
    setColor: function (c) {
      root.style.setProperty('--desktop', c);
      set(COLOR_KEY, c);
    },
  };
})();
