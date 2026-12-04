# Prithvi’s portfolio

A personal site about applied AI and machine learning. The Earth rotates in a canvas made of monospace glyphs. Hover, focus, or tap the underlined words to explore the projects, résumé, and contact details. Moving a pointer across the artwork pushes its grains into a small ring. Switching words rearranges the grains, and the résumé notebook inks itself while open. The motion control and system reduced-motion preference also apply to these effects. The globe completes a rotation every 32 seconds and also supports dragging and the left and right arrow keys.

## Run locally

With Node 22.13 or newer, run `npm run dev` from this folder and open `http://localhost:3000`. The local server uses an in-memory SQLite database and the same request handler as the hosted portfolio. Local sessions can share a nearby city using the optional location control.

## Make changes

- Edit the introduction, project links, and contacts in `dist/index.html`.
- Edit the résumé in `dist/resume.html`. To update its downloadable copy, print the page to PDF with browser headers and footers disabled and replace `dist/assets/prithvi-resume.pdf`.
- Change the colors, spacing, typography, and mobile layout in `dist/style.css`. The art palettes and ASCII drawings live in `dist/globe.js`.
- Theme and motion preferences stay in the visitor’s browser. Sound starts muted and can be enabled for the official YouTube player for “Solar Eclipse” by Drake and Don Toliver.
- Edit the star cluster in `dist/sky.js`. The fractional positions at the top set its brightest stars.
- The visit panel counts visible sessions with a heartbeat in the past two minutes. The server uses coarse city or country metadata when the host supplies it. If a visitor chooses to share a nearby city, the browser finds it locally and sends its catalog index. Visitors can also hide their location. The panel shows the past day, and each heartbeat prunes older rows.
- Run `npm run build` before publishing. The script bundles the frontend into `dist/server/index.js` and copies the D1 migration into `dist/.openai/drizzle/`. Worker source lives in `worker/site.mjs`.

## Credits

The conversational navigation was inspired by [Shriram Dhumal](https://5hriram.com/) and [rex](https://rex.wf/). The globe, starfield, and interaction illustrations were created for this portfolio. The globe uses the public-domain [Natural Earth 1:110m land dataset](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/).

The optional nearby-city lookup uses the public-domain [Natural Earth populated places dataset](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/).

Instrument Serif and IBM Plex Mono are bundled locally under the SIL Open Font License. License texts are in `licenses/`.
