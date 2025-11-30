// Unified Global + India-Enhanced Seismic Data Service
// Automatically merges Global USGS + Indian Regional EMSC SeismicPortal + GFZ GEOFON
// (+ optional NCS India Proxy) into ONE seamless global catalog — never turning off the rest of the world!

import { CONFIG } from '../../config.js';
import { fetchWithTimeout, formatISODate, haversineKm } from './utils.js';

const CACHE_TTL_MS = 120 * 1000;
const cache = new Map();

function getCached(key) {
    const entry = cache.get(key);
    if (!entry) return null;
    if (Date.now() - entry.ts > CACHE_TTL_MS) {
        cache.delete(key);
        return null;
    }
    return entry.data;
}

function setCached(key, data) {
    if (cache.size > 20) {
        const oldestKey = cache.keys().next().value;
        cache.delete(oldestKey);
    }
    cache.set(key, { ts: Date.now(), data });
}

function formatTitleCaseRegion(str) {
    if (!str) return 'Unknown Region';
    if (str === str.toUpperCase()) {
        return str.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
    }
    return str;
}

export function isInsideIndiaBbox(lat, lon) {
    const b = CONFIG.indiaBbox;
    return lat >= b.minLat && lat <= b.maxLat && lon >= b.minLon && lon <= b.maxLon;
}

function normalizeUSGSFeature(f) {
    const coords = (f.geometry && f.geometry.coordinates) || [0, 0, 0];
    const p = f.properties || {};
    const lon = Number(coords[0]);
    const lat = Number(coords[1]);
    const mag = typeof p.mag === 'number' && Number.isFinite(p.mag) ? p.mag : null;
    const depth = typeof coords[2] === 'number' && Number.isFinite(coords[2]) ? coords[2] : null;
    return {
        type: 'Feature',
        id: f.id || `usgs_${p.time}_${lon}_${lat}`,
        geometry: {
            type: 'Point',
            coordinates: [lon, lat, depth ?? 10]
        },
        properties: {
            mag,
            magType: p.magType || 'ml',
            place: p.place || 'Unknown location',
            time: typeof p.time === 'number' ? p.time : Date.parse(p.time),
            depth,
            tsunami: Number(p.tsunami || 0),
            alert: p.alert || null,
            sig: Number(p.sig || 0),
            felt: p.felt ?? null,
            mmi: p.mmi ?? null,
            url: p.url || '',
            sourceAgency: 'USGS',
            sources: ['USGS'],
            inIndiaRegion: isInsideIndiaBbox(lat, lon)
        }
    };
}

function normalizeEMSCFeature(f) {
    const coords = (f.geometry && f.geometry.coordinates) || [];
    const p = f.properties || {};
    const lon = Number(p.lon ?? coords[0]);
    const lat = Number(p.lat ?? coords[1]);
    const depthRaw = p.depth ?? (coords[2] !== undefined ? Math.abs(Number(coords[2])) : null);
    const depth = depthRaw !== null && Number.isFinite(Number(depthRaw)) ? Math.abs(Number(depthRaw)) : null;
    const mag = p.mag !== null && p.mag !== undefined && Number.isFinite(Number(p.mag)) ? Number(p.mag) : null;
    const timeMs = typeof p.time === 'number' ? p.time : Date.parse(p.time);
    const unid = p.unid || f.id || `emsc_${timeMs}_${lon}_${lat}`;
    const region = p.flynn_region || p.place || 'Indian Region';

    return {
        type: 'Feature',
        id: `emsc_${unid}`,
        geometry: {
            type: 'Point',
            coordinates: [lon, lat, depth ?? 10]
        },
        properties: {
            mag,
            magType: p.magtype || 'mb',
            place: formatTitleCaseRegion(region),
            time: timeMs,
            depth,
            tsunami: 0,
            alert: null,
            sig: mag ? Math.round(mag * 100) : 0,
            felt: null,
            mmi: null,
            url: p.unid
                ? `https://www.emsc-csem.org/Earthquake_information/earthquake.php?id=${encodeURIComponent(p.unid)}`
                : 'https://www.emsc-csem.org/',
            sourceAgency: p.auth ? `EMSC (${p.auth})` : 'EMSC',
            sources: ['EMSC'],
            inIndiaRegion: isInsideIndiaBbox(lat, lon)
        }
    };
}

