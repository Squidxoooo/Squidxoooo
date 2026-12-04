# Prithvi’s portfolio

A small, buildless personal site about applied AI and machine learning. The Earth rotates in a canvas made of monospace glyphs. Hover, focus, or tap the underlined words to explore the projects, résumé, and contact details. The globe also supports dragging and the left and right arrow keys.

## Run locally

From this folder, run `python3 -m http.server 3000 --directory dist` and open `http://localhost:3000`. Any static host can serve the contents of `dist/`.

## Make changes

- Edit the introduction, project links, and contacts in `dist/index.html`.
- Edit the résumé in `dist/resume.html`. To update its downloadable copy, print the page to PDF with browser headers and footers disabled and replace `dist/assets/prithvi-resume.pdf`.
- Change the colors, spacing, typography, and mobile layout in `dist/style.css`. The art palettes and ASCII drawings live in `dist/globe.js`.
- Theme and motion preferences stay in the visitor’s browser. Sound starts muted and can be enabled for soft interaction tones.
- The repository stores the editable source. To release changes, deploy the updated `dist/` folder to the configured host.

## Credits

The conversational navigation was inspired by [Shriram Dhumal](https://5hriram.com/) and [rex](https://rex.wf/). The globe, starfield, and interaction illustrations were created for this portfolio. The globe uses the public-domain [Natural Earth 1:110m land dataset](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/).

Instrument Serif and IBM Plex Mono are bundled locally under the SIL Open Font License. License texts are in `licenses/`.
