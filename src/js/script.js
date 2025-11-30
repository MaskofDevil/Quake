// Unified Quake v2 Application Controller
// - Seamless Global + India-Enhanced catalog (entire world always visible)
// - Cross-platform responsive Drawer (Desktop) / Bottom Sheet (Android, iOS, Foldables)
// - Plain-English Cascade ETAS Monte Carlo Forecasting + P/S-Wave Simulation

import { CONFIG } from '../../config.js';
import { fetchUnifiedCustomRange, fetchUnifiedGlobalFeed } from './dataService.js';
import {
    buildETASHeatmapGeoJSON,
    computeCascadeETASForecast,
    computeCatalogAnalytics
} from './forecast.js';
import { QuakeMap, TOGGLEABLE_LAYERS } from './map.js';
import {
    el,
    featuresToCSV,
    formatDateInputLabel,
    formatDepth,
    formatMag,
    formatTimeAgo,
    validateFilterQuery
} from './utils.js';

const state = {
    isDarkMode: false,
    isGlobe: true,
    drawerOpen: window.innerWidth >= 768,
    activeTab: 'feed',
    currentPeriod: 'month',
    feedSearch: '',
    feedSort: 'time', // 'time' | 'mag'
    currentData: { type: 'FeatureCollection', features: [], metadata: {} },
    analytics: null,
    selectedQuake: null,
    activeController: null,
    overlayRemoved: false
};

// DOM References
const overlay = document.querySelector('.overlay');
const statusBanner = document.getElementById('status-banner');
const drawer = document.getElementById('app-drawer');
const drawerToggleDesktop = document.getElementById('drawer-toggle-desktop');
const sheetHandle = document.getElementById('sheet-handle');
const sheetSummary = document.getElementById('sheet-summary');
const themeBtn = document.getElementById('theme-toggle');
const projectionBtn = document.getElementById('projection-toggle');
const feedList = document.getElementById('feed-list');
const feedSearchInput = document.getElementById('feed-search');
const feedSortSelect = document.getElementById('feed-sort');
const layersContainer = document.getElementById('layers-section');
const filterForm = document.getElementById('quake-filter-form');
const formFeedback = document.getElementById('form-feedback');
const hudTotal = document.getElementById('hud-total');
const hudIndia = document.getElementById('hud-india');
const hudPeak = document.getElementById('hud-peak');
const hudAgencies = document.getElementById('hud-agencies');

function removeOverlay() {
    if (state.overlayRemoved) return;
    state.overlayRemoved = true;
    if (overlay && overlay.parentNode) {
        overlay.classList.add('overlay-fade');
        setTimeout(() => {
            if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        }, 220);
    }
}

function showStatus(message, type = 'info') {
    if (!statusBanner) return;
    if (!message) {
        statusBanner.textContent = '';
        statusBanner.className = 'status-banner hidden';
        return;
    }
    statusBanner.textContent = message;
    statusBanner.className = `status-banner ${type}`;
}

function setFormFeedback(message, isError = true) {
    if (!formFeedback) return;
    formFeedback.textContent = message || '';
    formFeedback.className = message ? (isError ? 'form-feedback error' : 'form-feedback info') : 'form-feedback';
}

// Initialize 3D Globe Map Controller
const quakeMap = new QuakeMap({
    onSelectQuake: (feature) => {
        state.selectedQuake = feature;
        setDrawerOpen(true);
        switchTab('forecast');
        renderForecastPanel();
    },
    onSimulateWaves: (feature) => {
        showStatus(`Simulating P-wave (6.0 km/s) & S-wave (3.5 km/s) from M ${formatMag(feature.properties.mag)} epicenter...`, 'info');
        setTimeout(() => showStatus(''), 9000);
    },
    onMapReady: () => removeOverlay(),
    onMapError: (msg) => {
        removeOverlay();
        showStatus(msg, 'warn');
    }
});

setTimeout(removeOverlay, 6000);

