// Zero-dependency utilities: replaces deprecated moment.js, prevents XSS, handles geo math & validation

const relativeTimeFormatter = typeof Intl !== 'undefined' && Intl.RelativeTimeFormat
    ? new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
    : null;

const timeFormatter = new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit'
});

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
});

const weekdayTimeFormatter = new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    hour: 'numeric',
    minute: '2-digit'
});

/**
 * Format a timestamp (ms or Date) as relative time (e.g., "12 minutes ago").
 */
export function formatTimeAgo(timestamp) {
    const ms = typeof timestamp === 'number' ? timestamp : new Date(timestamp).getTime();
    if (!Number.isFinite(ms)) return 'Unknown time';

    const diffSec = Math.round((ms - Date.now()) / 1000);
    const absSec = Math.abs(diffSec);

    const units = [
        { unit: 'year', seconds: 31536000 },
        { unit: 'month', seconds: 2592000 },
        { unit: 'day', seconds: 86400 },
        { unit: 'hour', seconds: 3600 },
        { unit: 'minute', seconds: 60 },
        { unit: 'second', seconds: 1 }
    ];

    for (const { unit, seconds } of units) {
        if (absSec >= seconds || unit === 'second') {
            const value = Math.round(diffSec / seconds);
            if (relativeTimeFormatter) {
                return relativeTimeFormatter.format(value, unit);
            }
            const absVal = Math.abs(value);
            const plural = absVal === 1 ? '' : 's';
            return value <= 0 ? `${absVal} ${unit}${plural} ago` : `in ${absVal} ${unit}${plural}`;
        }
    }
    return 'just now';
}

export function formatShortTime(timestamp) {
    const d = new Date(timestamp);
    return Number.isNaN(d.getTime()) ? '--:--' : timeFormatter.format(d);
}

export function formatDateDMY(timestamp) {
    const d = new Date(timestamp);
    return Number.isNaN(d.getTime()) ? '--/--/----' : dateFormatter.format(d);
}

export function formatWeekdayTime(timestamp) {
    const d = new Date(timestamp);
    return Number.isNaN(d.getTime()) ? 'Unknown' : weekdayTimeFormatter.format(d);
}

export function formatISODate(date) {
    const d = date instanceof Date ? date : new Date(date);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

export function formatDateInputLabel(isoYMD) {
    if (!isoYMD || !/^\d{4}-\d{2}-\d{2}$/.test(isoYMD)) return isoYMD || '';
    const [y, m, d] = isoYMD.split('-');
    return `${d}/${m}/${y}`;
}

/**
 * Safely format magnitude (handles 0, negative microquakes, and null/undefined).
 */
export function formatMag(mag) {
    const n = Number(mag);
    return mag !== null && mag !== undefined && mag !== '' && Number.isFinite(n)
        ? n.toFixed(1)
        : 'N/A';
}

/**
 * Safely format depth in km.
 */
export function formatDepth(depthKm) {
    const n = Number(depthKm);
    return depthKm !== null && depthKm !== undefined && Number.isFinite(n)
        ? `${n.toFixed(1)} km`
        : 'Unknown';
}

/**
 * Safely create a DOM element with textContent and attributes (XSS-proof).
 */
export function el(tag, props = {}, children = []) {
    const node = document.createElement(tag);
    for (const [key, val] of Object.entries(props)) {
        if (val === null || val === undefined) continue;
        if (key === 'className') {
            node.className = val;
        } else if (key === 'text') {
            node.textContent = String(val);
        } else if (key === 'dataset' && typeof val === 'object') {
            for (const [dk, dv] of Object.entries(val)) {
                node.dataset[dk] = String(dv);
            }
        } else if (key === 'href') {
            const safeUrl = sanitizeUrl(val);
            if (safeUrl) node.setAttribute('href', safeUrl);
        } else if (key.startsWith('aria-') || key === 'role' || key === 'title' || key === 'target' || key === 'rel' || key === 'type' || key === 'id') {
            node.setAttribute(key, String(val));
        }
    }
    for (const child of children) {
        if (child === null || child === undefined) continue;
        if (typeof child === 'string' || typeof child === 'number') {
            node.appendChild(document.createTextNode(String(child)));
        } else {
            node.appendChild(child);
        }
    }
    return node;
}

/**
 * Allow only http: and https: URLs to prevent javascript: URI XSS.
 */
export function sanitizeUrl(raw) {
    if (typeof raw !== 'string') return '';
    try {
        const parsed = new URL(raw);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
            return parsed.href;
        }
    } catch {
        return '';
    }
    return '';
}

