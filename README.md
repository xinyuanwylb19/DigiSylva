# DigiSylva

Digital Forest Intelligence: the website at <https://digisylva.com>.

It is a static site served by GitHub Pages from the `main` branch of this repository. There is no build step: a page changes on the website about a minute after its file is pushed.

## Pages

| Menu | File | What it shows |
| --- | --- | --- |
| Home | `index.html` | Overview and one card per page |
| Explorer | `pages/explorer.html` | NAIP aerial imagery and 3DEP LiDAR, to view and download |
| Inventory | `pages/inventory.html` | Field inventory plots and tree maps (DigiSylva dataset on Harvard Dataverse) |
| Map | `pages/map.html` | Annual biomass and stem volume maps of Maine (read live from Zenodo) |
| Prediction | `pages/prediction.html` | Biomass and canopy forecasts for the Howland Research Forest |
| Risk | `pages/risk.html` | Insect and drought risk in Maine, wildfire risk in Texas (illustrative data) |
| Tool | `pages/tool.html` | Wood Products Carbon Tracker, PyFIA, FIALab, ForestVoxel |
| AI Advisor | `pages/ai-advisor.html` | Questions and answers on forest science |
| Team Info | `pages/team-info.html` | Team, publications, news, and funding (three tabs) |

`404.html` is shown for any address that does not exist; it also forwards the old page addresses (for example `pages/forest-map.html` and `pages/team.html`) to the new ones.

## Folders

```
index.html, 404.html     home page and "page not found"
pages/                   all other pages
css/style.css            shared styles (the Explorer has its own, in the page)
js/site.js               shared script: site search and page tabs
assets/images/           logos, icons, screenshots, the home page photo
assets/data/inventory/   copy of the inventory tables read by the Inventory page
assets/data/map-previews/ 240 m preview GeoTIFFs read by the Map page
CNAME                    the custom domain (digisylva.com)
robots.txt, sitemap.xml  for search engines
```

## Conventions

- Every page has the same `<head>` order, navigation bar and footer; the footer carries the "Updated on" date.
- A page with tabs uses `.page-tabs` / `.page-tab` buttons with `data-tab="name"` and panels with `id="panel-name"`; `js/site.js` switches them and keeps the open tab in the address (`page.html#name`).
- Text files use LF line endings.

## Helper scripts

The Python scripts that build the map previews and refresh the inventory copy (`build_map_previews.py`, `update_inventory_data.py`) and a local test server (`start_server.py`) are in the repository history (commit `e860d6d`). They still write to the old folders `assets/Maine_Previews` and `assets/Inventory_Data`: change those paths to `assets/data/map-previews` and `assets/data/inventory` before using them again.

To preview the site locally, run `python -m http.server` in this folder and open <http://localhost:8000>.