// Responsive Drawer / Mobile Bottom Sheet Toggle
function setDrawerOpen(open) {
    state.drawerOpen = Boolean(open);
    drawer.classList.toggle('is-open', state.drawerOpen);
    drawer.classList.toggle('is-collapsed', !state.drawerOpen);
    if (drawerToggleDesktop) {
        drawerToggleDesktop.setAttribute('aria-expanded', String(state.drawerOpen));
    }
}

setDrawerOpen(state.drawerOpen);

drawerToggleDesktop?.addEventListener('click', () => setDrawerOpen(!state.drawerOpen));
sheetHandle?.addEventListener('click', () => setDrawerOpen(!state.drawerOpen));

// Theme Toggle (Native Mapbox light-v11 / dark-v11 — zero errors!)
function applyTheme(darkMode) {
    state.isDarkMode = darkMode;
    document.body.classList.toggle('dark-theme', darkMode);
    if (themeBtn) {
        themeBtn.textContent = darkMode ? '☀ Light' : '☾ Dark';
        themeBtn.setAttribute('aria-pressed', String(darkMode));
    }
    quakeMap.setTheme(darkMode);
}

themeBtn?.addEventListener('click', () => applyTheme(!state.isDarkMode));

// 3D Globe / 2D Flat Map Toggle
projectionBtn?.addEventListener('click', () => {
    state.isGlobe = !state.isGlobe;
    quakeMap.setGlobeProjection(state.isGlobe);
    projectionBtn.textContent = state.isGlobe ? '3D Globe' : '2D Flat';
    projectionBtn.classList.toggle('pill-active', state.isGlobe);
});

// Quick Camera Presets (never hide other regions!)
const CAMERA_PRESETS = {
    world: { lon: 35, lat: 20, zoom: 1.8 },
    india: { lon: 79.0, lat: 22.5, zoom: 4.3 },
    pacific: { lon: 145, lat: 20, zoom: 2.3 },
    himalaya: { lon: 84.0, lat: 29.5, zoom: 4.9 }
};

document.querySelectorAll('[data-camera]').forEach((btn) => {
    btn.addEventListener('click', () => {
        const preset = CAMERA_PRESETS[btn.dataset.camera];
        if (preset) {
            quakeMap.flyTo(preset.lon, preset.lat, preset.zoom);
        }
    });
});

// Tab Navigation (Feed | Layers & Filter | Forecast)
const tabButtons = document.querySelectorAll('[data-tab-btn]');
const tabPanels = document.querySelectorAll('[data-tab-panel]');

function switchTab(tabName) {
    state.activeTab = tabName;
    tabButtons.forEach((btn) => {
        const isActive = btn.dataset.tabBtn === tabName;
        btn.classList.toggle('tab-active', isActive);
        btn.setAttribute('aria-selected', String(isActive));
    });
    tabPanels.forEach((panel) => {
        panel.classList.toggle('hidden', panel.dataset.tabPanel !== tabName);
    });
    if (tabName === 'forecast') {
        renderForecastPanel();
    }
}

tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
        if (!state.drawerOpen) setDrawerOpen(true);
        switchTab(btn.dataset.tabBtn);
    });
});

// Build Working Map Layer Checkboxes (100% local GeoJSON — all 6 work reliably!)
function buildLayerControls() {
    if (!layersContainer) return;
    layersContainer.textContent = '';

    for (const layer of TOGGLEABLE_LAYERS) {
        const id = `layer-${layer.id.toLowerCase().replace(/\s+/g, '-')}`;
        const input = document.createElement('input');
        input.id = id;
        input.type = 'checkbox';
        input.checked = quakeMap.getLayerVisibility(layer.id);
        input.dataset.layerId = layer.id;

        const label = document.createElement('label');
        label.htmlFor = id;
        label.textContent = layer.label;

        input.addEventListener('change', () => {
            quakeMap.setLayerVisibility(layer.id, input.checked);
            if (layer.id === 'ETAS Forecast Heatmap') {
                const quick = document.getElementById('etas-quick-toggle');
                if (quick) quick.checked = input.checked;
            }
        });

        layersContainer.appendChild(el('div', { className: 'layer-toggle-item' }, [input, label]));
    }
}

