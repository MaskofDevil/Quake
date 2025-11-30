// Zero-Error 3D Globe Mapbox GL JS Controller
// - 100% self-contained local GeoJSON layers (ZERO broken third-party account 403/404 tile errors!)
// - 3D Globe projection with Light/Dark atmospheric fog + 2D Flat toggle
// - Clean Light <-> Dark theme switching with automatic layer restoration
// - Real-time P-Wave (6.0 km/s) & S-Wave (3.5 km/s) propagation animation
// - XSS-safe hover & click popups

import { CONFIG } from '../../config.js';
import {
    GSN_STATIONS_GEOJSON,
    INDIA_SEISMIC_ZONES_GEOJSON,
    OROGENS_GEOJSON,
    PB2002_REMOTE_URL,
    TECTONIC_PLATES_FALLBACK,
    VOLCANOES_GEOJSON
} from '../data/geoLayers.js';
import { el, formatDateDMY, formatDepth, formatMag, formatTimeAgo, formatWeekdayTime } from './utils.js';

const EMPTY_FC = { type: 'FeatureCollection', features: [] };

const LIGHT_PAINT = {
    color: ['case', ['==', ['get', 'mag'], null], '#64748b', ['interpolate', ['linear'], ['get', 'mag'], 1.5, '#facc15', 3.5, '#fb923c', 5.0, '#f97316', 6.5, '#dc2626']],
    stroke: ['case', ['==', ['get', 'mag'], null], '#334155', ['interpolate', ['linear'], ['get', 'mag'], 1.5, '#ca8a04', 3.5, '#ea580c', 5.0, '#c2410c', 6.5, '#991b1b']]
};

const DARK_PAINT = {
    color: ['case', ['==', ['get', 'mag'], null], '#94a3b8', ['interpolate', ['linear'], ['get', 'mag'], 1.5, '#38bdf8', 3.5, '#06b6d4', 5.0, '#f97316', 6.5, '#ef4444']],
    stroke: ['case', ['==', ['get', 'mag'], null], '#cbd5e1', ['interpolate', ['linear'], ['get', 'mag'], 1.5, '#0284c7', 3.5, '#0891b2', 5.0, '#ea580c', 6.5, '#dc2626']]
};

export const TOGGLEABLE_LAYERS = [
    { id: 'Tectonic Plates', label: 'Tectonic Plates', defaultVisible: false },
    { id: 'Orogens', label: 'Orogenic Belts', defaultVisible: false },
    { id: 'Volcanoes', label: 'Active Volcanoes', defaultVisible: false },
    { id: 'Global Seismic Network', label: 'GSN Seismic Stations', defaultVisible: false },
    { id: 'India Seismic Zones', label: 'India BIS Seismic Zones (IV–V)', defaultVisible: false },
    { id: 'ETAS Forecast Heatmap', label: 'ETAS Seismic Hazard Heatmap', defaultVisible: false }
];

function createCirclePolygon(lon, lat, radiusKm, steps = 56) {
    const coords = [];
    const earthR = 6371;
    const latRad = (lat * Math.PI) / 180;
    const lonRad = (lon * Math.PI) / 180;
    const d = Math.max(0.5, radiusKm) / earthR;

    for (let i = 0; i <= steps; i++) {
        const bearing = (i / steps) * 2 * Math.PI;
        const pLat = Math.asin(
            Math.sin(latRad) * Math.cos(d) + Math.cos(latRad) * Math.sin(d) * Math.cos(bearing)
        );
        const pLon =
            lonRad +
            Math.atan2(
                Math.sin(bearing) * Math.sin(d) * Math.cos(latRad),
                Math.cos(d) - Math.sin(latRad) * Math.sin(pLat)
            );
        coords.push([(pLon * 180) / Math.PI, (pLat * 180) / Math.PI]);
    }
    return {
        type: 'Feature',
        geometry: { type: 'Polygon', coordinates: [coords] },
        properties: {}
    };
}

/**
 * Create a crisp programmatic volcano triangle icon (ImageData) so it never fails to load.
 */
function createVolcanoIconData(size = 24) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.beginPath();
    ctx.moveTo(size / 2, 3);
    ctx.lineTo(size - 3, size - 4);
    ctx.lineTo(3, size - 4);
    ctx.closePath();
    ctx.fillStyle = '#ef4444';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    return ctx.getImageData(0, 0, size, size);
}

