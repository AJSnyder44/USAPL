# USAPL meet map

## First deploy
1. Create a public GitHub repository.
2. Upload everything in this folder to the `main` branch, including the hidden `.github` folder (GitHub Desktop handles this well).
3. In Settings > Pages, set Source to **GitHub Actions**.
4. In the Actions tab, run **Deploy** (or push again). The first run takes a few extra minutes to look up city coordinates.

## Weekly update
1. Name the new file `locations.csv`.
2. In GitHub, open `public/data`, choose Add file > Upload files, and commit.
3. The site redeploys on its own. "Preview a CSV" on the site checks a file before you commit it.

## Code updates
Commit to `main`; the same workflow runs.

## New columns
They appear in filters, popups and the table automatically. Dates must be YYYY-MM-DD to get a date range.

## Map locations
Latitude/longitude columns are used if present (names are set in `src/config.ts`). Otherwise City and State are looked up with OpenStreetMap Nominatim during deploy. Cities new to a previewed file are not mapped until deployed.

## Run locally
`npm install`, `npm run geocode`, `npm run dev`
