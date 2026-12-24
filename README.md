# Ripworks

An incremental game about ripping card packs. **Play it: https://thunderbyrd25.github.io/ripworks/**

Found a bug, or got bored somewhere? Open an issue. To run it yourself, open `index.html` in a browser; there is nothing to install.
Card pictures and fonts load from the internet, so you need to be online to see them.

- `data/cards.js`: the card pool, with real prices. Refresh with `python tools/build_cards.py`. Saves keep working, because they store card ids.
- `engine.js`: rules and economy. The upgrade tree, odds and seasons are tables at the top, and `TUNE` holds the pacing knobs.
- `ui.js`, `style.css`: the page.
- `archive/factory-v1/`: the first version, where you placed machines on a grid. It still runs, with its own save.
- Tests: `node --test tests/engine.test.cjs`, `node tests/page.cjs <output folder>` (needs Chrome), `node tests/balance.cjs <hours> <tickets before rotating>` (a bot that shows pacing).

Prices: TCGplayer market prices through tcgcsv.com, and Card Rush for Duel Masters, at a rough 150 yen to the dollar.