export class QuakeMap {
    constructor({ onSelectQuake, onSimulateWaves, onMapReady, onMapError }) {
        this.onSelectQuake = onSelectQuake;
        this.onSimulateWaves = onSimulateWaves;
        this.onMapReady = onMapReady;
        this.onMapError = onMapError;

        this.isDarkMode = false;
        this.isGlobe = true;
        this.showTimeAgo = true;
        this.isReady = false;
        this.isSwitchingStyle = false;

        this.currentEarthquakes = EMPTY_FC;
        this.currentETAS = EMPTY_FC;
        this.currentRupture = EMPTY_FC;
        this.currentPlates = TECTONIC_PLATES_FALLBACK;
        this.waveAnimFrame = null;

        this.layerVisibility = new Map(
            TOGGLEABLE_LAYERS.map((l) => [l.id, l.defaultVisible ? 'visible' : 'none'])
        );

        this.hoverPopup = new mapboxgl.Popup({
            closeButton: false,
            closeOnClick: false,
            maxWidth: '250px'
        });
        this.clickPopup = new mapboxgl.Popup({
            closeButton: true,
            closeOnClick: true,
            maxWidth: '280px'
        });

        this._initMap();
        this._upgradeTectonicPlatesInBackground();
    }

    hasValidToken() {
        const t = CONFIG.mapboxToken;
        return typeof t === 'string' && t.trim().length > 20 && !t.includes('YOUR_NEW_MAPBOX_TOKEN');
    }

    /**
     * Silently upgrade bundled plate boundaries to full high-res PB2002 GeoJSON if reachable.
     */
    async _upgradeTectonicPlatesInBackground() {
        try {
            const res = await fetch(PB2002_REMOTE_URL);
            if (!res.ok) return;
            const data = await res.json();
            if (data && data.type === 'FeatureCollection' && Array.isArray(data.features)) {
                this.currentPlates = data;
                const src = this.map && this.map.getSource('tectonic-plates');
                if (src) src.setData(data);
            }
        } catch {
            // Silently keep bundled TECTONIC_PLATES_FALLBACK — zero user-facing error!
        }
    }

    _initMap() {
        mapboxgl.accessToken = CONFIG.mapboxToken;

        this.map = new mapboxgl.Map({
            container: 'map',
            style: 'mapbox://styles/mapbox/light-v11',
            projection: 'globe',
            center: [78, 22],
            zoom: 2.0,
            logoPosition: 'bottom-right',
            attributionControl: true
        });

        this.map.addControl(
            new mapboxgl.NavigationControl({ showCompass: true }),
            'top-right'
        );

        if (typeof MapboxGeocoder !== 'undefined') {
            this.map.addControl(
                new MapboxGeocoder({
                    accessToken: mapboxgl.accessToken,
                    mapboxgl: mapboxgl,
                    placeholder: 'Search city, country, or region...',
                    marker: false,
                    collapsed: window.innerWidth < 768
                }),
                'top-left'
            );
        }

        this._bindInteractionEvents();

        this.map.on('style.load', () => {
            this.isSwitchingStyle = false;
            this._applyAtmosphere();
            this.map.setProjection(this.isGlobe ? 'globe' : 'mercator');
            this._setupSourcesAndLayers();
        });

        this.map.once('load', () => {
            this.isReady = true;
            if (this.onMapReady) this.onMapReady();
        });

        this.map.on('error', (e) => {
            // Ignore benign abort/tile errors during rapid theme switches
            if (this.isSwitchingStyle) return;
            const status = e && e.error && e.error.status;
            const msg = e && e.error && e.error.message ? e.error.message : '';
            if (msg.includes('AbortError') || status === 404) return;
            if (!this.hasValidToken() && this.onMapError) {
                this.onMapError('Add your Mapbox public token in config.js to render map tiles.');
            } else if (status === 401 || status === 403) {
                if (this.onMapError) this.onMapError('Mapbox token unauthorized (401/403). Check config.js.');
            }
        });
    }

    _applyAtmosphere() {
        if (!this.isGlobe) {
            this.map.setFog(null);
            return;
        }
        if (this.isDarkMode) {
            this.map.setFog({
                color: 'rgb(15, 23, 42)',
                'high-color': 'rgb(30, 58, 138)',
                'horizon-blend': 0.04,
                'space-color': 'rgb(5, 8, 18)',
                'star-intensity': 0.7
            });
        } else {
            this.map.setFog({
                color: 'rgb(220, 232, 248)',
                'high-color': 'rgb(115, 165, 235)',
                'horizon-blend': 0.03,
                'space-color': 'rgb(18, 28, 48)',
                'star-intensity': 0.25
            });
        }
    }

