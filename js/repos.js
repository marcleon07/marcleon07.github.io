// marcleon — fills the Repos table with public repositories from the GitHub API.
// Without JavaScript (or if GitHub can't be reached) the table shows a link to GitHub instead.
(() => {
  'use strict';

  const panel = document.querySelector('.repos[data-github-user]');
  if (!panel) return;

  const user = panel.dataset.githubUser;
  const tbody = panel.querySelector('tbody');
  const count = document.querySelector('.repos-count');
  const profileUrl = `https://github.com/${encodeURIComponent(user)}?tab=repositories`;
  const cacheKey = `repos:${user}`;
  const cacheMinutes = 30;
  // Repos listed in data-hide (comma-separated, any case) are left out of the table.
  const hidden = new Set(
    (panel.dataset.hide || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
  );

  function message(text, withLink) {
    tbody.replaceChildren();
    const tr = document.createElement('tr');
    tr.className = 'repos-message';
    const td = document.createElement('td');
    td.colSpan = 4;
    td.append(text);
    if (withLink) {
      td.append(' ');
      const a = document.createElement('a');
      a.href = profileUrl;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = 'See them on GitHub.';
      td.append(a);
    }
    tr.append(td);
    tbody.append(tr);
  }

  function cell(content, className) {
    const td = document.createElement('td');
    if (className) td.className = className;
    td.append(content);
    return td;
  }

  function render(allRepos) {
    const repos = allRepos.filter((r) => !hidden.has(String(r.name).toLowerCase()));
    tbody.replaceChildren();
    if (!repos.length) {
      message('No public repositories yet.', true);
      if (count) count.textContent = '0 object(s)';
      return;
    }

    for (const repo of repos) {
      const tr = document.createElement('tr');

      const link = document.createElement('a');
      // Only ever link to github.com, whatever the API returns.
      link.href = /^https:\/\/github\.com\//.test(repo.url) ? repo.url : profileUrl;
      link.target = '_blank';
      link.rel = 'noopener';
      const icon = document.createElement('img');
      icon.src = 'assets/icons/folder.svg';
      icon.alt = '';
      icon.width = 16;
      icon.height = 16;
      link.append(icon, repo.name);

      let desc;
      if (repo.description) desc = repo.description;
      else {
        desc = document.createElement('span');
        desc.className = 'empty';
        desc.textContent = 'No description';
      }

      const date = new Date(repo.pushed);
      const dateText = isNaN(date) ? '' : date.toLocaleDateString();

      tr.append(
        cell(link),
        cell(desc),
        cell(repo.language || '', 'col-lang'),
        cell(dateText, 'col-date'),
      );
      tbody.append(tr);
    }
    if (count) count.textContent = `${repos.length} object(s)`;
  }

  function readCache() {
    try {
      const raw = sessionStorage.getItem(cacheKey);
      if (!raw) return null;
      const { at, repos } = JSON.parse(raw);
      return Date.now() - at < cacheMinutes * 60000 ? repos : null;
    } catch {
      return null;
    }
  }

  function writeCache(repos) {
    try {
      sessionStorage.setItem(cacheKey, JSON.stringify({ at: Date.now(), repos }));
    } catch {
      /* storage unavailable: fine, we just fetch again next time */
    }
  }

  async function load() {
    const cached = readCache();
    if (cached) return render(cached);

    message('Loading repositories...');
    if (count) count.textContent = 'Loading...';

    try {
      const res = await fetch(
        `https://api.github.com/users/${encodeURIComponent(user)}/repos?per_page=100&sort=pushed`,
        { headers: { Accept: 'application/vnd.github+json' } },
      );
      if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
      const data = await res.json();

      const repos = data
        .filter((r) => !r.fork)
        .sort((a, b) => new Date(b.pushed_at) - new Date(a.pushed_at))
        .map((r) => ({
          name: r.name,
          url: r.html_url,
          description: r.description,
          language: r.language,
          pushed: r.pushed_at,
        }));

      writeCache(repos);
      render(repos);
    } catch (err) {
      console.warn('Could not load repos:', err);
      message("Couldn't load the list right now.", true);
      if (count) count.textContent = '';
    }
  }

  load();
})();
