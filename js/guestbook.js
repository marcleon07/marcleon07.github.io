// marcleon — loads the giscus comment box into the Guestbook window.
// giscus stores each comment as a reply in a GitHub Discussion on this repo.
// It only loads the first time the window is opened, so the page stays fast.
(() => {
  'use strict';

  const win = document.getElementById('guestbook');
  const box = win && win.querySelector('.guestbook');
  if (!box) return;

  let loaded = false;

  // giscus colours to match the site theme (see js/fun.js).
  const giscusTheme = () => {
    const ui = document.documentElement.getAttribute('data-ui');
    if (ui === 'vgui') return 'transparent_dark';
    if (ui === 'midnight') return 'dark';
    return 'light';
  };

  window.addEventListener('marcleon:theme', () => {
    const frame = box.querySelector('iframe.giscus-frame');
    if (frame && frame.contentWindow) {
      frame.contentWindow.postMessage({ giscus: { setConfig: { theme: giscusTheme() } } }, 'https://giscus.app');
    }
  });

  function load() {
    if (loaded) return;
    loaded = true;

    const { repo, repoId, category, categoryId } = box.dataset;
    const message = box.querySelector('.guestbook-message');

    if (!repoId || !categoryId) {
      // Not configured yet: keep the link to GitHub and say why.
      message.prepend("The guestbook isn't set up yet. ");
      return;
    }

    message.textContent = 'Loading comments...';

    const s = document.createElement('script');
    s.src = 'https://giscus.app/client.js';
    s.async = true;
    s.crossOrigin = 'anonymous';
    Object.entries({
      'data-repo': repo,
      'data-repo-id': repoId,
      'data-category': category,
      'data-category-id': categoryId,
      'data-mapping': 'specific',
      'data-term': 'Guestbook',
      'data-strict': '1',
      'data-reactions-enabled': '1',
      'data-emit-metadata': '0',
      'data-input-position': 'top',
      'data-theme': giscusTheme(),
      'data-lang': 'en',
    }).forEach(([k, v]) => s.setAttribute(k, v));

    s.addEventListener('error', () => {
      message.textContent = "Couldn't load the guestbook right now. ";
      const a = document.createElement('a');
      a.href = `https://github.com/${repo}/discussions`;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = 'Open it on GitHub.';
      message.append(a);
    });

    // giscus puts its iframe next to the script tag; remove the loading text once it's there.
    new MutationObserver((_, obs) => {
      if (box.querySelector('iframe')) {
        message.remove();
        obs.disconnect();
      }
    }).observe(box, { childList: true, subtree: true });

    box.append(s);
  }

  win.addEventListener('win:open', load);
  // Already open (for example via a #guestbook link, or with the stacked phone layout)?
  if (!win.hidden) load();
})();
