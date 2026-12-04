# Prithvi’s portfolio

A personal site about applied AI and machine learning. The Earth rotates in a canvas made of monospace glyphs. Hover, focus, or tap the underlined words to explore the projects, résumé, and contact details. Switching words rearranges the grains, and the résumé notebook inks itself while open. The motion control and system reduced-motion preference also apply to these effects. The globe completes a rotation every 32 seconds and also supports dragging and the left and right arrow keys.

## Run locally

With Node 22.13 or newer, run `npm run dev` from this folder and open `http://localhost:3000`. The local server uses an in-memory SQLite database and the same request handler as the hosted portfolio. Local sessions can share a nearby city using the optional location control.

## Make changes

- Edit the introduction, project links, and contacts in `dist/index.html`.
- Edit the résumé in `dist/resume.html`. To update its downloadable copy, print the page to PDF with browser headers and footers disabled and replace `dist/assets/prithvi-resume.pdf`.
- Change the colors, spacing, typography, and mobile layout in `dist/style.css`. The art palettes and ASCII drawings live in `dist/globe.js`.
- Theme and motion preferences stay in the visitor’s browser. Sound starts off. One press plays the local AAC soundtrack. A second press stops it and resets playback. The player expects a web-compatible AAC file in an M4A container at `dist/assets/solar-eclipse.m4a`. The private review deployment includes the supplied recording. For a public deployment, place a track you have permission to distribute at that path before building.
- Edit the star cluster in `dist/sky.js`. The fractional positions at the top set its brightest stars.
- The visit panel counts visible sessions with a heartbeat in the past two minutes. The server prefers the host’s approximate city. When the host omits the city, the browser requests its own network estimate from DB-IP over HTTPS. DB-IP receives the visitor’s connection IP. The app retains only city and country from that lookup, caches the estimate in the tab for one hour, and omits unavailable locations from the list. Hiding the location disables further lookups in that browser. If a visitor chooses to share a nearby city, the browser finds it locally and sends its catalog index. Visitors can also hide their location. The panel shows the past day, and each heartbeat prunes older rows.
- Run `npm run build` before publishing. The script bundles the frontend into `dist/server/index.js` and copies the D1 migration into `dist/.openai/drizzle/`. Worker source lives in `worker/site.mjs`.

## Free public hosting with Cloudflare Workers

The Worker and its D1 database can run on Cloudflare’s free tier. Cloudflare supplies the `workers.dev` address. Personal domain registration is separate.

1. From the `portfolio/` folder, run `npx wrangler@4 login`, then `npx wrangler@4 d1 create prithvi-visits`.
2. Copy `wrangler.example.jsonc` to `wrangler.jsonc` and insert the returned database ID. Choose your Worker name in the same file.
3. Run `npm run build`, then `npx wrangler@4 d1 migrations apply DB --remote` and `npx wrangler@4 deploy`. The CLI prints the public URL.
4. For future deployments from GitHub, connect the repository under Workers Builds in Cloudflare, set the root to `portfolio`, and use `npm run build` as the build command. Include your configured `wrangler.jsonc` and any audio cleared for public distribution in the build inputs.

[Workers Free](https://developers.cloudflare.com/workers/platform/pricing/) · [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) · [Workers GitHub integration](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/)

## Credits

The conversational navigation was inspired by [Shriram Dhumal](https://5hriram.com/) and [rex](https://rex.wf/). The globe, starfield, and interaction illustrations were created for this portfolio. The globe uses the public-domain [Natural Earth 1:110m land dataset](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/).

The optional nearby-city lookup uses the public-domain [Natural Earth populated places dataset](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/).

Instrument Serif and IBM Plex Mono are bundled locally under the SIL Open Font License. License texts are in `licenses/`.