document.getElementById('etas-quick-toggle')?.addEventListener('change', (e) => {
    quakeMap.setLayerVisibility('ETAS Forecast Heatmap', e.target.checked);
    const cb = layersContainer.querySelector('input[data-layer-id="ETAS Forecast Heatmap"]');
    if (cb) cb.checked = e.target.checked;
});

// Magnitude severity color class
function magBadgeClass(mag) {
    if (mag === null || mag === undefined) return 'mag-na';
    if (mag >= 6.0) return 'mag-high';
    if (mag >= 4.5) return 'mag-med';
    if (mag >= 2.5) return 'mag-low';
    return 'mag-minor';
}

// Render Live Searchable Feed (Global + India unified)
function renderFeedList() {
    if (!feedList) return;
    feedList.textContent = '';

    const query = state.feedSearch.trim().toLowerCase();
    let list = state.currentData.features || [];

    if (query) {
        list = list.filter((f) => {
            const place = (f.properties.place || '').toLowerCase();
            const agency = (f.properties.sourceAgency || '').toLowerCase();
            return place.includes(query) || agency.includes(query) || (query === 'india' && f.properties.inIndiaRegion);
        });
    }

    const sorted = [...list].sort((a, b) => {
        if (state.feedSort === 'mag') {
            return (b.properties.mag ?? -9) - (a.properties.mag ?? -9);
        }
        return (b.properties.time || 0) - (a.properties.time || 0);
    });

    const visible = sorted.slice(0, 60);
    if (visible.length === 0) {
        feedList.appendChild(el('p', { className: 'empty-state', text: 'No earthquakes match your search.' }));
        return;
    }

    const frag = document.createDocumentFragment();
    for (const f of visible) {
        const p = f.properties || {};
        const [lon, lat, depth] = f.geometry.coordinates;

        const card = el('button', { className: 'quake-card', type: 'button' }, [
            el('span', { className: `mag-badge ${magBadgeClass(p.mag)}`, text: formatMag(p.mag) }),
            el('div', { className: 'quake-card-body' }, [
                el('div', { className: 'quake-card-place', text: p.place || 'Unknown location' }),
                el('div', { className: 'quake-card-meta' }, [
                    el('span', { text: `${formatTimeAgo(p.time)} · ${formatDepth(p.depth ?? depth)}` }),
                    el('span', { className: 'agency-tag', text: (p.sources || [p.sourceAgency || 'USGS']).join('+') })
                ])
            ])
        ]);

        card.addEventListener('click', () => {
            state.selectedQuake = f;
            quakeMap.flyTo(lon, lat, 6.0);
            if (window.innerWidth < 768) setDrawerOpen(false);
        });

        frag.appendChild(card);
    }
    feedList.appendChild(frag);
}

feedSearchInput?.addEventListener('input', (e) => {
    state.feedSearch = e.target.value || '';
    renderFeedList();
});

feedSortSelect?.addEventListener('change', (e) => {
    state.feedSort = e.target.value;
    renderFeedList();
});

