// Quake Configuration
// Replace with your public Mapbox GL JS access token (https://account.mapbox.com/access-tokens/)
// Recommended: Restrict this token by URL in your Mapbox dashboard for production security.
const TOKEN = 'PASTE_YOUR_MAPBOX_TOKEN_HERE';

export const CONFIG = {
    mapboxToken: TOKEN,

    // Optional: URL of the bundled NCS India CORS proxy (see server/ncs-proxy.js).
    // Leave empty ('') for pure static hosting — the multi-agency India aggregator
    // (USGS + EMSC SeismicPortal + GFZ GEOFON) works out-of-the-box with zero backend.
    ncsProxyUrl: '',

    // Auto-refresh interval for live feed (milliseconds; 0 disables auto-refresh)
    autoRefreshMs: 5 * 60 * 1000,

    // Request timeout (milliseconds)
    fetchTimeoutMs: 12000,

    // Geographic bounding box for the Indian Subcontinent & Seismic Surroundings
    indiaBbox: {
        minLat: 5.0,
        maxLat: 38.0,
        minLon: 67.0,
        maxLon: 98.0
    }
};

export default TOKEN;