export function parseFDSNText(text, agencyLabel = 'GFZ') {
    if (!text || typeof text !== 'string') return [];
    const lines = text.split(/\r?\n/);
    const features = [];

    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const cols = trimmed.split('|');
        if (cols.length < 11) continue;

        const id = cols[0].trim();
        const rawTime = cols[1].trim();
        const timeMs = Date.parse(rawTime.endsWith('Z') ? rawTime : `${rawTime}Z`);
        const lat = Number(cols[2]);
        const lon = Number(cols[3]);
        const depth = Number(cols[4]);
        const magType = (cols[9] || 'M').trim();
        const mag = Number(cols[10]);
        const place = (cols[12] || 'South Asia Region').trim();

        if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(timeMs)) continue;

        features.push({
            type: 'Feature',
            id: `${agencyLabel.toLowerCase()}_${id}`,
            geometry: {
                type: 'Point',
                coordinates: [lon, lat, Number.isFinite(depth) ? depth : 10]
            },
            properties: {
                mag: Number.isFinite(mag) ? mag : null,
                magType,
                place: formatTitleCaseRegion(place),
                time: timeMs,
                depth: Number.isFinite(depth) ? depth : null,
                tsunami: 0,
                alert: null,
                sig: Number.isFinite(mag) ? Math.round(mag * 100) : 0,
                felt: null,
                mmi: null,
                url: `https://geofon.gfz-potsdam.de/eqinfo/event.php?id=${encodeURIComponent(id)}`,
                sourceAgency: agencyLabel,
                sources: [agencyLabel],
                inIndiaRegion: isInsideIndiaBbox(lat, lon)
            }
        });
    }
    return features;
}

/**
 * Fast spatiotemporal deduplication across USGS + EMSC + GFZ + NCS.
 * Only compares events within ±65s (using time-sorted window so it runs in O(N) average time!).
 */
export function deduplicateEvents(features) {
    const priority = (agency) => {
        if (!agency) return 0;
        if (agency.startsWith('NCS')) return 4;
        if (agency.startsWith('USGS')) return 3;
        if (agency.startsWith('EMSC')) return 2;
        if (agency.startsWith('GFZ')) return 1;
        return 0;
    };

    const sorted = [...features].sort((a, b) => (b.properties.time || 0) - (a.properties.time || 0));
    const merged = [];

    for (const candidate of sorted) {
        const cTime = candidate.properties.time || 0;
        const [cLon, cLat] = candidate.geometry.coordinates;
        const cMag = candidate.properties.mag;
        let matchedIndex = -1;

        for (let i = merged.length - 1; i >= 0; i--) {
            const existing = merged[i];
            const eTime = existing.properties.time || 0;
            if (eTime - cTime > 65000) break; // Sorted descending -> all earlier items are even older delta
            const [eLon, eLat] = existing.geometry.coordinates;
            if (Math.abs(eLat - cLat) > 0.7 || Math.abs(eLon - cLon) > 0.9) continue;

            const distKm = haversineKm(cLat, cLon, eLat, eLon);
            if (distKm <= 65) {
                const eMag = existing.properties.mag;
                if (cMag === null || eMag === null || Math.abs(cMag - eMag) <= 0.7) {
                    matchedIndex = i;
                    break;
                }
            }
        }

        if (matchedIndex === -1) {
            merged.push(candidate);
        } else {
            const existing = merged[matchedIndex];
            const combinedSources = Array.from(
                new Set([...(existing.properties.sources || []), ...(candidate.properties.sources || [])])
            );
            if (priority(candidate.properties.sourceAgency) > priority(existing.properties.sourceAgency)) {
                candidate.properties.sources = combinedSources;
                merged[matchedIndex] = candidate;
            } else {
                existing.properties.sources = combinedSources;
            }
        }
    }

    return merged;
}