// Render Plain-English Cascade ETAS Forecast Panel
function renderForecastPanel() {
    const container = document.getElementById('forecast-content');
    if (!container) return;
    container.textContent = '';

    const features = state.currentData.features || [];
    const analytics = state.analytics || computeCatalogAnalytics(features);
    const target = state.selectedQuake || analytics.maxFeature;
    const oef = computeCascadeETASForecast(target, features, 400);

    if (!oef) {
        container.appendChild(
            el('p', { className: 'empty-state', text: 'Tap any earthquake on the 3D globe to run its Cascade ETAS aftershock forecast.' })
        );
        return;
    }

    quakeMap.showRuptureZone(oef.mainshock.lon, oef.mainshock.lat, oef.ruptureRadiusKm);

    // 1. Plain-English Risk Summary Card
    const riskBadge = el('span', { className: 'risk-pill', text: `${oef.riskLevel} Aftershock Risk` });
    riskBadge.style.backgroundColor = oef.riskColor;

    const targetBtn = el('button', {
        className: 'forecast-target-btn',
        type: 'button',
        text: `M ${formatMag(oef.mainshock.mag)} · ${oef.mainshock.place}`
    });
    targetBtn.addEventListener('click', () => {
        quakeMap.flyTo(oef.mainshock.lon, oef.mainshock.lat, 5.8);
        if (window.innerWidth < 768) setDrawerOpen(false);
    });

    const waveBtn = el('button', {
        className: 'secondary-action-btn',
        type: 'button',
        text: 'Simulate P-Wave & S-Wave Rings'
    });
    waveBtn.addEventListener('click', () => {
        quakeMap.simulateSeismicWaves(target);
        if (window.innerWidth < 768) setDrawerOpen(false);
        showStatus(`Simulating P-wave (6.0 km/s) & S-wave (3.5 km/s) from M ${formatMag(oef.mainshock.mag)}...`, 'info');
        setTimeout(() => showStatus(''), 9000);
    });

    container.appendChild(
        el('div', { className: 'forecast-hero-card' }, [
            el('div', { className: 'forecast-hero-top' }, [
                riskBadge,
                el('span', { className: 'forecast-regime-tag', text: oef.regime })
            ]),
            targetBtn,
            el('p', { className: 'forecast-plain-summary', text: oef.summaryText }),
            el('div', { className: 'forecast-meta-line', text: `Aftershock zone radius: ~${oef.ruptureRadiusKm} km · ${oef.calibrated ? `Calibrated with ${oef.observedAftershocks} observed aftershocks` : 'Regional tectonic prior (Page et al. 2016)'}` }),
            waveBtn
        ])
    );

    // 2. Visual Probability Bars (24h / 7d / 30d) with 95% Expected Count Range
    const windowsCard = el('div', { className: 'forecast-card' }, [
        el('div', { className: 'card-title', text: 'Chance of Aftershocks (400 Cascade ETAS Runs)' })
    ]);

    for (const w of oef.forecasts) {
        const rows = w.byMag.map((m) => {
            const barFill = el('div', { className: 'prob-bar-fill' });
            barFill.style.width = `${Math.max(2, m.probabilityPct)}%`;
            if (m.probabilityPct >= 60) barFill.style.backgroundColor = '#dc2626';
            else if (m.probabilityPct >= 25) barFill.style.backgroundColor = '#f97316';
            else barFill.style.backgroundColor = '#0284c7';

            return el('div', { className: 'prob-bar-row' }, [
                el('span', { className: 'prob-label', text: `M ${m.mag}+` }),
                el('div', { className: 'prob-bar-track' }, [barFill]),
                el('span', { className: 'prob-pct', text: `${m.probabilityPct}%` }),
                el('span', { className: 'prob-range', text: `(${m.rangeLabel})` })
            ]);
        });

        windowsCard.appendChild(
            el('div', { className: 'forecast-window-block' }, [
                el('div', { className: 'window-header' }, [
                    el('span', { text: w.window }),
                    el('span', { className: 'window-hint', text: 'Chance (95% count)' })
                ]),
                ...rows
            ])
        );
    }
    container.appendChild(windowsCard);

    // 3. 14-Day Omori-Utsu Decay Chart
    container.appendChild(buildDecayChartCard(oef.decayCurve, oef.curveMag));

    // 4. Top Active Global Hotspots right now (clickable)
    if (analytics.hotspots && analytics.hotspots.length > 0) {
        const hotspotCard = el('div', { className: 'forecast-card' }, [
            el('div', { className: 'card-title', text: 'Top Active Seismic Hotspots (Past 7d)' })
        ]);
        for (const hf of analytics.hotspots) {
            const btn = el('button', { className: 'hotspot-btn', type: 'button' }, [
                el('span', { className: `mag-badge ${magBadgeClass(hf.properties.mag)}`, text: formatMag(hf.properties.mag) }),
                el('span', { className: 'hotspot-place', text: hf.properties.place || 'Active Cluster' }),
                el('span', { className: 'hotspot-go', text: 'Forecast →' })
            ]);
            btn.addEventListener('click', () => {
                state.selectedQuake = hf;
                const [lon, lat] = hf.geometry.coordinates;
                quakeMap.flyTo(lon, lat, 5.8);
                renderForecastPanel();
            });
            hotspotCard.appendChild(btn);
        }
        container.appendChild(hotspotCard);
    }

    // 5. Collapsible Scientific Honesty & Methodology Note
    const bStr = analytics.bValue !== null ? `${analytics.bValue} ± ${analytics.bSigma ?? 0}` : 'N/A';
    const details = document.createElement('details');
    details.className = 'science-details';
    details.appendChild(el('summary', { text: 'How this forecast works (Scientific Note)' }));
    details.appendChild(
        el('p', {
            text: `No system on Earth can predict the exact date, location, and magnitude of a future mainshock. Following 2026 CSEP benchmarks (EarthquakeNPP), this app runs ${oef.numSimulations} Monte Carlo Cascade ETAS simulations per event (modeling primary + secondary aftershocks, avg ${oef.avgCascadedOffspring} secondary triggers) calibrated with Page et al. (2016) tectonic priors. Global catalog Gutenberg-Richter b-value: ${bStr} (${analytics.stressRegime}).`
        })
    );
    container.appendChild(details);
}

