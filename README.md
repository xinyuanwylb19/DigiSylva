# DigiSylva

Digital Forest Intelligence: the website at <https://digisylva.com>.

It is a static site served by GitHub Pages from the `main` branch of this repository. There is no build step: a page changes on the website about a minute after its file is pushed.

## Pages

| Menu | File | What it shows |
| --- | --- | --- |
| Home | `index.html` | World map of the tree cover loss, year by year, on the forest photo; a laser scan of a forest that turns; list of the pages, recent papers, and news |
| Forest Explorer | `pages/explorer.html` | NAIP aerial imagery and 3DEP LiDAR, to view and download |
| Forest Inventory | `pages/inventory.html` | Field inventory plots and tree maps (DigiSylva dataset on Harvard Dataverse) |
| Forest Map | `pages/map.html` | Forest attribute maps, chosen from a menu: annual biomass and stem volume (read live from Zenodo) |
| Forest Prediction | `pages/prediction.html` | Biomass and canopy forecasts |
| Forest Risk Monitoring | `pages/risk.html` | Insect, drought, and wildfire risk (illustrative data) |
| Tool | `pages/tool.html` | Cards for the Wood Products Carbon Tracker, PyFIA, and FIALab |
| AI Advisor | `pages/ai-advisor.html` | Questions and answers on forest science |
| Publications | `pages/publications.html` | Papers from the team, by year and topic |
| News | `pages/news.html` | News and the newsletter sign-up |
| Team Info | `pages/team-info.html` | Team members, collaborators, students, and funding |

`pages/prediction-test.html` is a test page and not in the menu: see "Stand model" below.

`404.html` is shown for any address that does not exist; it also forwards the old page addresses (for example `pages/forest-map.html` and `pages/team.html`) to the new ones. The menu names and the file names differ: the Forest Map, for example, is `pages/map.html`.

## Folders

```
index.html, 404.html     home page and "page not found"
pages/                   all other pages
css/style.css            shared styles of all pages; styles that one page needs are in that page
js/site.js               shared script: site search, page tabs, and the Menu button on phones
js/chart-style.js        font and colors of all charts
js/forest-change.js      draws the loss by year on the world map of the home page
js/point-cloud.js        draws the turning laser scan on the home page
js/stand-model/          the stand model of the test page: the model, its climate data, and the page
assets/fonts/            Source Sans 3, the one font of the site (SIL Open Font License, OFL.txt)
assets/images/           logos, icons, screenshots, the home page photo, the world map
assets/data/inventory/   copy of the inventory tables read by the Forest Inventory page
assets/data/map-previews/ 240 m preview GeoTIFFs read by the Forest Map page
assets/data/forest-change/ the tree cover loss by year drawn on the world map
assets/data/point-cloud/ the laser scan drawn on the home page
assets/data/stand-model/ change of the climate and CO2 for the stand model
CNAME                    the custom domain (digisylva.com)
robots.txt, sitemap.xml  for search engines
```

## Conventions

- Every page has the same `<head>` order, navigation bar and footer; the footer carries the "Updated on" date.
- The whole site, with its charts and maps, uses one font: Source Sans 3. Do not set another font in a page.
- Plain style: no emojis, no boxes with shadows or round corners, no slogans. Use headings, thin lines, lists, tables, maps, and photos. The cards on the Tool page are the one exception.
- Links are blue: `--link`, and the lighter `--link-light` on dark green or on the photo. Buttons that look like text (Pause, Close, the topic lists) are blue too; the menu bar and the filled buttons keep their colors.
- Wording: write "airborne laser scanning (ALS)", not "airborne LiDAR", and give the full name of a tree species, not its four-letter code.
- Colors are the variables at the top of `css/style.css`, and `CHART_COLORS` in `js/chart-style.js` for charts.
- A page that is mostly a map uses `<body class="map-page">` with `.toolbar`, `.map-layout`, `.sidebar`, and `.map-wrap`.
- The forest photo is the background of the top strip of the home page, behind the title and the world map. `assets/images/Acadia.jpg` is the original; the page loads smaller copies of it: `Acadia_2000.jpg` and `Acadia_2800.jpg`, and `Acadia_square.jpg`, a square cut for phones. The dark shade over the photo (`.hero::after` in `index.html`) keeps the white text easy to read: check the text again after changing the photo.
- A page with tabs uses `.page-tabs` / `.page-tab` buttons with `data-tab="name"` and panels with `id="panel-name"`; `js/site.js` switches them and keeps the open tab in the address (`page.html#name`).
- The sets of maps offered on the Forest Map page are listed in `MAP_SETS`, near the top of the script in `pages/map.html`. To offer another set, add an entry there (name, citation, Zenodo record, years) and put its previews in a folder of their own.
- The site is not about one place: the data cover a few locations today, and more will be added. Keep place names out of page titles, descriptions, and the home page. Name a place only where it labels data: an entry in the maps menu, a tab, a site name, or a citation.
- After a change in `css/style.css` or `js/site.js`, raise the number in `style.css?v=3` / `site.js?v=7` in all pages (and in `forest-change.js?v=2` on the home page after a change of the world map); browsers otherwise keep the old file for about ten minutes.
- Aboveground biomass (AGB) is given in kg/m² on the whole site, and the biomass of a tree in kg.
- Papers have one format everywhere: the title, the authors, and the journal with the DOI; the title and the DOI both open the DOI. To add a paper, put it in `pages/publications.html`, add it to the search list in `js/site.js`, and show the two newest papers under "Recent papers" on the home page.
- Text files use LF line endings.

## Aboveground biomass

