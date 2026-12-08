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

Use the **Meets** navigation link to view all meets as cards with a large logo, name, location and date. Filter this page by state and month. Select a card to open a detail page with every CSV field for that meet; web links open in a new tab. Use **All meets** to return to the cards. **Book Store Tracking** lists every bookstore with valid coordinates in `public/data/bookstores.csv`, identified by bookstore name and city/state. Checking a store changes its map marker to a green checkmark. Progress is saved in this browser's local storage and does not sync to other browsers or devices. The **Map** page retains the searchable map and table, with controls to show gyms, bookstores, or both on the map; bookstore markers always come from `public/data/bookstores.csv`, independently of meet filters.

## Code updates
Commit to `main`; the same workflow runs.

## New columns
They appear in filters, popups and the table automatically. Dates must be YYYY-MM-DD to get a date range. Logo image columns show a thumbnail in the table instead of the encoded image data.

The current `locations.csv` schema, in order, is: `Meet Name`, `City`, `State`, `Location (City, State)`, `Date`, `Level`, `Registration Link`, `More Info Link`, `Meet Logo Image`, `Awards`, `Tiny Print Machine in Meet City?`, `Tiny Print Locations in City`, `Tiny Print Count in City`, `Gym Location Coordinates`, `Gym Latitude`, `Gym Longitude`, and `Bookstore Location Coordinates (in meet city)`. Column matching is case-insensitive, and map/logo fields are located by header rather than fixed column position.

## Map locations
`Gym Latitude` and `Gym Longitude` locate each meet. If those are empty, `Gym Location Coordinates` is parsed; otherwise City and State are looked up with OpenStreetMap Nominatim during deploy. Meet rows can include `Bookstore Location Coordinates (in meet city)` as legacy data, but all bookstore markers and tracking entries now come from `public/data/bookstores.csv`. `Meet Logo Image` may contain raw base64 PNG, JPEG, GIF, WebP or AVIF image bytes, including whitespace-wrapped or unpadded base64, or a matching `data:image/...;base64,` URL. The supported image data is converted and shown as an image thumbnail and map icon rather than as base64 text. Logos appear on individual markers when zoomed in and on selected meets; clusters remain count bubbles. Clustering uses a 60-pixel radius (25% less than the default 80 pixels), so you can zoom farther out before nearby markers combine. Without a supported logo, markers use the existing colored-circle style. Cities new to a previewed file are not mapped until deployed.

## Bookstore data
Maintain `public/data/bookstores.csv` as a separate source of bookstore locations. The site reads it at `data/bookstores.csv`. Its columns, in order, are `Location Name`, `Street Address`, `City`, `State`, `ZIP`, `Coordinates`, `Latitude`, `Longitude`, `USAPL Meet in City?`, `Meets in City`, `Meet Count in City`, and `Notes`. The header names are case-insensitive. Valid `Latitude` and `Longitude` values are preferred; if they are missing or invalid, `Coordinates` is used as a fallback. Rows without valid coordinates are skipped and reported as warnings. All remaining fields appear in each bookstore's map popup.

## Run locally
`npm install`, `npm run geocode`, `npm run dev`
