/* ============================================================
   DigiSylva - shared page script
   1. Menu button (small screens only: it opens and closes the list of tabs)
   2. Site search (the Search button in the menu, or Ctrl+K)
   3. Page tabs (.page-tabs / .page-tab) on Forest Prediction and Forest Risk Monitoring
   Load it at the end of <body>, after the page's own scripts.
   ============================================================ */

(function () {
'use strict';

/* The site's root folder, worked out from this script's own address, so links
   work from index.html, from pages/, from the 404 page, and from a local copy. */
const SITE_ROOT = (function () {
  const src = document.currentScript && document.currentScript.src;
  return src ? src.replace(/js\/site\.js(?:[?#].*)?$/, '') : '/';
})();

/* ---------- 1. Menu button ---------- */

document.querySelectorAll('.nav-menu-btn').forEach(function (btn) {
  const bar = btn.closest('.navbar');
  function open(on) {
    bar.classList.toggle('open', on);
    btn.setAttribute('aria-expanded', on ? 'true' : 'false');
    btn.textContent = on ? 'Close' : 'Menu';
  }
  btn.addEventListener('click', function () { open(!bar.classList.contains('open')); });
  document.addEventListener('click', function (e) { if (!bar.contains(e.target)) open(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && bar.classList.contains('open')) { open(false); btn.focus(); }
  });
});

/* ---------- 2. Site search ---------- */

/* url: 'index.html', or a page in pages/ with an optional #tab */
const SEARCH_INDEX = [
  {
    title: 'Home - DigiSylva',
    url: 'index.html',
    keywords: ['home', 'platform', 'features', 'digital forest', 'digital forestry', 'overview', 'world map', 'tree cover loss', 'global forest change'],
    snippet: 'DigiSylva: A digital forestry platform for forest exploration, data access, and tools.'
  },
  {
    title: 'Forest Explorer - Aerial Imagery and LiDAR',
    url: 'explorer.html',
    keywords: ['explorer', 'NAIP', 'aerial imagery', 'USDA', 'orthoimagery', 'NDVI', 'CIR', 'color infrared', '3DEP', 'USGS', 'LiDAR', 'DEM', 'elevation', 'CHM', 'canopy height', 'point cloud', 'GeoTIFF', 'download', 'coverage'],
    snippet: 'Browse and download USDA NAIP aerial imagery and USGS 3DEP LiDAR: elevation, canopy height, and point clouds.'
  },
  {
    title: 'Forest Inventory - Field Plots',
    url: 'inventory.html',
    keywords: ['inventory', 'forest inventory', 'plots', 'field plots', 'trees', 'snags', 'biomass', 'AGB', 'carbon', 'volume', 'DBH', 'species', 'stem map', 'tree map', 'LiDAR', 'ALS', 'airborne laser scanning', 'dataset', 'Harvard Dataverse', 'Howland', 'Demeritt', 'Penobscot', 'Schoodic', 'Western Maine', 'TPH'],
    snippet: 'Field plot measurement and ALS point cloud from the DigiSylva dataset on Harvard Dataverse: trees, aboveground biomass and stem volume by year, laser scanning metrics, and a tree map of each plot.'
  },
  {
    title: 'Forest Map - Forest Attribute Maps',
    url: 'map.html',
    keywords: ['map', 'forest map', 'AGB', 'volume', 'stem volume', 'LiDAR', 'ALS', 'airborne laser scanning', 'Maine', 'aboveground biomass', 'Zenodo', 'GeoTIFF', 'statistics', 'time series', 'layer', 'year', 'download', 'tif'],
    snippet: 'Annual 15 m maps of forest aboveground biomass (AGB) and stem volume, read live from Zenodo, with point and area analysis.'
  },
  {
    title: 'Forest Prediction - Growth of a Forest Stand',
    url: 'prediction.html',
    keywords: ['prediction', 'forecast', 'projection', 'future', 'simulation', 'simulate', 'process-based model', 'stand model', 'plant functional type', 'PFT', 'biomass', 'AGB', 'GPP', 'NPP', 'leaf area index', 'climate change', 'warming', 'scenario', 'SSP', 'CMIP6', 'NASA POWER', 'CO2', 'management', 'harvest', 'planting', 'insects', 'wind', 'fire', 'parameters', 'calibration', 'validation'],
    snippet: 'Simulate the growth of a forest stand month by month under the climate you choose, and calibrate and validate the model with your own measurements.'
  },
  {
    title: 'Forest Risk Monitoring - Insects, Drought, and Wildfire',
    url: 'risk.html',
    keywords: ['risk', 'forest health', 'insect', 'drought', 'wildfire', 'fire', 'outlook', 'Maine', 'Texas'],
    snippet: 'Forest risk maps and outlooks for insects, drought, and wildfire (illustrative demonstration data).'
  },
  {
    title: 'Tool - Tools and Software',
    url: 'tool.html',
    keywords: ['tool', 'tools', 'software', 'Wood Products Carbon Tracker', 'WPsC', 'PyFIA', 'FIALab', 'FIA', 'desktop application', 'download', 'Zenodo', 'GitHub', 'carbon'],
    snippet: 'DigiSylva team tools: the Wood Products Carbon Tracker, PyFIA, and FIALab.'
  },
  {
    title: 'AI Advisor - Forest Science Chat',
    url: 'ai-advisor.html',
    keywords: ['AI', 'advisor', 'chat', 'question', 'carbon sequestration', 'FIA', 'LiDAR', 'management', 'bot', 'ask'],
    snippet: 'Ask science-based questions about forest management, carbon, biomass, canopy height, and forest ecosystems.'
  },
  {
    title: 'Publications',
    url: 'publications.html',
    keywords: ['publications', 'papers', 'journal', 'peer-reviewed', 'research', 'articles'],
    snippet: 'Papers from the DigiSylva team, 2025-2026.'
  },
  {
    title: 'News - Updates from DigiSylva',
    url: 'news.html',
    keywords: ['news', 'updates', 'announcements', 'release', 'launch', 'newsletter'],
    snippet: 'New publications, software releases, and platform updates.'
  },
  {
    title: 'Team Info - Members, Collaborators, and Funding',
    url: 'team-info.html',
    keywords: ['team info', 'team', 'about', 'contact', 'members', 'collaborators', 'students', 'funding'],
    snippet: 'The people behind DigiSylva, and the grants that fund it.'
  },
  {
    title: 'Howland Research Forest',
    url: 'inventory.html#HL',
    keywords: ['Howland', 'AmeriFlux', 'US-Ho1', 'Penobscot', 'carbon flux', 'field plots', 'LiDAR', 'Maine', 'spruce', 'fir', 'hardwood'],
    snippet: 'Howland Research Forest, Howland ME - AmeriFlux eddy covariance site US-Ho1. Field plots with tree measurements and airborne laser scanning metrics.'
  },
  {
    title: 'Forest Risk Monitoring - Maine Insect',
    url: 'risk.html#insect',
    keywords: ['spruce budworm', 'defoliation', 'pest', 'insect', 'outbreak', 'balsam fir', 'red spruce', 'Maine'],
    snippet: 'Spruce budworm risk across Maine towns, with an outlook to 2030 (illustrative demonstration data).'
  },
  {
    title: 'Forest Risk Monitoring - Maine Drought',
    url: 'risk.html#drought',
    keywords: ['drought', 'dry', 'water stress', 'Maine', 'outlook'],
    snippet: 'Drought risk across Maine towns, with an outlook to 2030 (illustrative demonstration data).'
  },
  {
    title: 'Forest Risk Monitoring - Texas Fire',
    url: 'risk.html#fire',
    keywords: ['wildfire', 'fire', 'fire danger', 'Texas', 'Panhandle', 'Hill Country', 'Cross Timbers', 'juniper', 'East Texas', 'pine', 'Smokehouse Creek', 'Bastrop'],
    snippet: 'Wildfire risk across Texas places, fire hotspots, and projected days of high fire danger to 2030 (illustrative demonstration data).'
  },
  {
    title: 'Team - Members, Collaborators, and Students',
    url: 'team-info.html',
    keywords: ['team', 'team members', 'collaborators', 'students', 'Xinyuan Wei', 'Daniel Hayes', 'Lei Ma', 'Zhongqian Cheng', 'Aaron Weiskittel', 'Jianheng Zhao', 'Kathleen Savage', 'Adam Daigneault', 'Chris Woodall', 'Benjamin Poulter', 'David Sandilands', 'Tony Guay', 'Shambhu Katel', 'Grant Daniels', 'Archibald Owen', 'Chenye Zhang', 'Shuyu Zhang'],
    snippet: 'The team members, collaborators, and students behind DigiSylva.'
  },
  {
    title: 'Team - Xinyuan Wei',
    url: 'team-info.html',
    keywords: ['Xinyuan Wei', 'team member', 'Texas A&M University', 'Texas A&M AgriLife Research', 'PyFIA', 'LiDAR', 'carbon', 'biomass'],
    snippet: 'Texas A&M University and Texas A&M AgriLife Research.'
  },
  {
    title: 'Team - Daniel Hayes',
    url: 'team-info.html',
    keywords: ['Daniel Hayes', 'team member', 'University of Maine', 'UMaine', 'carbon cycling'],
    snippet: 'University of Maine.'
  },
  {
    title: 'Team - Lei Ma',
    url: 'team-info.html',
    keywords: ['Lei Ma', 'team member', 'University of Maryland', 'UMD'],
    snippet: 'University of Maryland.'
  },
  {
    title: 'Team - Zhongqian Cheng',
    url: 'team-info.html',
    keywords: ['Zhongqian Cheng', 'team member', 'Texas A&M AgriLife Research', 'Texas A&M Forest Service'],
    snippet: 'Texas A&M AgriLife Research and Texas A&M Forest Service.'
  },
  {
    title: 'Team - Aaron Weiskittel',
    url: 'team-info.html',
    keywords: ['Aaron Weiskittel', 'team member', 'University of Maine', 'UMaine', 'forest biometrics', 'growth and yield'],
    snippet: 'University of Maine.'
  },
  {
    title: 'Team - Funding',
    url: 'team-info.html',
    keywords: ['funding', 'grants', 'Maine Space Grant Consortium', 'SylvaScan', 'USDA', 'Northeastern States Research Cooperative', 'NSRC', 'NASA', 'Carbon Monitoring System', 'CMS'],
    snippet: 'Grants from the Maine Space Grant Consortium, the USDA Northeastern States Research Cooperative, and the NASA Carbon Monitoring System.'
  },
  {
    title: 'Publications - Annual Biomass and Stem Volume Maps (2026)',
    url: 'publications.html',
    keywords: ['airborne laser scanning', 'ALS', 'aboveground biomass', 'AGB', 'stem volume', 'annual maps', 'Maine', 'Scientific Data', '2026'],
    snippet: 'Annual airborne laser scanning-based forest aboveground biomass and stem volume maps for Maine, USA. Scientific Data, 2026.'
  },
  {
    title: 'Publications - Geolocation Misalignment and Biomass Models (2026)',
    url: 'publications.html',
    keywords: ['geolocation', 'misalignment', 'plot location', 'airborne laser scanning', 'ALS', 'aboveground biomass', 'model calibration', 'mixed forests', 'Forestry', '2026'],
    snippet: 'Influence of geolocation misalignment on airborne laser scanning-based forest biomass model calibration in structurally complex mixed forests. Forestry: An International Journal of Forest Research, 2026.'
  },
  {
    title: 'Publications - WPsC Tracker (2026)',
    url: 'publications.html',
    keywords: ['WPsC Tracker', 'wood products carbon', 'carbon tracking', 'web-based tool', 'Forestry', '2026'],
    snippet: 'WPsC Tracker: an interactive web-based tool for wood products carbon tracking. Forestry: An International Journal of Forest Research, 2026.'
  },
  {
    title: 'Publications - DigiSylva Dataset (2026)',
    url: 'publications.html',
    keywords: ['DigiSylva', 'dataset', 'plot-level', 'field inventory', 'airborne laser scanning', 'ALS', 'boreal-temperate ecotone', 'Earth System Science Data', 'ESSD', 'preprint', '2026'],
    snippet: 'DigiSylva: a plot-level dataset of forest attributes integrating field and airborne laser scanning measurements. Earth System Science Data Discussions (preprint), 2026.'
  },
  {
    title: 'Publications - Recreation in Forest Parks (2026)',
    url: 'publications.html',
    keywords: ['agent-based modeling', 'recreation', 'recreational service', 'forest parks', 'climate', 'vegetation stressors', 'Trees Forests and People', '2026'],
    snippet: 'A spatial agent-based modeling approach for assessing recreational service delivery in forest parks under climate and vegetation stressors. Trees, Forests and People, 2026.'
  },
  {
    title: 'Publications - Post-fire Biomass Recovery (2026)',
    url: 'publications.html',
    keywords: ['fire', 'wildfire', 'post-fire', 'pre-fire forest type', 'aboveground biomass', 'recovery', 'boreal forests', 'Canadian Journal of Forest Research', '2026'],
    snippet: 'Pre-fire forest type as an integrated indicator of long-term post-fire aboveground biomass recovery in boreal forests. Canadian Journal of Forest Research, 2026.'
  },
  {
    title: 'Publications - FIALab (2026)',
    url: 'publications.html',
    keywords: ['FIALab', 'FIA', 'forest inventory analysis', 'application', 'mapping', 'modeling', 'Environmental Modelling & Software', '2026'],
    snippet: 'FIALab: an application for analyzing, mapping, and modeling forest attributes from the U.S. Forest Inventory and Analysis database. Environmental Modelling & Software, 2026.'
  },
  {
    title: 'Publications - Climate Refugia for Coastal Spruce-Fir Forests (2026)',
    url: 'publications.html',
    keywords: ['climate refugia', 'spruce-fir', 'coastal forests', 'Gulf of Maine', 'Global Ecology and Conservation', '2026'],
    snippet: 'Identifying potential climate refugia for coastal spruce-fir forests along the Gulf of Maine. Global Ecology and Conservation, 2026.'
  },
  {
    title: 'Publications - Carbon Accumulation in Mature Forests (2026)',
    url: 'publications.html',
    keywords: ['mature forests', 'carbon accumulation', 'carbon sink', 'satellite observations', 'Nature Ecology & Evolution', '2026'],
    snippet: 'Widespread carbon accumulation in mature forests remains underestimated by satellite observations. Nature Ecology & Evolution, 2026.'
  },
  {
    title: 'Publications - PyFIA (2026)',
    url: 'publications.html',
    keywords: ['PyFIA', 'FIA', 'forest inventory analysis', 'Carbon Balance and Management', 'Python', 'open source', '2026'],
    snippet: 'PyFIA: analyzing and visualizing forest attributes using the United States Forest Inventory and Analysis database. Carbon Balance and Management, 2026.'
  },
  {
    title: 'Publications - Warming-driven Shifts in Tree Species (2025)',
    url: 'publications.html',
    keywords: ['warming', 'tree species', 'dominant species', 'aboveground biomass', 'northeastern United States', 'Forest Ecology and Management', '2025'],
    snippet: 'Warming-driven shifts in dominant tree species potentially reduce aboveground biomass in northeastern United States forests. Forest Ecology and Management, 2025.'
  },
  {
    title: 'Publications - Tree Species Diversity in Maine (2025)',
    url: 'publications.html',
    keywords: ['tree species diversity', 'forest type', 'landowner', 'climate', 'Maine', 'Forest Ecology and Management', '2025'],
    snippet: 'Forest type, landowner practices, and climate shape tree species diversity in Maine, USA. Forest Ecology and Management, 2025.'
  }
];

/* How many entries to list before anything is typed: the main pages */
const MAIN_PAGES = 11;

function pagePath(url) {
  return url === 'index.html' ? url : 'pages/' + url;
}

function escapeHtml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function highlight(text, words) {
  const html = escapeHtml(text);
  if (!words.length) return html;
  const pattern = words.map(function (w) { return escapeHtml(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|');
  return html.replace(new RegExp('(' + pattern + ')', 'gi'), '<mark class="search-mark">$1</mark>');
}

function createSearchModal() {
  if (document.getElementById('sylva-search-overlay')) return;

  const overlay = document.createElement('div');
  overlay.id = 'sylva-search-overlay';
  overlay.className = 'overlay search-overlay';
  overlay.hidden = true;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Search DigiSylva');
  overlay.innerHTML =
    '<div class="search-modal">' +
      '<div class="search-header">' +
        '<input type="text" id="sylva-search-input" placeholder="Search DigiSylva" autocomplete="off" spellcheck="false" aria-label="Search DigiSylva" />' +
        '<button class="close-btn" id="sylva-search-close" type="button">Close</button>' +
      '</div>' +
      '<div class="search-results" id="sylva-search-results">' +
        '<div class="search-no-results" id="sylva-search-empty" hidden>No results found. Try different keywords.</div>' +
      '</div>' +
      '<div class="search-footer">Enter opens the first result, Esc closes. Ctrl+K opens this search on any page.</div>' +
    '</div>';
  document.body.appendChild(overlay);

  overlay.addEventListener('click', function (e) { if (e.target === overlay) closeSearch(); });
  document.getElementById('sylva-search-close').addEventListener('click', closeSearch);

  const input = document.getElementById('sylva-search-input');
  const results = document.getElementById('sylva-search-results');
  input.addEventListener('input', function () { runSearch(input.value); });
  input.addEventListener('keydown', function (e) {
    const items = results.querySelectorAll('.search-result-item');
    if (e.key === 'Escape') {
      closeSearch();
    } else if (e.key === 'Enter' && items.length) {
      items[0].click();
    } else if (e.key === 'ArrowDown' && items.length) {
      e.preventDefault();
      items[0].focus();
    }
  });

  /* arrow keys move through the results */
  results.addEventListener('keydown', function (e) {
    const items = Array.prototype.slice.call(results.querySelectorAll('.search-result-item'));
    const i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' && i < items.length - 1) {
      e.preventDefault();
      items[i + 1].focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (i <= 0) input.focus();
      else items[i - 1].focus();
    } else if (e.key === 'Escape') {
      closeSearch();
    }
  });

  /* a result on this same page only changes the tab, so close the search */
  results.addEventListener('click', function (e) {
    if (e.target.closest('.search-result-item')) closeSearch();
  });
}

function openSearch() {
  createSearchModal();
  document.getElementById('sylva-search-overlay').hidden = false;
  const input = document.getElementById('sylva-search-input');
  runSearch(input.value);
  input.focus();
  input.select();
}

function closeSearch() {
  const overlay = document.getElementById('sylva-search-overlay');
  if (overlay) overlay.hidden = true;
}

function runSearch(query) {
  const resultsEl = document.getElementById('sylva-search-results');
  const emptyEl = document.getElementById('sylva-search-empty');
  resultsEl.querySelectorAll('.search-result-item').forEach(function (el) { el.remove(); });

  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  let results;
  if (!words.length) {
    results = SEARCH_INDEX.slice(0, MAIN_PAGES);
  } else {
    results = SEARCH_INDEX
      .map(function (item) {
        const title = item.title.toLowerCase();
        const haystack = (title + ' ' + item.keywords.join(' ') + ' ' + item.snippet).toLowerCase();
        /* one point per word found, half a point more when it is in the title */
        const score = words.reduce(function (s, w) {
          return s + (haystack.indexOf(w) >= 0 ? 1 : 0) + (title.indexOf(w) >= 0 ? 0.5 : 0);
        }, 0);
        return { item: item, score: score };
      })
      .filter(function (x) { return x.score > 0; })
      .sort(function (a, b) { return b.score - a.score; })
      .map(function (x) { return x.item; });
  }

  emptyEl.hidden = results.length > 0;
  results.forEach(function (item) {
    const a = document.createElement('a');
    a.className = 'search-result-item';
    a.href = SITE_ROOT + pagePath(item.url);
    a.innerHTML =
      '<div class="search-result-title">' + highlight(item.title, words) + '</div>' +
      '<div class="search-result-snippet">' + highlight(item.snippet, words) + '</div>';
    resultsEl.insertBefore(a, emptyEl);
  });
}

/* the menu's Search button, and Ctrl/Cmd + K */
document.querySelectorAll('.nav-search-btn').forEach(function (btn) {
  btn.addEventListener('click', openSearch);
});
document.addEventListener('keydown', function (e) {
  if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
    e.preventDefault();
    openSearch();
  }
});

window.openSearch = openSearch;
window.closeSearch = closeSearch;

/* ---------- 3. Page tabs ----------
   <div class="page-tabs"><button class="page-tab" data-tab="name">Name</button></div>
   <div class="page-panel" id="panel-name">…</div>
   The open tab is kept in the address (page.html#name), so a link can open it.
   Each change sends a 'pagetab' event on document, with event.detail.tab = name. */

function initPageTabs() {
  const bar = document.querySelector('.page-tabs');
  if (!bar) return;
  const tabs = Array.prototype.slice.call(bar.querySelectorAll('.page-tab[data-tab]'));
  const names = tabs.map(function (t) { return t.dataset.tab; });

  tabs.forEach(function (t) { t.setAttribute('aria-controls', 'panel-' + t.dataset.tab); });

  function show(name, keepInAddress) {
    if (names.indexOf(name) < 0) name = names[0];
    tabs.forEach(function (t) {
      const on = t.dataset.tab === name;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
    });
    names.forEach(function (n) {
      const panel = document.getElementById('panel-' + n);
      if (panel) panel.hidden = n !== name;
    });
    if (keepInAddress && location.hash !== '#' + name) {
      try { history.replaceState(null, '', '#' + name); } catch (e) { /* not allowed for this address */ }
    }
    document.dispatchEvent(new CustomEvent('pagetab', { detail: { tab: name } }));
  }

  tabs.forEach(function (t) {
    t.addEventListener('click', function () { show(t.dataset.tab, true); });
  });
  bar.addEventListener('keydown', function (e) {
    const i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    let j = -1;
    if (e.key === 'ArrowRight') j = (i + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = tabs.length - 1;
    if (j < 0) return;
    e.preventDefault();
    tabs[j].focus();
    show(names[j], true);
  });
  window.addEventListener('hashchange', function () {
    const name = location.hash.slice(1);
    if (names.indexOf(name) >= 0) show(name, false);
  });

  show(location.hash.slice(1), false);
}

initPageTabs();
})();
