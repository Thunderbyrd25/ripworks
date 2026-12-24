# Ripworks

An incremental game about ripping card packs. Start one card game with its newest set, then work back through every set it ever printed: run the shop, deal with the distributor, win promos at tournaments and fill the binder. **Play it: https://thunderbyrd25.github.io/ripworks/**

Found a bug, or got bored somewhere? Open an issue. To run it yourself, open `index.html` in a browser; there is nothing to install.
Card pictures and fonts load from the internet, so you need to be online to see them.

- `data/sets.js`: every set, with its tier (0 On shelves to 5 Legendary) and kind (0 booster, 1 mini set, 2 tournament promos).
- `data/cards/<game>.js`: the cards of one game, with real prices. The page loads a game's file when you license it.
- To refresh prices, run `python tools/fetch_sets.py` (slow, because it is polite to the price sites; it can be stopped and resumed), then `python tools/build_cards.py`. The second script also decides tiers and kinds, by age and price. Saves keep working, because they store card ids.
- `engine.js`: rules and economy. The upgrade tree, odds and seasons are tables at the top, and `TUNE` holds the pacing knobs.
- `help.js`: the tips that appear as things unlock, and the Help page.
- `ui.js`, `style.css`: the page.
- `archive/factory-v1/`: the first version, where you placed machines on a grid. It still runs, with its own save and card list.
- Tests: `node --test tests/engine.test.cjs`, `node tests/page.cjs <output folder>` (needs Chrome), `node tests/balance.cjs <hours> <tickets before rotating> <first game, 0 to 14>` (a bot that shows pacing).

Prices: TCGplayer market prices through tcgcsv.com, PriceCharting for a dozen famous Pokémon cards, and Card Rush for Duel Masters, at a rough 150 yen to the dollar. Cards that hardly ever sell get an estimate, and say so in the game. Every card with a price or an offer is in. Duel Masters only has what the shop had in stock.