    _setupSourcesAndLayers() {
        const map = this.map;
        const palette = this.isDarkMode ? DARK_PAINT : LIGHT_PAINT;

        // 1. Orogenic Belts (local GeoJSON — always works!)
        if (!map.getSource('orogens')) {
            map.addSource('orogens', { type: 'geojson', data: OROGENS_GEOJSON });
        }
        if (!map.getLayer('Orogens')) {
            map.addLayer({
                id: 'Orogens',
                type: 'fill',
                source: 'orogens',
                layout: { visibility: this.layerVisibility.get('Orogens') || 'none' },
                paint: {
                    'fill-color': this.isDarkMode ? '#38bdf8' : '#d97706',
                    'fill-opacity': 0.28,
                    'fill-outline-color': this.isDarkMode ? '#7dd3fc' : '#b45309'
                }
            });
        }

        // 2. India BIS Seismic Zones (IV & V)
        if (!map.getSource('india-seismic-zones')) {
            map.addSource('india-seismic-zones', { type: 'geojson', data: INDIA_SEISMIC_ZONES_GEOJSON });
        }
        if (!map.getLayer('India Seismic Zones')) {
            map.addLayer({
                id: 'India Seismic Zones',
                type: 'fill',
                source: 'india-seismic-zones',
                layout: { visibility: this.layerVisibility.get('India Seismic Zones') || 'none' },
                paint: {
                    'fill-color': ['match', ['get', 'zone'], 'Zone V (Very High Damage Risk)', '#dc2626', '#f59e0b'],
                    'fill-opacity': 0.26,
                    'fill-outline-color': '#ef4444'
                }
            });
        }

        // 3. Tectonic Plates (bundled + PB2002 live upgrade — always works!)
        if (!map.getSource('tectonic-plates')) {
            map.addSource('tectonic-plates', { type: 'geojson', data: this.currentPlates });
        }
        if (!map.getLayer('Tectonic Plates')) {
            map.addLayer({
                id: 'Tectonic Plates',
                type: 'line',
                source: 'tectonic-plates',
                layout: {
                    visibility: this.layerVisibility.get('Tectonic Plates') || 'none',
                    'line-join': 'round',
                    'line-cap': 'round'
                },
                paint: {
                    'line-color': this.isDarkMode ? '#f59e0b' : '#ea580c',
                    'line-opacity': 0.85,
                    'line-width': 2
                }
            });
        }

        // 4. ETAS Hazard Heatmap
        if (!map.getSource('etas-heatmap')) {
            map.addSource('etas-heatmap', { type: 'geojson', data: this.currentETAS });
        }
        if (!map.getLayer('ETAS Forecast Heatmap')) {
            map.addLayer({
                id: 'ETAS Forecast Heatmap',
                type: 'heatmap',
                source: 'etas-heatmap',
                layout: { visibility: this.layerVisibility.get('ETAS Forecast Heatmap') || 'none' },
                paint: {
                    'heatmap-weight': ['interpolate', ['linear'], ['get', 'etasIntensity'], 0, 0, 1, 1],
                    'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 0, 1.1, 8, 3.2],
                    'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 0, 18, 6, 38],
                    'heatmap-opacity': 0.72,
                    'heatmap-color': [
                        'interpolate', ['linear'], ['heatmap-density'],
                        0, 'rgba(33, 102, 172, 0)',
                        0.2, 'rgba(56, 189, 248, 0.55)',
                        0.45, 'rgba(250, 204, 21, 0.75)',
                        0.7, 'rgba(249, 115, 22, 0.88)',
                        1, 'rgba(220, 38, 38, 0.95)'
                    ]
                }
            });
        }

        // 5. Global Seismic Network Stations (local GeoJSON — always works!)
        if (!map.getSource('stations')) {
            map.addSource('stations', { type: 'geojson', data: GSN_STATIONS_GEOJSON });
        }
        if (!map.getLayer('Global Seismic Network')) {
            map.addLayer({
                id: 'Global Seismic Network',
                type: 'circle',
                source: 'stations',
                layout: { visibility: this.layerVisibility.get('Global Seismic Network') || 'none' },
                paint: {
                    'circle-color': '#22c55e',
                    'circle-radius': 4.5,
                    'circle-stroke-color': '#ffffff',
                    'circle-stroke-width': 1.2
                }
            });
        }

        // 6. Active Volcanoes (programmatic vector icon + local GeoJSON — always works!)
        if (!map.hasImage('volcano-tri')) {
            map.addImage('volcano-tri', createVolcanoIconData(24));
        }
        if (!map.getSource('volcanoes')) {
            map.addSource('volcanoes', { type: 'geojson', data: VOLCANOES_GEOJSON });
        }
        if (!map.getLayer('Volcanoes')) {
            map.addLayer({
                id: 'Volcanoes',
                type: 'symbol',
                source: 'volcanoes',
                layout: {
                    'icon-image': 'volcano-tri',
                    'icon-size': 0.78,
                    'icon-allow-overlap': true,
                    visibility: this.layerVisibility.get('Volcanoes') || 'none'
                }
            });
        }

        // 7. Rupture Zone & Seismic P/S Wave Simulation Layers
        if (!map.getSource('rupture-zone')) {
            map.addSource('rupture-zone', { type: 'geojson', data: this.currentRupture });
        }
        if (!map.getLayer('rupture-zone-fill')) {
            map.addLayer({
                id: 'rupture-zone-fill',
                type: 'fill',
                source: 'rupture-zone',
                paint: { 'fill-color': '#3b82f6', 'fill-opacity': 0.14 }
            });
            map.addLayer({
                id: 'rupture-zone-line',
                type: 'line',
                source: 'rupture-zone',
                paint: { 'line-color': '#3b82f6', 'line-width': 1.8, 'line-dasharray': [3, 2] }
            });
        }

        if (!map.getSource('seismic-waves')) {
            map.addSource('seismic-waves', { type: 'geojson', data: EMPTY_FC });
        }
        if (!map.getLayer('seismic-waves-line')) {
            map.addLayer({
                id: 'seismic-waves-line',
                type: 'line',
                source: 'seismic-waves',
                paint: {
                    'line-color': ['match', ['get', 'wave'], 'P', '#06b6d4', '#ef4444'],
                    'line-width': 2.5,
                    'line-opacity': ['coalesce', ['get', 'opacity'], 0.85]
                }
            });
        }

        // 8. Persistent Unified Earthquakes Layer (Global + India seamlessly merged!)
        if (!map.getSource('earthquakes')) {
            map.addSource('earthquakes', { type: 'geojson', data: this.currentEarthquakes });
        }
        if (!map.getLayer('earthquakes')) {
            map.addLayer({
                id: 'earthquakes',
                type: 'circle',
                source: 'earthquakes',
                paint: {
                    'circle-blur': 0.25,
                    'circle-color': palette.color,
                    'circle-opacity': 0.72,
                    'circle-radius': [
                        'interpolate', ['linear'], ['coalesce', ['get', 'mag'], 1],
                        1, 3.2,
                        2.5, 4.5,
                        4.0, 6.5,
                        5.5, 9.5,
                        7.0, 14,
                        8.5, 20
                    ],
                    'circle-stroke-color': palette.stroke,
                    'circle-stroke-width': 1
                }
            });
        }
    }