/**
 * Great-circle Haversine distance in kilometers.
 */
export function haversineKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Validate date range & magnitude filter inputs.
 * Returns { valid, error, start, end, minMag, maxMag }.
 */
export function validateFilterQuery({ start, end, min, max }) {
    const minDate = new Date('1900-01-01T00:00:00Z');
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    if (!start || !end) {
        return { valid: false, error: 'Please select both a start and end date.' };
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) {
        return { valid: false, error: 'Invalid date format.' };
    }

    const d1 = new Date(`${start}T00:00:00Z`);
    const d2 = new Date(`${end}T23:59:59Z`);

    if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime())) {
        return { valid: false, error: 'Invalid calendar date.' };
    }
    if (d1 < minDate || d2 > todayEnd) {
        return { valid: false, error: 'Dates must be between 1900-01-01 and today.' };
    }
    if (d1 > d2) {
        return { valid: false, error: 'Start date must be on or before end date.' };
    }

    let minMag = null;
    let maxMag = null;

    if (min !== undefined && String(min).trim() !== '') {
        minMag = Number(min);
        if (!Number.isFinite(minMag) || minMag < -2 || minMag > 10) {
            return { valid: false, error: 'Min magnitude must be between -2 and 10.' };
        }
    }
    if (max !== undefined && String(max).trim() !== '') {
        maxMag = Number(max);
        if (!Number.isFinite(maxMag) || maxMag < -2 || maxMag > 10) {
            return { valid: false, error: 'Max magnitude must be between -2 and 10.' };
        }
    }
    if (minMag !== null && maxMag !== null && minMag > maxMag) {
        return { valid: false, error: 'Min magnitude cannot exceed max magnitude.' };
    }

    return { valid: true, error: null, start, end, minMag, maxMag };
}

/**
 * Fetch with timeout and optional AbortSignal.
 */
export async function fetchWithTimeout(url, options = {}, timeoutMs = 12000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const externalSignal = options.signal;
    const onExternalAbort = () => controller.abort();
    if (externalSignal) {
        if (externalSignal.aborted) {
            clearTimeout(timer);
            throw new DOMException('Aborted', 'AbortError');
        }
        externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }

    try {
        const res = await fetch(url, { ...options, signal: controller.signal });
        return res;
    } finally {
        clearTimeout(timer);
        if (externalSignal) {
            externalSignal.removeEventListener('abort', onExternalAbort);
        }
    }
}

/**
 * Export GeoJSON FeatureCollection to CSV string (with CSV formula-injection protection).
 */
export function featuresToCSV(features) {
    const headers = ['ID', 'Time_UTC', 'Magnitude', 'Depth_km', 'Latitude', 'Longitude', 'Place', 'Agency', 'URL'];
    const escapeCell = (val) => {
        let s = val === null || val === undefined ? '' : String(val);
        // Prevent CSV formula injection (Excel/Sheets)
        if (/^[=+\-@\t\r]/.test(s)) {
            s = `'${s}`;
        }
        if (/[",\n\r]/.test(s)) {
            s = `"${s.replace(/"/g, '""')}"`;
        }
        return s;
    };

    const rows = [headers.join(',')];
    for (const f of features) {
        const p = f.properties || {};
        const c = (f.geometry && f.geometry.coordinates) || [null, null, null];
        const isoTime = p.time ? new Date(p.time).toISOString() : '';
        rows.push([
            f.id || '',
            isoTime,
            p.mag ?? '',
            c[2] ?? '',
            c[1] ?? '',
            c[0] ?? '',
            p.place || '',
            p.sourceAgency || 'USGS',
            p.url || ''
        ].map(escapeCell).join(','));
    }
    return rows.join('\n');
}
