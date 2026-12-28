# DigiSylva

Digital Forest Intelligence: the website at <https://digisylva.com>.

It is a static site served by GitHub Pages from the `main` branch of this repository. There is no build step: a page changes on the website about a minute after its file is pushed.

## Pages

| Menu | File | What it shows |
| --- | --- | --- |
| Home | `index.html` | Overview and one card per page |
| Forest Explorer | `pages/explorer.html` | NAIP aerial imagery and 3DEP LiDAR, to view and download |
| Forest Inventory | `pages/inventory.html` | Field inventory plots and tree maps (DigiSylva dataset on Harvard Dataverse) |
| Forest Map | `pages/map.html` | Forest attribute maps, chosen from a menu: annual biomass and stem volume (read live from Zenodo) |
| Forest Prediction | `pages/prediction.html` | Biomass and canopy forecasts |
| Forest Risk Monitoring | `pages/risk.html` | Insect, drought, and wildfire risk (illustrative data) |
| Tool | `pages/tool.html` | Wood Products Carbon Tracker, PyFIA, FIALab, ForestVoxel |
| AI Advisor | `pages/ai-advisor.html` | Questions and answers on forest science |
| Publications | `pages/publications.html` | Papers from the team, by year and topic |
| News | `pages/news.html` | News and the newsletter sign-up |
| Team Info | `pages/team-info.html` | Team members, collaborators, students, and funding |

`404.html` is shown for any address that does not exist; it also forwards the old page addresses (for example `pages/forest-map.html` and `pages/team.html`) to the new ones. The menu names and the file names differ: the Forest Map, for example, is `pages/map.html`.

## Folders

```
index.html, 404.html     home page and "page not found"
pages/                   all other pages
css/style.css            shared styles (the Forest Explorer has its own, in the page)
js/site.js               shared script: site search and page tabs
assets/images/           logos, icons, screenshots, the home page photo
assets/data/inventory/   copy of the inventory tables read by the Forest Inventory page
assets/data/map-previews/ 240 m preview GeoTIFFs read by the Forest Map page
CNAME                    the custom domain (digisylva.com)
robots.txt, sitemap.xml  for search engines
```

## Conventions

- Every page has the same `<head>` order, navigation bar and footer; the footer carries the "Updated on" date.
- A page with tabs uses `.page-tabs` / `.page-tab` buttons with `data-tab="name"` and panels with `id="panel-name"`; `js/site.js` switches them and keeps the open tab in the address (`page.html#name`).
- The sets of maps offered on the Forest Map page are listed in `MAP_SETS`, near the top of the script in `pages/map.html`. To offer another set, add an entry there (name, citation, Zenodo record, years) and put its previews in a folder of their own.
- The site is not about one place: the data cover a few locations today, and more will be added. Keep place names out of page titles, descriptions, and the home page. Name a place only where it labels data: an entry in the maps menu, a tab, a site name, or a citation.
- Text files use LF line endings.

## Helper scripts

The Python scripts that build the map previews and refresh the inventory copy (`build_map_previews.py`, `update_inventory_data.py`) and a local test server (`start_server.py`) are in the repository history (commit `e860d6d`). They still write to the old folders `assets/Maine_Previews` and `assets/Inventory_Data`: change those paths to `assets/data/map-previews` and `assets/data/inventory` before using them again.

To preview the site locally, run `python -m http.server` in this folder and open <http://localhost:8000>.