    _normalizeLng(e, coords) {
        const out = coords.slice();
        while (Math.abs(e.lngLat.lng - out[0]) > 180) {
            out[0] += e.lngLat.lng > out[0] ? 360 : -360;
        }
        return out;
    }

    _bindInteractionEvents() {
        const map = this.map;

        map.on('mouseenter', 'earthquakes', (e) => {
            map.getCanvas().style.cursor = 'pointer';
            const f = e.features && e.features[0];
            if (!f) return;

            const coords = this._normalizeLng(e, f.geometry.coordinates);
            const p = f.properties || {};
            const depthVal = p.depth !== undefined ? p.depth : f.geometry.coordinates[2];

            const timeNodes = this.showTimeAgo
                ? [el('strong', { text: formatTimeAgo(p.time) })]
                : [el('strong', { text: `${formatWeekdayTime(p.time)} · ${formatDateDMY(p.time)}` })];

            const content = el('div', { className: 'popup' }, [
                el('span', { className: 'popup-head', text: `M ${formatMag(p.mag)}` }),
                el('span', { className: 'popup-text' }, [
                    el('span', { className: 'popup-place', text: p.place || 'Unknown location' }),
                    el('span', { className: 'popup-meta', text: `Depth ${formatDepth(depthVal)} · ${p.sourceAgency || 'USGS'}` }),
                    ...timeNodes
                ])
            ]);
            this.hoverPopup.setLngLat(coords).setDOMContent(content).addTo(map);
        });

        map.on('mouseleave', 'earthquakes', () => {
            map.getCanvas().style.cursor = '';
            this.hoverPopup.remove();
        });

        map.on('click', 'earthquakes', (e) => {
            const f = e.features && e.features[0];
            if (!f) return;

            this.hoverPopup.remove();
            const coords = this._normalizeLng(e, f.geometry.coordinates);
            const p = f.properties || {};
            const depthVal = p.depth !== undefined ? Number(p.depth) : Number(f.geometry.coordinates[2]);

            const normalizedFeature = {
                type: 'Feature',
                id: f.id || p.id || `evt_${p.time}`,
                geometry: { type: 'Point', coordinates: [f.geometry.coordinates[0], f.geometry.coordinates[1], depthVal] },
                properties: {
                    ...p,
                    mag: p.mag !== null && p.mag !== undefined ? Number(p.mag) : null,
                    time: Number(p.time),
                    depth: depthVal
                }
            };

            const forecastBtn = el('button', {
                className: 'popup-btn primary',
                type: 'button',
                text: 'Aftershock Forecast'
            });
            forecastBtn.addEventListener('click', () => {
                if (this.onSelectQuake) this.onSelectQuake(normalizedFeature);
            });

            const waveBtn = el('button', {
                className: 'popup-btn secondary',
                type: 'button',
                text: 'Simulate P/S Waves'
            });
            waveBtn.addEventListener('click', () => {
                this.simulateSeismicWaves(normalizedFeature);
                if (this.onSimulateWaves) this.onSimulateWaves(normalizedFeature);
            });

            const linkNodes = [];
            if (p.url) {
                linkNodes.push(
                    el('a', {
                        className: 'popup-link',
                        href: p.url,
                        target: '_blank',
                        rel: 'noopener noreferrer',
                        text: `Official ${p.sourceAgency || 'USGS'} Report ↗`
                    })
                );
            }

            const badges = [];
            if (Number(p.tsunami) === 1) {
                badges.push(el('span', { className: 'popup-badge tsunami', text: 'Tsunami Advisory' }));
            }

            const detailDom = el('div', { className: 'popup-detail' }, [
                el('div', { className: 'popup-detail-top' }, [
                    el('span', { className: 'popup-head', text: `M ${formatMag(p.mag)}` }),
                    el('span', { className: 'popup-detail-place', text: p.place || 'Unknown location' })
                ]),
                ...badges,
                el('div', { className: 'popup-detail-meta', text: `Depth: ${formatDepth(depthVal)} · ${formatWeekdayTime(p.time)} (${formatDateDMY(p.time)})` }),
                el('div', { className: 'popup-btn-row' }, [forecastBtn, waveBtn]),
                ...linkNodes
            ]);

            this.clickPopup.setLngLat(coords).setDOMContent(detailDom).addTo(map);
        });

        // Hover popups for Volcanoes, GSN Stations, Orogens, Tectonic Plates, and India Zones
        const bindSimpleHover = (layerId, buildDom) => {
            map.on('mouseenter', layerId, (e) => {
                map.getCanvas().style.cursor = 'pointer';
                const f = e.features && e.features[0];
                if (!f) return;
                const lngLat = f.geometry.type === 'Point'
                    ? this._normalizeLng(e, f.geometry.coordinates)
                    : e.lngLat;
                this.hoverPopup.setLngLat(lngLat).setDOMContent(buildDom(f.properties || {})).addTo(map);
            });
            map.on('mouseleave', layerId, () => {
                map.getCanvas().style.cursor = '';
                this.hoverPopup.remove();
            });
        };

        bindSimpleHover('Volcanoes', (p) =>
            el('div', { className: 'popup' }, [
                el('span', { className: 'popup-text' }, [
                    el('strong', { text: p.V_Name || 'Volcano' }),
                    el('span', { className: 'popup-meta', text: p.Country || '' })
                ])
            ])
        );

        bindSimpleHover('Global Seismic Network', (p) =>
            el('div', { className: 'popup' }, [
                el('span', { className: 'popup-text' }, [
                    el('strong', { text: p.name || 'GSN Station' }),
                    el('span', { className: 'popup-meta', text: p.host || '' })
                ])
            ])
        );

        bindSimpleHover('Orogens', (p) =>
            el('div', { className: 'popup' }, [
                el('span', { className: 'popup-text' }, [
                    el('strong', { text: p.name || 'Orogenic Belt' }),
                    el('span', { className: 'popup-meta', text: p.type || '' })
                ])
            ])
        );

        bindSimpleHover('India Seismic Zones', (p) =>
            el('div', { className: 'popup' }, [
                el('span', { className: 'popup-text' }, [
                    el('strong', { text: p.name || 'Seismic Zone' }),
                    el('span', { className: 'popup-meta', text: p.zone || '' }),
                    el('span', { className: 'popup-meta', text: p.details || '' })
                ])
            ])
        );
    }

