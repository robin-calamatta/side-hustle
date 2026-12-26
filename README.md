# Side Hustle

**Play it: https://playsidehustle.pages.dev** (TV screen: https://playsidehustle.pages.dev/tv)

A party game for 3 to 10 people. The TV runs a silly game show, and every phone has a secret mission.

## Play tonight on your own Wi-Fi (no account)

Needs [Node.js](https://nodejs.org) 22 or newer.

    npm install
    npm run party

Open the address it prints (like `http://192.168.1.20:1002/tv`) on the TV or on a computer plugged into it.
Phones scan the code. They must be on the same Wi-Fi. If they can't connect, allow Node.js through your firewall.

The game uses port **1002**. Windows and current macOS allow that. Linux reserves ports under 1024; run
`sudo sysctl net.ipv4.ip_unprivileged_port_start=1002` first. To use another port, change it in `wrangler.jsonc` and `scripts/party.mjs`.

Installing the app and the in-app scanner need https, so they only work once it's deployed.

## Deploy (Cloudflare Workers free plan)

    npm install
    npx wrangler login
    npm run deploy

It prints your address, like `https://side-hustle.YOURNAME.workers.dev`. Then:

- **Website:** the address itself is the public site, with the download button.
- **TV:** open `/tv` on that address, and press OK or click once to turn the sound on.
- **Phones:** scan the code. Later, open the installed app and use one-tap join, scan or the 4-letter code.

## The public address

`pages/` is a tiny Cloudflare Pages project that gives the game its own `pages.dev` address. It passes everything to the
`side-hustle` Worker, so the Worker must be deployed first. In Cloudflare: Workers & Pages, Create, Pages, import this repo,
root directory `pages`, output directory `public`, no build command.

Port 1002 is only for running it at home; the deployed site uses normal https.

To deploy on every push instead: put this folder in a GitHub repo, then in the Cloudflare dashboard go to
Workers & Pages, create from that repo, and use `npm install` as the build command and `npx wrangler deploy` as the deploy command.

After changing anything, raise `VER` in `public/js/ver.js` and `sh-5` in `public/sw.js`, then deploy again. A game that's under
way keeps its scores and replays the current turn, but it's kinder not to deploy while people are playing.

## TV tips

- Keys: `F` full screen, `M` music, `V` voice. Move the mouse to see buttons.
- The host's voice comes from the computer or TV's own voices. With none, captions still show.
- Older smart-TV browsers can be slow. A laptop over HDMI, or a cast Chrome tab, is the safest option.

## Where things are

| File | What's in it |
| --- | --- |
| `src/content.js` | Every question, case, word and spoken mission. Add lines here. A `*` puts one in the Holiday pack |
| `src/hustles.js` | Missions the game checks by itself, and the Long Cons |
| `src/game.js` | Rules, timing and scoring |
| `src/worker.js` | Rooms and live connections |
| `public/js/tv.js` | The TV show |
| `public/js/phone.js` | The phone app, at `/play` |
| `public/index.html`, `public/js/site.js` | The public website, at `/` |
| `test/sim.mjs` | `npm test` plays 400 full games |