/**
 * Fetch Indian Subcontinent supplemental feeds (EMSC + GFZ + optional NCS proxy)
 * to seamlessly enrich the global USGS catalog with M2.0–4.0+ regional Indian events.
 */
async function fetchIndiaRegionalSupplement({ startDate, endDate, minMag = null, maxMag = null }, signal) {
    const b = CONFIG.indiaBbox;
    const agencies = [];
    const tasks = [];

    // 1. EMSC SeismicPortal (CORS-enabled JSON, strong M2.5+ South Asia & India coverage)
    const emscParams = new URLSearchParams({
        format: 'json',
        start: `${startDate}T00:00:00`,
        end: `${endDate}T23:59:59`,
        minlat: String(b.minLat),
        maxlat: String(b.maxLat),
        minlon: String(b.minLon),
        maxlon: String(b.maxLon),
        limit: '1000'
    });
    if (minMag !== null && minMag !== undefined) emscParams.set('minmag', String(minMag));
    if (maxMag !== null && maxMag !== undefined) emscParams.set('maxmag', String(maxMag));

    tasks.push(
        fetchWithTimeout(`https://www.seismicportal.eu/fdsnws/event/1/query?${emscParams.toString()}`, { signal }, CONFIG.fetchTimeoutMs)
            .then(async (r) => {
                if (r.status === 204) { agencies.push('EMSC'); return []; }
                if (!r.ok) return [];
                const d = await r.json();
                agencies.push('EMSC');
                return (d.features || []).map(normalizeEMSCFeature);
            })
            .catch((e) => {
                if (e.name === 'AbortError') throw e;
                return [];
            })
    );

    // 2. GFZ GEOFON (CORS-enabled FDSN text, Himalayan & Indian Ocean coverage)
    const gfzParams = new URLSearchParams({
        format: 'text',
        starttime: `${startDate}T00:00:00`,
        endtime: `${endDate}T23:59:59`,
        minlatitude: String(b.minLat),
        maxlatitude: String(b.maxLat),
        minlongitude: String(b.minLon),
        maxlongitude: String(b.maxLon),
        limit: '1000'
    });
    if (minMag !== null && minMag !== undefined) gfzParams.set('minmagnitude', String(minMag));
    if (maxMag !== null && maxMag !== undefined) gfzParams.set('maxmagnitude', String(maxMag));

    tasks.push(
        fetchWithTimeout(`https://geofon.gfz-potsdam.de/fdsnws/event/1/query?${gfzParams.toString()}`, { signal }, CONFIG.fetchTimeoutMs)
            .then(async (r) => {
                if (r.status === 204) { agencies.push('GFZ'); return []; }
                if (!r.ok) return [];
                const txt = await r.text();
                agencies.push('GFZ');
                return parseFDSNText(txt, 'GFZ');
            })
            .catch((e) => {
                if (e.name === 'AbortError') throw e;
                return [];
            })
    );

    // 3. Optional NCS India Proxy (if configured in config.js)
    if (CONFIG.ncsProxyUrl) {
        tasks.push(
            fetchWithTimeout(CONFIG.ncsProxyUrl, { signal }, CONFIG.fetchTimeoutMs)
                .then(async (r) => {
                    if (!r.ok) return [];
                    const d = await r.json();
                    agencies.push('NCS India');
                    return (d.features || []).map((f) => ({
                        ...f,
                        properties: {
                            ...f.properties,
                            sourceAgency: 'NCS India',
                            sources: ['NCS India'],
                            inIndiaRegion: true
                        }
                    }));
                })
                .catch((e) => {
                    if (e.name === 'AbortError') throw e;
                    return [];
                })
        );
    }

    const results = await Promise.all(tasks);
    return { features: results.flat(), agencies };
}

/**
 * Fetch UNIFIED Global + India-Enhanced real-time seismic feed.
 * Always keeps the entire world visible while enriching India with EMSC + GFZ (+ optional NCS).
 */
