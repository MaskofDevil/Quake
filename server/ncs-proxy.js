#!/usr/bin/env node
/**
 * Optional Zero-Dependency CORS Proxy for National Center for Seismology (NCS), India
 * Usage: node server/ncs-proxy.js
 * Then set CONFIG.ncsProxyUrl = 'http://localhost:8787/api/ncs-india' in config.js
 *
 * Security hardening:
 *   - Strict hardcoded upstream allowlist (no user-controlled URLs -> zero SSRF risk)
 *   - 2-minute in-memory response cache to respect NCS servers
 *   - Strict CORS header + timeout
 */

const http = require('http');
const https = require('https');

const PORT = Number(process.env.PORT) || 8787;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || '*';
const NCS_URL = 'https://riseq.seismo.gov.in/riseq/earthquake/recent_earthquake';
const CACHE_TTL_MS = 120 * 1000;

let cachedPayload = null;
let cachedAt = 0;

function fetchUpstreamHTML(url) {
    return new Promise((resolve, reject) => {
        const req = https.get(
            url,
            {
                timeout: 10000,
                headers: {
                    'User-Agent': 'Quake-Visualizer/2.0 (Educational Seismic Monitor)',
                    Accept: 'text/html,application/json'
                }
            },
            (res) => {
                if (res.statusCode !== 200) {
                    res.resume();
                    return reject(new Error(`NCS upstream returned HTTP ${res.statusCode}`));
                }
                let body = '';
                res.setEncoding('utf8');
                res.on('data', (chunk) => {
                    if (body.length < 2 * 1024 * 1024) body += chunk;
                });
                res.on('end', () => resolve(body));
            }
        );
        req.on('timeout', () => {
            req.destroy();
            reject(new Error('NCS upstream timed out'));
        });
        req.on('error', reject);
    });
}

/**
 * Parse NCS HTML table rows into standard GeoJSON features.
 */
function parseNCSTableToGeoJSON(html) {
    const features = [];
    const rowRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
    const cellRegex = /<td[^>]*>([\s\S]*?)<\/td>/gi;
    const stripTags = (s) => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

    let rowMatch;
    while ((rowMatch = rowRegex.exec(html)) !== null) {
        const cells = [];
        let cellMatch;
        while ((cellMatch = cellRegex.exec(rowMatch[1])) !== null) {
            cells.push(stripTags(cellMatch[1]));
        }
        // Expected NCS columns: Origin Time, Lat, Long, Depth, Magnitude, Region/Location
        if (cells.length >= 6) {
            const timeRaw = cells[0];
            const lat = Number(cells[1]);
            const lon = Number(cells[2]);
            const depth = Number(cells[3]);
            const mag = Number(cells[4]);
            const place = cells[5] || 'Indian Region';

            if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(mag)) continue;

            // Convert IST timestamp (if no timezone) to UTC epoch ms
            const isoCandidate = timeRaw.includes('T') ? timeRaw : timeRaw.replace(' ', 'T') + '+05:30';
            const timeMs = Date.parse(isoCandidate);
            if (!Number.isFinite(timeMs)) continue;

            features.push({
                type: 'Feature',
                id: `ncs_${timeMs}_${lat}_${lon}`,
                geometry: {
                    type: 'Point',
                    coordinates: [lon, lat, Number.isFinite(depth) ? depth : 10]
                },
                properties: {
                    mag,
                    place,
                    time: timeMs,
                    depth: Number.isFinite(depth) ? depth : null,
                    url: NCS_URL,
                    sourceAgency: 'NCS India',
                    sources: ['NCS India']
                }
            });
        }
    }

    return {
        type: 'FeatureCollection',
        features,
        metadata: {
            source: 'National Center for Seismology (NCS), MoES India',
            count: features.length,
            fetchedAt: new Date().toISOString()
        }
    };
}

const server = http.createServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGIN);
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    if (req.method === 'OPTIONS') {
        res.writeHead(204);
        return res.end();
    }

    if (req.method === 'GET' && req.url === '/api/ncs-india') {
        try {
            if (!cachedPayload || Date.now() - cachedAt > CACHE_TTL_MS) {
                const html = await fetchUpstreamHTML(NCS_URL);
                cachedPayload = JSON.stringify(parseNCSTableToGeoJSON(html));
                cachedAt = Date.now();
            }
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            return res.end(cachedPayload);
        } catch (err) {
            res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
            return res.end(JSON.stringify({ error: err.message, features: [] }));
        }
    }

    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'Not found. Use GET /api/ncs-india' }));
});

if (require.main === module) {
    server.listen(PORT, '127.0.0.1', () => {
        console.log(`NCS India CORS proxy running at http://127.0.0.1:${PORT}/api/ncs-india`);
    });
}

module.exports = { parseNCSTableToGeoJSON };