function buildDecayChartCard(decayCurve, curveMag) {
    const card = el('div', { className: 'forecast-card' }, [
        el('div', { className: 'card-title', text: `14-Day Aftershock Decay (Expected M ${curveMag}+ / Day)` })
    ]);

    const svgNS = 'http://www.w3.org/2000/svg';
    const w = 290;
    const h = 68;
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.setAttribute('class', 'decay-svg');

    const maxVal = Math.max(...decayCurve.map((d) => d.expectedCount), 0.05);
    const barW = (w - 16) / decayCurve.length;

    decayCurve.forEach((d, i) => {
        const barH = Math.max(2, (d.expectedCount / maxVal) * (h - 22));
        const rect = document.createElementNS(svgNS, 'rect');
        rect.setAttribute('x', (8 + i * barW + 2).toFixed(1));
        rect.setAttribute('y', (h - 14 - barH).toFixed(1));
        rect.setAttribute('width', Math.max(4, barW - 4).toFixed(1));
        rect.setAttribute('height', barH.toFixed(1));
        rect.setAttribute('rx', '2');
        rect.setAttribute('fill', '#3b82f6');
        rect.setAttribute('opacity', String((1 - i * 0.045).toFixed(2)));
        const title = document.createElementNS(svgNS, 'title');
        title.textContent = `Day ${d.day}: ~${d.expectedCount} expected M ${curveMag}+`;
        rect.appendChild(title);
        svg.appendChild(rect);
    });

    const axisLabels = el('div', { className: 'decay-axis' }, [
        el('span', { text: 'Day 1 (Highest)' }),
        el('span', { text: 'Day 7' }),
        el('span', { text: 'Day 14 (Fading)' })
    ]);

    card.appendChild(svg);
    card.appendChild(axisLabels);
    return card;
}