AGB is given in kg/m² on every page. Two blocks marked `TEMPORARY` adjust the values until the dataset is updated: `carbonToBiomass` in `pages/inventory.html`, with the line in `loadTrees()` that calls it, and the lines after `OBS_DATA` in `pages/prediction.html`. Delete them after the update; the comments there say how. The equations of the stand model (`agbA` and `agbB` in `js/stand-model/model.js`) already belong to the adjusted values and stay as they are.

The files of the Forest Map hold ten times the AGB in Mg/ha (1 kg/m² = 10 Mg/ha). `scale` in `VARS` in `pages/map.html` changes the unit; a downloaded GeoTIFF keeps the values of the file.

## World map on the home page

The picture `assets/images/world_tree_cover_robinson.webp` shows the world in the Robinson projection (centered on 0°) with the tree cover in 2000, and `js/forest-change.js` draws the loss since then over it, year by year, from `assets/data/forest-change/tree_cover_loss_robinson.bin`. The format of the data file is described at the top of the script.

Tree cover and loss are from Global Forest Change v1.13, 2000-2025 (Hansen et al., 2013, <https://doi.org/10.1126/science.1244693>; CC BY 4.0; <https://storage.googleapis.com/earthenginepartners-hansen/GFC-2025-v1.13/download.html>). Every 200th row of the 30 m tiles `treecover2000`, `lossyear`, and `datamask` was read and averaged in cells of 0.1 degree. A pixel changes its color when the share of its land with tree cover loss since 2000 passes 2, 5, 10, 20, and 40%. The loss of 2001-2012 adds up to 237 million hectares in this sample; Hansen et al. (2013) give 230 million.

The green shows only the tree cover. The other land colors, the relief, and the ice come from Natural Earth (public domain; `NE2_50M_SR`, `SR_50M`, `ne_50m_glaciated_areas`, <https://www.naturalearthdata.com>), as do the outlines of Greenland, Antarctica, and the land north of 70° N. The ocean is `lightskyblue` (#87cefa).

It is the loss of tree cover from any cause, such as clearing, harvest, or fire; trees that grew back are not counted against it. The credit stands in the footer of the home page.

## Laser scan on the home page

`assets/data/point-cloud/forest_50m.bin` holds 105,725 laser returns: a square of 50 m by 50 m around plot PN_002, from the 2023 USGS 3DEP scan (project `ME_MidCentral_1_B23`, public domain, read from the USGS point clouds on Amazon S3, <https://registry.opendata.aws/usgs-lidar/>). The `2023_3DEP` point clouds of the DigiSylva dataset come from the same scan: inside the plot, the number of returns, the maximum height, and the height percentiles agree with the plot table. Returns that USGS marked as noise are left out.

Each return is one 32-bit number (little endian): bits 0-9 east and bits 10-19 north (0-1023 = 0-50 m), bits 20-29 height above the ground (0-1023 = 0-32 m), bit 30 = a return from the ground. To show another forest, replace the file with one in the same format, and the still picture `assets/images/forest_point_cloud.webp` (shown until the scan is read, or if the browser cannot draw it) with its first view.

## Stand model

`pages/prediction-test.html` simulates the growth of one forest stand, month by month. It is a test page: it is not in the menu, the site search, or `sitemap.xml`, and `noindex` keeps it out of search engines. When it is ready, it replaces the page Forest Prediction: put it in the place of `pages/prediction.html`, without the `noindex` line and without "(test page)" in the title and the subtitle, and correct the entries of Forest Prediction in `js/site.js`.

The tab "About the model" of the page holds the equations, the default values with their sources, the comparison with measured forests, and the limits. Keep it in step with the code. The files are in `js/stand-model/`:

- `model.js` is the model alone, without page code; it also runs in Node. The parameters of the four plant functional types are in `PARAMETERS`, the values for all types in `GENERAL_VALUES`. The page shows a change there by itself.
- `climate.js` reads the climate of a place, the change of the climate, the CO2, and the CSV files of the users.
- `page.js` is everything on the page. The species of each type are in `SPECIES`, the sources of the default values in `SOURCES`.
- `worker.js` runs the calibration in the background.
- `numcodecs/` unpacks the NASA files (numcodecs 0.3.2, MIT license).

Files that a user opens on the page (tree list, climate, measurements) stay in the browser.

Data:

- Climate by month since 1984: NASA POWER, read from its public files on Amazon S3 when a user chooses a place (<https://power.larc.nasa.gov/docs/services/aws/>). Nothing is stored here.
- `assets/data/stand-model/climate_change.bin` and `climate_change.json`: change of temperature, rain, and relative humidity by month for SSP1-2.6, SSP2-4.5, SSP3-7.0, and SSP5-8.5, compared with 1995-2014, on a grid of 2.5 degrees. It is the mean of eight CMIP6 models (CESM2, GFDL-ESM4, MRI-ESM2-0, MIROC6, MPI-ESM1-2-LR, ACCESS-ESM1-5, NorESM2-MM, CMCC-ESM2), read from the public CMIP6 files on Amazon S3 (<https://registry.opendata.aws/cmip6/>). License of these two files: CC BY-SA 4.0. The format is described in `climate.js`.
- CO2 by year, also in `climate_change.json`: Meinshausen et al. (2020), <https://doi.org/10.5194/gmd-13-3571-2020>.

After a change in one of the scripts, raise the number of all three in the page (`model.js?v=1`, `climate.js?v=1`, `page.js?v=1`): the calibration loads the model with the number of `page.js`.

## Helper scripts

The Python scripts that build the map previews and refresh the inventory copy (`build_map_previews.py`, `update_inventory_data.py`) and a local test server (`start_server.py`) are in the repository history (commit `e860d6d`). They still write to the old folders `assets/Maine_Previews` and `assets/Inventory_Data`: change those paths to `assets/data/map-previews` and `assets/data/inventory` before using them again.

To preview the site locally, run `python -m http.server` in this folder and open <http://localhost:8000>.
