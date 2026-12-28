# Kusari

Town builder with real physics, made for phones. Gather goods, house people and link six islands with stone arches. Every arch is a puzzle: fit broken stones into its plan, then take the scaffold away.

![Kusari](preview.jpg)

Play it at https://flwe.nl/kusari/. Every push to `main` publishes it (`.github/workflows/publish.yml`), without `tools/`, `README.md` and `package.json`.

Static files, no build step. Run with `npm start` and open http://localhost:3012.

| Part | How it works |
| --- | --- |
| Arches | Nine of them, each a plan to fill with cut stones (`src/fit.js`). Exactly one answer each, found by `tools/puzzle.mjs`. Later ones have lanterns to match and stones to turn. Joy +2 without hints. |
| Islands | Six shapes: a heart, a bean, a blossom, a dune, a star and a lotus (`src/layout.js`). Plots, paths, stairs and foam follow the outline. |
| Goods | Eight. Workshops throw them into their yard as rigid bodies (Rapier). They land on the side you can see and hop there when you turn the camera. Swipe to bring them in, or hire carriers. |
| Town | 17 buildings, three levels each. Homes react to what stands near them. |
| Path | 35 steps. Each opens the next building or arch, and nothing can be built before it is opened. |
| Time | A day is five minutes, and every day is a season. Up to four hours away are made up for on return. |

## Files

- `src/data.js` goods, buildings, arches, path (balance lives here)
- `src/layout.js` islands, plots, where arches stand; `src/state.js` the town without graphics
- `src/fit.js`, `src/puzzles.js`, `src/board.js`, `src/workshop.js` the puzzle and its solver, the stones (generated), the plan on screen, the building site
- `src/gfx.js` renderer and the one material (broken tiles, roof scales, seasons, night), sea, sky
- `src/geo.js`, `src/models.js` shapes and models, `src/world.js` land, buildings, mist, people, `src/goods.js` loose goods
- `src/audio.js` synthesised sound and music, `src/main.js` camera, touch, panels

## Tools

- `npm test` solves every plan, checks the islands, then plays the whole town with a bot
- `node tools/puzzle.mjs [b2]` cuts new stones after a plan in `src/data.js` changes
- `node tools/touch.mjs <dir> a|b|c` plays with real touches in a phone-sized browser
- `node tools/work.mjs <dir> b2 b3` solves plans by touch and takes pictures, `node tools/goods.mjs <dir>` checks that goods stay in their yards, `node tools/town.mjs` a grown town, `tools/studio.html` all models
- `?dev` in the address exposes `window.G`

Libraries in `vendor/`: three.js r180 (MIT), Rapier 0.19.3 (Apache-2.0).