// Unified Dataset Update Pipeline
function applyDataset(data, label, showTimeAgo = true) {
    state.currentData = data;
    state.analytics = computeCatalogAnalytics(data.features);
    state.selectedQuake = state.analytics.maxFeature || data.features[0] || null;

    quakeMap.setEarthquakes(data, showTimeAgo);
    quakeMap.setETASHeatmap(buildETASHeatmapGeoJSON(data.features));

    const total = data.features.length;
    const indiaCount = data.metadata.indiaCount || 0;
    const peakMag = state.analytics.maxFeature ? `M ${formatMag(state.analytics.maxFeature.properties.mag)}` : 'N/A';
    const agencies = (data.metadata.agencies || ['USGS']).join(' + ');

    if (hudTotal) hudTotal.textContent = total.toLocaleString();
    if (hudIndia) hudIndia.textContent = indiaCount.toLocaleString();
    if (hudPeak) hudPeak.textContent = peakMag;
    if (hudAgencies) hudAgencies.textContent = `${label} · ${agencies}`;
    if (sheetSummary) sheetSummary.textContent = `${total.toLocaleString()} quakes (${indiaCount} India) · Peak ${peakMag}`;

    renderFeedList();
    if (state.activeTab === 'forecast') {
        renderForecastPanel();
    }
}

function beginRequest() {
    if (state.activeController) state.activeController.abort();
    state.activeController = new AbortController();
    return state.activeController.signal;
}

async function loadUnifiedPeriod(period = 'month') {
    const signal = beginRequest();
    state.currentPeriod = period;
    setFormFeedback('');
    showStatus('Syncing global + India seismic feeds...', 'info');

    const labels = {
        day: 'Past 24 Hours',
        week: 'Past 7 Days',
        month: 'Past 30 Days'
    };

    try {
        const data = await fetchUnifiedGlobalFeed(period, signal);
        applyDataset(data, labels[period] || 'Past 30 Days', true);
        showStatus('');
    } catch (err) {
        if (err.name === 'AbortError') return;
        showStatus(err.message || 'Failed to load seismic feeds.', 'error');
    }
}

// Quick timeframe pills
document.querySelectorAll('[data-period]').forEach((btn) => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('[data-period]').forEach((b) => b.classList.remove('pill-active'));
        btn.classList.add('pill-active');
        loadUnifiedPeriod(btn.dataset.period);
    });
});

// Custom Date & Magnitude Filter (Global + India unified!)
filterForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const raw = Object.fromEntries(new FormData(e.target).entries());
    const validation = validateFilterQuery(raw);
    if (!validation.valid) {
        setFormFeedback(validation.error, true);
        return;
    }

    setFormFeedback('');
    const signal = beginRequest();
    showStatus('Querying global & Indian catalogs...', 'info');

    try {
        const data = await fetchUnifiedCustomRange(validation, signal);
        let label = `${formatDateInputLabel(validation.start)} – ${formatDateInputLabel(validation.end)}`;
        if (validation.minMag !== null && validation.maxMag !== null) {
            label += ` (M ${validation.minMag.toFixed(1)}–${validation.maxMag.toFixed(1)})`;
        } else if (validation.minMag !== null) {
            label += ` (M ≥${validation.minMag.toFixed(1)})`;
        } else if (validation.maxMag !== null) {
            label += ` (M ≤${validation.maxMag.toFixed(1)})`;
        }
        applyDataset(data, label, false);
        showStatus('');
    } catch (err) {
        if (err.name === 'AbortError') return;
        setFormFeedback(err.message || 'Catalog query failed.', true);
        showStatus('');
    }
});

// CSV Export
document.getElementById('export-csv-btn')?.addEventListener('click', () => {
    const features = state.currentData.features || [];
    if (features.length === 0) {
        showStatus('No earthquakes loaded to export.', 'warn');
        return;
    }
    const csv = featuresToCSV(features);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quake_global_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
});

// Initialize
buildLayerControls();
loadUnifiedPeriod('month');

// Auto-refresh when tab is visible
if (CONFIG.autoRefreshMs > 0) {
    setInterval(() => {
        if (document.visibilityState === 'visible') {
            loadUnifiedPeriod(state.currentPeriod);
        }
    }, CONFIG.autoRefreshMs);
}