    /**
     * Animate educational P-wave (6.0 km/s) and S-wave (3.5 km/s) propagation rings
     * around any selected earthquake (10x accelerated so users see regional travel).
     */
    simulateSeismicWaves(feature) {
        if (this.waveAnimFrame) {
            cancelAnimationFrame(this.waveAnimFrame);
            this.waveAnimFrame = null;
        }
        const [lon, lat] = feature.geometry.coordinates;
        this.flyTo(lon, lat, 5.2);

        const startTs = performance.now();
        const durationMs = 9000;
        const speedMultiplier = 12; // 12x real-time crustal propagation

        const step = (now) => {
            const elapsedSec = (now - startTs) / 1000;
            const simSec = elapsedSec * speedMultiplier;
            const pRadiusKm = simSec * 6.0; // P-wave ~6.0 km/s
            const sRadiusKm = simSec * 3.5; // S-wave ~3.5 km/s
            const opacity = Math.max(0, 1 - elapsedSec / (durationMs / 1000));

            const src = this.map.getSource('seismic-waves');
            if (src) {
                const pPoly = createCirclePolygon(lon, lat, pRadiusKm, 64);
                pPoly.properties = { wave: 'P', opacity };
                const sPoly = createCirclePolygon(lon, lat, sRadiusKm, 64);
                sPoly.properties = { wave: 'S', opacity };
                src.setData({ type: 'FeatureCollection', features: [pPoly, sPoly] });
            }

            if (now - startTs < durationMs) {
                this.waveAnimFrame = requestAnimationFrame(step);
            } else {
                this.waveAnimFrame = null;
                if (src) src.setData(EMPTY_FC);
            }
        };
        this.waveAnimFrame = requestAnimationFrame(step);
    }

