# Flash Card Flip Lab

Simple animated flash cards that support reusable collections of HTML-capable content (text + images), hint reveal, and keyboard controls.

## Features

- Collection swapping from a dropdown
- Startup chooser lets users start selected collection or resume last session
- Shuffle mode or in-order mode
- US state-capital quiz with four city choices and region filtering
- State cards rotate through three source-linked agriculture facts when flipped
- Face-down card front shows a placeholder/featured image
- Flipping reveals the answer profile on the back
- Desktop side rail keeps clue and hints persistently visible while you flip
- Keyboard controls:
  - `A` previous card
  - `D` next card
  - `Space` flip card
  - `H` reveal next hint
  - `1`, `2`, `3` reveal hint level directly
  - `R` reset hints
  - `S` toggle shuffle

## Sample Data

Includes two starter collections based on Pokemon wiki profile pages:

- Kanto clue cards (`Bulbasaur`, `Charmander`, `Squirtle`, `Pikachu`)
- Legendary birds (`Articuno`, `Zapdos`, `Moltres`)

Profile links are from Bulbapedia. Images use public official artwork URLs.

The state-capital deck covers all 50 states. Its region filter uses the four US Census regions: Northeast, Midwest, South, and West. Its rotating facts use USDA ERS 2025 farm cash-receipt and agricultural export estimates.

## Collection Layout

Collections live under `_collections` so each deck can keep local media nearby:

- `_collections/manifest.json` (folder discovery list)
- `_collections/<collection-folder>/manifest.json` (collection metadata)
- `_collections/<collection-folder>/cards.json` (card data)
- `_collections/index.js` (manifest and card loader)

You can point `imageUrl` to local assets like `./_collections/pokemon-kanto/media/001.png`.

## Run

Serve the workspace with a local web server and open `index.html`.

This project loads collection manifests and card packs with `fetch`, so direct `file://` loading is not supported.

Progress is saved in `localStorage` and can be resumed from the startup panel.

To add a collection:

1. Create a new folder under `_collections/<your-collection-name>/`
2. Add `manifest.json` and `cards.json` in that folder
3. Add the folder name to `_collections/manifest.json`

To import a new collection pack, drop a compatible `cards.json` into the target collection folder and set its `cardsFile` in that folder's `manifest.json`.
