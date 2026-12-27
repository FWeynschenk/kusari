# Kusari

Town builder with real physics, made for phones. Gather goods, house people and link six islands with stone arches. Every arch is designed the way Gaudí did it: hang a chain, add sandbags where the weight will be, and turn it over.

![Kusari](preview.jpg)

Play it at https://flwe.nl/kusari/. Every push to `main` publishes it (`.github/workflows/publish.yml`), without `tools/`, `README.md` and `package.json`.

Static files, no build step. Run with `npm start` and open http://localhost:3012.

| Part | How it works |
| --- | --- |
| Arches | Nine of them. The chain (`src/chain.js`) finds its own shape. Turned over, its links become loose rigid bodies (`src/arch.js`, Rapier) with friction and no glue. Wrong shape, and it falls. |
| Goods | Eight. Workshops throw them into their yard as rigid bodies; swipe to bring them in, or hire carriers. |
| Town | 17 buildings, three levels each. Homes react to what stands near them. |
| Path | 35 steps. Each opens the next building or arch, and nothing can be built before it is opened. |
| Time | A day is five minutes, and every day is a season. Up to four hours away are made up for on return. |

## Files

- `src/data.js` goods, buildings, arches, path (balance lives here)
- `src/layout.js` islands, plots, where arches stand; `src/state.js` the town without graphics
- `src/chain.js`, `src/arch.js`, `src/workshop.js` chain, stones, the workshop screen
- `src/gfx.js` renderer and the one material (broken tiles, roof scales, seasons, night), sea, sky
- `src/geo.js`, `src/models.js` shapes and models, `src/world.js` land, buildings, mist, people, `src/goods.js` loose goods
- `src/audio.js` synthesised sound and music, `src/main.js` camera, touch, panels

## Tools

- `npm test` solves every arch with and without sandbags, then plays the whole town with a bot
- `node tools/touch.mjs <dir> a|b|c` plays with real touches in a phone-sized browser
- `node tools/work.mjs <dir> b2 b3:bad` builds arches and takes pictures, `node tools/town.mjs` a grown town, `tools/studio.html` all models
- `?dev` in the address exposes `window.G`

Libraries in `vendor/`: three.js r180 (MIT), Rapier 0.19.3 (Apache-2.0).
