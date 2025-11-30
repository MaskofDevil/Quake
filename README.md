![Logo](./src/assets/Logo.png)

# Quake v2 — Global 3D Earthquake Visualization & Cascade ETAS Forecasting

A fast, zero-error, cross-platform 3D globe earthquake visualization and **Operational Earthquake Forecasting (OEF)** web application with seamless Global + India multi-agency seismic integration.

## Key Fixes & Upgrades (v2)

1. **Fixed Broken Map Layers & Theme-Switch Tile Errors**
   - Removed all broken third-party `mapbox://vormir.*` tileset dependencies (which belonged to another Mapbox account and caused 401/403/404 errors and non-working checkboxes).
   - Replaced with self-contained GeoJSON layers in `src/data/geoLayers.js`: **Tectonic Plates** (bundled + automatic high-res PB2002 upgrade), **Orogenic Belts**, **60+ Active Volcanoes** (including Barren Island & Narcondam, India), **40+ IRIS/USGS GSN Seismic Stations** (including HYB Hyderabad), **India BIS Seismic Zones (IV–V)**, and **ETAS Hazard Heatmap**.
   - Native Mapbox `light-v11` ↔ `dark-v11` switching with 3D Globe atmospheric fog (`setFog`) and a **3D Globe / 2D Flat** toggle.

2. **Seamless Global + India Integration (No Separate India Tab)**
   - Automatically fetches **Global USGS** and **Indian Subcontinent EMSC SeismicPortal + GFZ GEOFON (+ optional NCS India proxy)** in parallel and deduplicates them (`±65 s`, `±65 km`, `±0.7 M`) into one unified global catalog.
   - The rest of the world is always visible; use the **India** quick-focus button in the top bar to smoothly fly the 3D globe to India.

3. **2026 State-of-the-Art Forecasting (`src/js/forecast.js`)**
   - Runs **400 real-time Monte Carlo Multi-Generation Cascade ETAS simulations** (aligned with 2026 CSEP / EarthquakeNPP benchmarks) for any clicked earthquake, modeling primary and secondary aftershock triggering with Page et al. (2016) tectonic priors and empirical Bayesian updating.
   - Translates probabilities into a **Plain-English Risk Summary** (Low / Moderate / Elevated / High), visual probability bars with 95% confidence count ranges (24h / 7d / 30d), a 14-day Omori-Utsu decay chart, **Top 3 Active Global Hotspots**, and an interactive **P-Wave (6.0 km/s) & S-Wave (3.5 km/s) Propagation Simulator**.
   - **Scientific honesty**: Deterministic prediction of exact future mainshock time/place/magnitude is not scientifically possible; this system provides probabilistic short-term forecasting (OEF).

4. **Modern Cross-Platform Responsive UI**
   - **Desktop / iPad Landscape**: Glassmorphic floating left drawer + floating top control pill bar + live magnitude legend.
   - **Android / iOS Phones & Foldables**: Native expandable bottom sheet (`100dvh`, safe-area insets, touch-friendly controls).

## Run Locally
1. Paste your public Mapbox GL JS access token into `config.js`.
2. Serve over HTTP (required for ES modules):
   ```bash
   python3 -m http.server 8080
   # or
   npx serve .
   ```
3. Open `http://localhost:8080`.
4. *(Optional)* To also stream live NCS India bulletins, run `node server/ncs-proxy.js` and set `ncsProxyUrl: 'http://127.0.0.1:8787/api/ncs-india'` in `config.js`.
