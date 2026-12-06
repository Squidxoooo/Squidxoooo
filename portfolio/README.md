# Prithvi’s portfolio

A personal site about applied AI and machine learning. On the first visit in a tab, the intro appears in short phrases while a band of monospace glyphs settles onto the rotating Earth. Returning visitors see the settled scene. Hover or focus the words to preview their artwork. Clicking or tapping a word follows its link directly. Switching words rearranges the grains, and the résumé notebook inks itself while open. The motion control and system reduced-motion preference also apply to these effects. The globe completes a rotation every 32 seconds and also supports dragging and the left and right arrow keys.

[Open the public portfolio](https://prithviorbits.pages.dev/)

## Run locally

With Node 22.13 or newer, run `npm run dev` from this folder and open `http://localhost:3000`. The local server uses an in-memory SQLite database and the same request handler as the hosted portfolio. Local sessions can share a nearby city using the optional location control.

## Make changes

- Edit the introduction, project links, and contacts in `dist/index.html`.
- Edit the résumé in `dist/resume.html`. To update its downloadable copy, print the page to PDF with browser headers and footers disabled and replace `dist/assets/prithvi-resume.pdf`.
- Change the colors, spacing, typography, and mobile layout in `dist/style.css`. The art palettes and ASCII drawings live in `dist/globe.js`.
- Theme and motion preferences stay in the visitor’s browser. Sound starts off. One press plays the local AAC soundtrack. A second press stops it and resets playback. The player expects a web-compatible AAC file in an M4A container at `dist/assets/solar-eclipse.m4a`. The private review deployment includes the supplied recording. For a public deployment, place a track you have permission to distribute at that path before building.
- Edit the star cluster in `dist/sky.js`. The fractional positions at the top set its brightest stars. Faint shooting stars overlap in time and launch from different lanes across the available sky above the introduction. Hovering the cluster brightens the nearest stars.
- The visit panel counts visible sessions with a heartbeat in the past two minutes. The server prefers the host’s approximate city. When the host omits the city, the browser requests its own network estimate from DB-IP over HTTPS. DB-IP receives the visitor’s connection IP. The app uses the most specific location available from the lookup: city, region or country. A broader result is labeled as such, and a conflicting country estimate cannot replace the country reported by the host. If DB-IP is unavailable, the browser reads the country from the same-site Cloudflare trace. Only the country code is retained from that response. City and region estimates stay in the tab for one hour. Country-only and unavailable estimates are retried after two minutes while the page is active. Hiding the location disables further lookups in that browser. The panel lists the three latest shared places by arrival time and marks the current session when it appears. A heartbeat updates the live count without moving an earlier arrival to the top. Personal controls and the location source are under **Your location**. The panel opens above the footer rule. On narrower screens the stage makes room for the card. Visitors can replace any IP estimate using **Use device location** or **Set city**. Device lookup uses browser permission and a local city catalog. It sends only the catalog index and accepts a city within 25 km when the device reports accuracy within 15 km. After the visitor chooses device location, a new tab can check it again if browser permission is still granted. Manual selection sends a city and a two-letter country code for this tab. Visitors can hide their location at any time. The panel shows the past day, and each heartbeat prunes older rows.
- Run `npm run build` before publishing. The script bundles the frontend into `dist/server/index.js` and copies the D1 migration into `dist/.openai/drizzle/`. Worker source lives in `worker/site.mjs`.

- **Leave a line** in the visitor panel accepts a public note of up to 160 characters and an optional name. It displays the three latest entries. A separate browser identifier limits posting to once per ten minutes. A visitor can include their current shared place or uncheck it before posting. Hidden locations are omitted. The signed line keeps the place shown when it was posted. To remove a note, locate its row in the Cloudflare D1 console under `prithviorbits-visits` → `guest_lines` and delete that row by ID.

## Publish to Cloudflare Pages

The Pages build serves the portfolio and soundtrack as static assets and runs Functions for the visitor and guestbook APIs. GitHub holds the editable source. The soundtrack is supplied as a local build input.

1. Inside `portfolio/`, run `npx wrangler@4 login`. Create a database with `npx wrangler@4 d1 create prithviorbits-visits`.
2. Copy `wrangler.pages.example.jsonc` to `wrangler.jsonc` and fill in the returned database ID. Run `npx wrangler@4 d1 migrations apply DB --remote`.
3. Create the Pages project once using `npx wrangler@4 pages project create prithviorbits --production-branch main`. If the name is taken, use the available project name in the configuration and commands.
4. Include the chosen soundtrack at `dist/assets/solar-eclipse.m4a`. For each release, run `npm run build:pages` and then `npx wrangler@4 pages deploy pages-dist --project-name prithviorbits --branch main`. Wrangler prints the deployment address. The project keeps the same production address across releases.

## Free public hosting with Cloudflare Workers

The Worker and its D1 database can run on Cloudflare’s free tier. Cloudflare supplies the `workers.dev` address. Personal domain registration is separate. A free Worker address takes the form `<worker>.<account-subdomain>.workers.dev`. For example, set your Worker name to `orbit` and choose `prithvibuilds` as your account subdomain in **Workers & Pages** to get `orbit.prithvibuilds.workers.dev`, subject to availability.

1. From the `portfolio/` folder, run `npx wrangler@4 login`, then `npx wrangler@4 d1 create prithvi-visits`.
2. Copy `wrangler.example.jsonc` to `wrangler.jsonc` and insert the returned database ID. Choose your Worker name in the same file.
3. Run `npm run build`, then `npx wrangler@4 d1 migrations apply DB --remote` and `npx wrangler@4 deploy`. The CLI prints the public URL.
4. For future deployments from GitHub, connect the repository under Workers Builds in Cloudflare, set the root to `portfolio`, and use `npm run build` as the build command. Include your configured `wrangler.jsonc` and any audio cleared for public distribution in the build inputs.

[Workers Free](https://developers.cloudflare.com/workers/platform/pricing/) · [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) · [Workers GitHub integration](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/)

## Credits

The conversational navigation was inspired by [Shriram Dhumal](https://5hriram.com/) and [rex](https://rex.wf/). The globe, starfield, and interaction illustrations were created for this portfolio. The globe uses the public-domain [Natural Earth 1:110m land dataset](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/).

The optional nearby-city lookup uses the public-domain [Natural Earth populated places dataset](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/).

Instrument Serif and IBM Plex Mono are bundled locally under the SIL Open Font License. License texts are in `licenses/`.