    setEarthquakes(geojson, showTimeAgo = true) {
        this.currentEarthquakes = geojson || EMPTY_FC;
        this.showTimeAgo = showTimeAgo;
        const src = this.map.getSource('earthquakes');
        if (src) src.setData(this.currentEarthquakes);
    }

    setETASHeatmap(etasGeojson) {
        this.currentETAS = etasGeojson || EMPTY_FC;
        const src = this.map.getSource('etas-heatmap');
        if (src) src.setData(this.currentETAS);
    }

    showRuptureZone(lon, lat, radiusKm) {
        this.currentRupture = {
            type: 'FeatureCollection',
            features: [createCirclePolygon(lon, lat, radiusKm)]
        };
        const src = this.map.getSource('rupture-zone');
        if (src) src.setData(this.currentRupture);
    }

    setLayerVisibility(layerId, visible) {
        const val = visible ? 'visible' : 'none';
        this.layerVisibility.set(layerId, val);
        if (this.map.getLayer(layerId)) {
            this.map.setLayoutProperty(layerId, 'visibility', val);
        }
    }

    getLayerVisibility(layerId) {
        return this.layerVisibility.get(layerId) === 'visible';
    }

    setTheme(darkMode) {
        this.isDarkMode = Boolean(darkMode);
        this.isSwitchingStyle = true;
        const styleUrl = this.isDarkMode
            ? 'mapbox://styles/mapbox/dark-v11'
            : 'mapbox://styles/mapbox/light-v11';
        this.map.setStyle(styleUrl);
    }

    setGlobeProjection(useGlobe) {
        this.isGlobe = Boolean(useGlobe);
        this.map.setProjection(this.isGlobe ? 'globe' : 'mercator');
        this._applyAtmosphere();
    }

    flyTo(lon, lat, zoom = 5.5) {
        if (!Number.isFinite(lon) || !Number.isFinite(lat)) return;
        this.map.flyTo({
            center: [lon, lat],
            zoom,
            speed: 1.4,
            essential: true
        });
    }
}
