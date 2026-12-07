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
`Gym Latitude` and `Gym Longitude` locate each meet. If those are empty, `Gym Location Coordinates` is parsed; otherwise City and State are looked up with OpenStreetMap Nominatim during deploy. A `Bookstore Location Coordinates (in meet city)` value such as `Bookworks (35.138105, -106.668426)` adds a bookstore marker. Meets with bookstores use a distinct marker color; selecting one shows separate gym and bookstore markers. Cities new to a previewed file are not mapped until deployed.

## Run locally
`npm install`, `npm run geocode`, `npm run dev`