export async function fetchUnifiedGlobalFeed(period = 'month', signal = null) {
    const periodDays = { hour: 1, day: 1, week: 7, month: 30 };
    const safePeriod = periodDays[period] ? period : 'month';
    const cacheKey = `unified_${safePeriod}`;
    const hit = getCached(cacheKey);
    if (hit) return hit;

    const now = new Date();
    const endDate = formatISODate(now);
    const startDate = formatISODate(new Date(now.getTime() - periodDays[safePeriod] * 86400 * 1000));

    const usgsUrl = `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_${safePeriod}.geojson`;

    const [usgsResult, indiaSupp] = await Promise.all([
        fetchWithTimeout(usgsUrl, { signal }, CONFIG.fetchTimeoutMs).then(async (r) => {
            if (!r.ok) throw new Error(`USGS feed returned HTTP ${r.status}`);
            const raw = await r.json();
            return (raw.features || [])
                .filter((f) => f && f.geometry && Array.isArray(f.geometry.coordinates))
                .map(normalizeUSGSFeature);
        }),
        fetchIndiaRegionalSupplement({ startDate, endDate }, signal)
    ]);

    const merged = deduplicateEvents([...usgsResult, ...indiaSupp.features]);
    const indiaCount = merged.filter((f) => f.properties.inIndiaRegion).length;
    const agencies = ['USGS', ...indiaSupp.agencies];

    const result = {
        type: 'FeatureCollection',
        features: merged,
        metadata: {
            count: merged.length,
            indiaCount,
            agencies,
            generated: Date.now()
        }
    };

    setCached(cacheKey, result);
    return result;
}

/**
 * Fetch UNIFIED Custom Date & Magnitude Range (Global USGS + India EMSC/GFZ merged).
 */
export async function fetchUnifiedCustomRange({ start, end, minMag, maxMag }, signal = null) {
    const params = new URLSearchParams({
        format: 'geojson',
        starttime: `${start}T00:00:00`,
        endtime: `${end}T23:59:59`,
        orderby: 'time',
        limit: '15000'
    });
    if (minMag !== null && minMag !== undefined) params.set('minmagnitude', String(minMag));
    if (maxMag !== null && maxMag !== undefined) params.set('maxmagnitude', String(maxMag));

    const cacheKey = `custom_unified_${params.toString()}`;
    const hit = getCached(cacheKey);
    if (hit) return hit;

    // Pre-flight USGS count check
    const countParams = new URLSearchParams(params);
    countParams.delete('limit');
    countParams.delete('orderby');
    try {
        const countRes = await fetchWithTimeout(
            `https://earthquake.usgs.gov/fdsnws/event/1/count?${countParams.toString()}`,
            { signal },
            6000
        );
        if (countRes.ok) {
            const countData = await countRes.json();
            if (countData.count > 20000) {
                throw new Error(
                    `Query matches ${countData.count.toLocaleString()} events (USGS limit is 20,000). Narrow the date range or raise min magnitude.`
                );
            }
        }
    } catch (err) {
        if (err.name === 'AbortError' || err.message.includes('USGS limit')) throw err;
    }

    const [usgsFeatures, indiaSupp] = await Promise.all([
        fetchWithTimeout(
            `https://earthquake.usgs.gov/fdsnws/event/1/query?${params.toString()}`,
            { signal },
            CONFIG.fetchTimeoutMs
        ).then(async (r) => {
            if (!r.ok) throw new Error(`USGS Catalog query failed (HTTP ${r.status}).`);
            const raw = await r.json();
            return (raw.features || [])
                .filter((f) => f && f.geometry && Array.isArray(f.geometry.coordinates))
                .map(normalizeUSGSFeature);
        }),
        fetchIndiaRegionalSupplement({ startDate: start, endDate: end, minMag, maxMag }, signal)
    ]);

    const merged = deduplicateEvents([...usgsFeatures, ...indiaSupp.features]);
    const indiaCount = merged.filter((f) => f.properties.inIndiaRegion).length;

    const result = {
        type: 'FeatureCollection',
        features: merged,
        metadata: {
            count: merged.length,
            indiaCount,
            agencies: ['USGS', ...indiaSupp.agencies],
            generated: Date.now()
        }
    };

    setCached(cacheKey, result);
    return result;
}
