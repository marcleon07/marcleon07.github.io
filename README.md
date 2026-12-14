# marcleon07.github.io

My homepage, styled like a classic 90s desktop. Live at https://marcleon07.github.io/

- Plain HTML, CSS and JavaScript, no build step
- Window styles from [98.css](https://github.com/jdan/98.css) (MIT, copied into `css/vendor/`)
- The Repos list loads live from the GitHub API (`js/repos.js`)
- The Guestbook uses [giscus](https://giscus.app), backed by this repo's Discussions (`js/guestbook.js`)
- Windows can be dragged and resized; positions and sizes are remembered per browser (`js/desktop.js`)
- Command Prompt: a little fake DOS shell, type `help` (`js/prompt.js`)
- Media Player: a Spotify embed with 90s controls (`js/music.js`)

## Wallpapers

Every visit gets a random wallpaper from `assets/wallpapers/`. To add one, put the image in that folder
and add its file name to `assets/wallpapers/list.js` (a static site can't list a folder by itself).
Visitors can pick a fixed one, or none, in Start → Settings.

## Music

Paste a Spotify playlist, album or track link into `data-spotify="..."` on the `.player` element in
`index.html`. Visitors who aren't logged in to Spotify only hear short previews (Spotify's rule).

## Preview

Open `index.html` in a browser, or run `python3 -m http.server` in this folder and go to http://localhost:8000
(the Guestbook and Media Player work best the http.server way).
