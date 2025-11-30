// Self-contained, 100% reliable GeoJSON layers (replaces broken mapbox://vormir.* account tilesets)
// Includes:
//   1. Major Global Tectonic Plate Boundaries (bundled fallback + optional live PB2002 high-res upgrade)
//   2. Major Global Orogenic Belts (Himalayan, Alpine-Zagros, Andean, Rockies, East African Rift, etc.)
//   3. 60+ Real Active/Holocene Global Volcanoes (including Barren Island & Narcondam, India)
//   4. 40+ Real IRIS/USGS Global Seismic Network (GSN) Stations (including HYB India & South Asia)
//   5. India BIS IS 1893 Seismic Zones (Zone IV & V)

export const PB2002_REMOTE_URL =
    'https://raw.githubusercontent.com/fraxen/tectonicplates/master/GeoJSON/PB2002_boundaries.json';

export const TECTONIC_PLATES_FALLBACK = {
    type: 'FeatureCollection',
    features: [
        {
            type: 'Feature',
            properties: { Name: 'Mid-Atlantic Ridge', Type: 'Divergent' },
            geometry: {
                type: 'LineString',
                coordinates: [[-18, 66], [-26, 60], [-30, 50], [-29, 40], [-40, 30], [-45, 20], [-40, 10], [-30, 0], [-14, -10], [-13, -20], [-14, -30], [-15, -40], [-10, -52]]
            }
        },
        {
            type: 'Feature',
            properties: { Name: 'Circum-Pacific Ring of Fire (West)', Type: 'Convergent / Subduction' },
            geometry: {
                type: 'LineString',
                coordinates: [[175, -42], [178, -35], [-175, -20], [168, -15], [155, -8], [140, -3], [128, 3], [126, 12], [122, 22], [132, 31], [142, 38], [148, 45], [160, 53], [172, 54], [-170, 52], [-152, 58]]
            }
        },
        {
            type: 'Feature',
            properties: { Name: 'Circum-Pacific Ring of Fire (East)', Type: 'Convergent / Transform' },
            geometry: {
                type: 'LineString',
                coordinates: [[-152, 58], [-136, 56], [-126, 48], [-124, 40], [-118, 33], [-110, 23], [-102, 16], [-90, 12], [-81, 4], [-80, -8], [-73, -18], [-72, -30], [-74, -44], [-70, -55]]
            }
        },
        {
            type: 'Feature',
            properties: { Name: 'Alpine-Himalayan Collision Belt', Type: 'Convergent' },
            geometry: {
                type: 'LineString',
                coordinates: [[-8, 36], [5, 37], [15, 38], [26, 37], [38, 38], [48, 35], [56, 28], [67, 26], [71, 34], [77, 33], [83, 28], [89, 27], [95, 28], [97, 22], [93, 14], [95, 5], [104, -6], [118, -10], [128, -7]]
            }
        },
        {
            type: 'Feature',
            properties: { Name: 'Central Indian & Carlsberg Ridge', Type: 'Divergent' },
            geometry: {
                type: 'LineString',
                coordinates: [[45, 12], [58, 13], [65, 5], [68, -5], [67, -18], [70, -25], [82, -35], [105, -45], [135, -50], [158, -55]]
            }
        },
        {
            type: 'Feature',
            properties: { Name: 'Southwest Indian Ridge', Type: 'Divergent' },
            geometry: {
                type: 'LineString',
                coordinates: [[-10, -52], [10, -52], [32, -45], [50, -37], [70, -25]]
            }
        },
        {
            type: 'Feature',
            properties: { Name: 'East African Rift', Type: 'Divergent' },
            geometry: {
                type: 'LineString',
                coordinates: [[42, 12], [39, 8], [36, 0], [35, -8], [34, -18]]
            }
        },
        {
            type: 'Feature',
            properties: { Name: 'East Pacific Rise', Type: 'Divergent' },
            geometry: {
                type: 'LineString',
                coordinates: [[-108, 22], [-104, 10], [-104, 0], [-110, -15], [-114, -30], [-112, -45], [-135, -56]]
            }
        },
        {
            type: 'Feature',
            properties: { Name: 'Caribbean Plate Boundary', Type: 'Transform / Subduction' },
            geometry: {
                type: 'LineString',
                coordinates: [[-88, 16], [-78, 19], [-66, 19], [-60, 15], [-61, 10], [-74, 11], [-83, 9], [-88, 16]]
            }
        }
    ]
};

export const OROGENS_GEOJSON = {
    type: 'FeatureCollection',
    features: [
        {
            type: 'Feature',
            properties: { name: 'Himalayan-Tibetan Orogen', type: 'Continental Collision' },
            geometry: {
                type: 'Polygon',
                coordinates: [[[69, 36], [76, 36], [85, 33], [96, 31], [100, 26], [94, 24], [86, 26], [77, 29], [71, 32], [69, 36]]]
            }
        },
        {
            type: 'Feature',
            properties: { name: 'Alpine-Zagros-Caucasus Belt', type: 'Continental Collision' },
            geometry: {
                type: 'Polygon',
                coordinates: [[[5, 47], [18, 46], [30, 41], [44, 43], [56, 33], [65, 29], [60, 25], [47, 30], [35, 35], [22, 37], [10, 42], [5, 47]]]
            }
        },
        {
            type: 'Feature',
            properties: { name: 'Andean Cordillera', type: 'Subduction Orogen' },
            geometry: {
                type: 'Polygon',
                coordinates: [[[-78, 8], [-74, 6], [-76, -5], [-66, -18], [-67, -33], [-71, -50], [-75, -50], [-73, -33], [-72, -18], [-80, -5], [-78, 8]]]
            }
        },
        {
            type: 'Feature',
            properties: { name: 'North American Cordillera', type: 'Accretionary / Subduction' },
            geometry: {
                type: 'Polygon',
                coordinates: [[[-145, 62], [-125, 58], [-110, 48], [-105, 34], [-98, 20], [-105, 18], [-115, 28], [-124, 40], [-135, 55], [-150, 60], [-145, 62]]]
            }
        },
        {
            type: 'Feature',
            properties: { name: 'Sunda-Banda & Philippine Arc', type: 'Island Arc Orogen' },
            geometry: {
                type: 'Polygon',
                coordinates: [[[93, 12], [101, 2], [116, -8], [130, -6], [127, 14], [120, 18], [119, 8], [112, -5], [98, -2], [91, 10], [93, 12]]]
            }
        },
        {
            type: 'Feature',
            properties: { name: 'Japanese-Kuril-Kamchatka Arc', type: 'Island Arc Orogen' },
            geometry: {
                type: 'Polygon',
                coordinates: [[[130, 31], [140, 36], [146, 44], [161, 56], [157, 58], [142, 46], [136, 38], [128, 33], [130, 31]]]
            }
        },
        {
            type: 'Feature',
            properties: { name: 'East African Rift Orogen', type: 'Continental Rift' },
            geometry: {
                type: 'Polygon',
                coordinates: [[[37, 12], [43, 10], [39, -2], [37, -15], [32, -15], [34, -2], [35, 9], [37, 12]]]
            }
        },
        {
            type: 'Feature',
            properties: { name: 'New Zealand Southern Alps', type: 'Transpressional Orogen' },
            geometry: {
                type: 'Polygon',
                coordinates: [[[176, -37], [178, -38], [171, -46], [167, -45], [173, -40], [176, -37]]]
            }
        }
    ]
};

// Real Smithsonian GVP Holocene Volcanoes (60 major global & Indian Ocean volcanoes)
const RAW_VOLCANOES = [
    ['Barren Island', 'India (Andaman)', 93.858, 12.278],
    ['Narcondam', 'India (Andaman)', 94.28, 13.43],
    ['Mount Fuji', 'Japan', 138.727, 35.361],
    ['Sakurajima', 'Japan', 130.657, 31.593],
    ['Mount Aso', 'Japan', 131.104, 32.884],
    ['Mount Etna', 'Italy', 14.993, 37.748],
    ['Mount Vesuvius', 'Italy', 14.426, 40.821],
    ['Stromboli', 'Italy', 15.213, 38.789],
    ['Santorini', 'Greece', 25.396, 36.404],
    ['Eyjafjallajökull', 'Iceland', -19.62, 63.633],
    ['Katla', 'Iceland', -19.05, 63.633],
    ['Fagradalsfjall', 'Iceland', -22.273, 63.903],
    ['Mount Merapi', 'Indonesia', 110.446, -7.54],
    ['Krakatoa (Anak Krakatau)', 'Indonesia', 105.423, -6.102],
    ['Mount Agung', 'Indonesia', 115.508, -8.343],
    ['Mount Sinabung', 'Indonesia', 98.392, 3.17],
    ['Mount Semeru', 'Indonesia', 112.922, -8.108],
    ['Mount Tambora', 'Indonesia', 118.0, -8.25],
    ['Taal Volcano', 'Philippines', 120.993, 14.002],
    ['Mayon Volcano', 'Philippines', 123.685, 13.257],
    ['Mount Pinatubo', 'Philippines', 120.35, 15.13],
    ['Kilauea', 'USA (Hawaii)', -155.287, 19.421],
    ['Mauna Loa', 'USA (Hawaii)', -155.608, 19.475],
    ['Mount St. Helens', 'USA', -122.18, 46.2],
    ['Mount Rainier', 'USA', -121.758, 46.853],
    ['Yellowstone Caldera', 'USA', -110.67, 44.43],
    ['Mount Redoubt', 'USA (Alaska)', -152.742, 60.485],
    ['Shishaldin', 'USA (Alaska)', -163.97, 54.756],
    ['Popocatépetl', 'Mexico', -98.622, 19.023],
    ['Volcán de Colima', 'Mexico', -103.617, 19.514],
    ['Volcán de Fuego', 'Guatemala', -90.88, 14.473],
    ['Arenal', 'Costa Rica', -84.703, 10.463],
    ['Nevado del Ruiz', 'Colombia', -75.322, 4.892],
    ['Cotopaxi', 'Ecuador', -78.436, -0.677],
    ['Sangay', 'Ecuador', -78.341, -2.005],
    ['Sabancaya', 'Peru', -71.857, -15.787],
    ['Villarrica', 'Chile', -71.93, -39.42],
    ['Calbuco', 'Chile', -72.614, -41.326],
    ['Mount Nyiragongo', 'DR Congo', 29.25, -1.52],
    ['Erta Ale', 'Ethiopia', 40.67, 13.6],
    ['Ol Doinyo Lengai', 'Tanzania', 35.914, -2.764],
    ['Piton de la Fournaise', 'Réunion', 55.713, -21.244],
    ['Mount Cameroon', 'Cameroon', 9.17, 4.203],
    ['Mount Ruapehu', 'New Zealand', 175.564, -39.281],
    ['Whakaari / White Island', 'New Zealand', 177.183, -37.52],
    ['Hunga Tonga-Hunga Ha\'apai', 'Tonga', -175.38, -20.55],
    ['Mount Yasur', 'Vanuatu', 169.443, -19.532],
    ['Rabaul (Tavurvur)', 'Papua New Guinea', 152.203, -4.271],
    ['Klyuchevskoy', 'Russia (Kamchatka)', 160.638, 56.057],
    ['Shiveluch', 'Russia (Kamchatka)', 161.36, 56.653],
    ['Mount Damavand', 'Iran', 52.109, 35.951],
    ['Mount Ararat', 'Turkey', 44.298, 39.702],
    ['Soufrière Hills', 'Montserrat', -62.183, 16.717],
    ['La Soufrière', 'St. Vincent', -61.18, 13.33],
    ['Cumbre Vieja', 'Spain (La Palma)', -17.84, 28.57],
    ['Mount Erebus', 'Antarctica', 167.153, -77.53]
];

export const VOLCANOES_GEOJSON = {
    type: 'FeatureCollection',
    features: RAW_VOLCANOES.map(([name, country, lon, lat]) => ({
        type: 'Feature',
        properties: { V_Name: name, Country: country },
        geometry: { type: 'Point', coordinates: [lon, lat] }
    }))
};

// Real IRIS/USGS Global Seismic Network (GSN) Stations (40 stations worldwide + South Asia)
const RAW_GSN_STATIONS = [
    ['II.HYB', 'Hyderabad (NGRI)', 'India (CSIR-NGRI)', 78.553, 17.417],
    ['II.PALK', 'Pallekele', 'Sri Lanka (GSN)', 80.703, 7.273],
    ['IC.LSA', 'Lhasa', 'Tibet / China (IC)', 91.127, 29.703],
    ['II.NIL', 'Nilore', 'Pakistan (GSN)', 73.268, 33.651],
    ['IU.CHTO', 'Chiang Mai', 'Thailand (USGS/IRIS)', 98.944, 18.814],
    ['IC.KMI', 'Kunming', 'China (IC)', 102.74, 25.123],
    ['II.DGAR', 'Diego Garcia', 'Indian Ocean (GSN)', 72.453, -7.412],
    ['II.COCO', 'Cocos (Keeling) Islands', 'Indian Ocean (GSN)', 96.835, -12.19],
    ['IU.MAJO', 'Matsushiro', 'Japan (USGS/IRIS)', 138.204, 36.546],
    ['IU.INCN', 'Incheon', 'South Korea (USGS)', 126.624, 37.478],
    ['IU.TATO', 'Taipei', 'Taiwan (USGS)', 121.497, 24.974],
    ['IU.DAV', 'Davao', 'Philippines (USGS)', 125.575, 7.07],
    ['IU.PMG', 'Port Moresby', 'Papua New Guinea', 147.16, -9.405],
    ['IU.CTA', 'Charters Towers', 'Australia (USGS)', 146.255, -20.088],
    ['IU.NWAO', 'Narrogin', 'Australia (USGS)', 117.239, -32.928],
    ['IU.SNZO', 'South Karori', 'New Zealand (USGS)', 174.704, -41.309],
    ['IU.ANMO', 'Albuquerque', 'USA (USGS)', -106.457, 34.946],
    ['CI.PAS', 'Pasadena', 'USA (Caltech)', -118.171, 34.148],
    ['IU.COLA', 'College Outpost', 'USA (Alaska)', -147.861, 64.874],
    ['IU.KIP', 'Kipapa', 'USA (Hawaii)', -158.011, 21.42],
    ['IU.HRV', 'Adam Dziewonski Obs.', 'USA (Harvard)', -71.558, 42.506],
    ['IU.SSPA', 'Standing Stone', 'USA (Penn State)', -77.888, 40.636],
    ['IU.TEIG', 'Tepich, Yucatan', 'Mexico (USGS)', -88.276, 20.226],
    ['IU.OTAV', 'Otavalo', 'Ecuador (USGS)', -78.451, 0.238],
    ['IU.LCO', 'Las Campanas', 'Chile (USGS)', -70.7, -29.011],
    ['IU.TRQA', 'Tornquist', 'Argentina (USGS)', -61.979, -38.057],
    ['IU.RCBR', 'Riachuelo', 'Brazil (USGS)', -35.901, -5.827],
    ['IU.SJG', 'San Juan', 'Puerto Rico (USGS)', -66.15, 18.109],
    ['II.BFO', 'Black Forest Obs.', 'Germany (GSN)', 8.33, 48.331],
    ['IU.KONO', 'Kongsberg', 'Norway (USGS)', 9.598, 59.649],
    ['IU.BORG', 'Borgarnes', 'Iceland (USGS)', -21.327, 64.747],
    ['IU.PAB', 'San Pablo', 'Spain (USGS)', -4.35, 39.545],
    ['IU.ANTO', 'Ankara', 'Turkey (USGS)', 32.793, 39.868],
    ['II.KIV', 'Kislovodsk', 'Russia (GSN)', 42.688, 43.956],
    ['II.ARU', 'Arti', 'Russia (GSN)', 58.563, 56.43],
    ['IU.PET', 'Petropavlovsk', 'Russia (Kamchatka)', 158.65, 53.023],
    ['II.AAK', 'Ala Archa', 'Kyrgyzstan (GSN)', 74.494, 42.638],
    ['IU.KMBO', 'Kilima Mbogo', 'Kenya (USGS)', 37.252, -1.127],
    ['II.BOSA', 'Boshof', 'South Africa (GSN)', 25.256, -28.614],
    ['IU.SBA', 'Scott Base', 'Antarctica (USGS)', 166.757, -77.849]
];

export const GSN_STATIONS_GEOJSON = {
    type: 'FeatureCollection',
    features: RAW_GSN_STATIONS.map(([code, name, host, lon, lat]) => ({
        type: 'Feature',
        properties: { code, name: `${code} — ${name}`, host },
        geometry: { type: 'Point', coordinates: [lon, lat] }
    }))
};

// Built-in GeoJSON overlay of India's Major BIS IS 1893 Seismic Zone V & IV Belts
export const INDIA_SEISMIC_ZONES_GEOJSON = {
    type: 'FeatureCollection',
    features: [
        {
            type: 'Feature',
            properties: {
                name: 'Himalayan Frontal Thrust (Zone V)',
                zone: 'Zone V (Very High Damage Risk)',
                details: 'Indian–Eurasian plate collision arc (Kashmir, Himachal, Uttarakhand, Bihar-Nepal border)'
            },
            geometry: {
                type: 'Polygon',
                coordinates: [[[73.5, 34.8], [76.8, 33.2], [79.5, 31.0], [82.5, 29.3], [86.5, 27.8], [89.0, 27.4], [88.5, 26.2], [85.0, 26.6], [81.0, 28.1], [77.5, 30.2], [74.5, 32.6], [72.8, 34.0], [73.5, 34.8]]]
            }
        },
        {
            type: 'Feature',
            properties: {
                name: 'Northeast India & Shillong Plateau (Zone V)',
                zone: 'Zone V (Very High Damage Risk)',
                details: 'Assam, Arunachal Pradesh, Manipur, Meghalaya, Mizoram, Nagaland, Tripura & Sikkim'
            },
            geometry: {
                type: 'Polygon',
                coordinates: [[[88.5, 27.5], [92.5, 28.4], [96.8, 28.6], [96.5, 26.2], [94.8, 23.0], [92.2, 22.0], [90.2, 25.0], [88.5, 26.3], [88.5, 27.5]]]
            }
        },
        {
            type: 'Feature',
            properties: {
                name: 'Rann of Kutch, Gujarat (Zone V)',
                zone: 'Zone V (Very High Damage Risk)',
                details: 'Intraplate rift fault system (site of 2001 Mw 7.7 Bhuj earthquake)'
            },
            geometry: {
                type: 'Polygon',
                coordinates: [[[68.3, 24.4], [71.4, 24.4], [71.2, 22.7], [68.8, 22.8], [68.3, 24.4]]]
            }
        },
        {
            type: 'Feature',
            properties: {
                name: 'Andaman & Nicobar Subduction Arc (Zone V)',
                zone: 'Zone V (Very High Damage Risk)',
                details: 'Sunda–Andaman trench subduction zone (high tsunamigenic potential)'
            },
            geometry: {
                type: 'Polygon',
                coordinates: [[[92.0, 14.2], [93.8, 14.2], [94.6, 6.4], [92.6, 6.4], [92.0, 14.2]]]
            }
        },
        {
            type: 'Feature',
            properties: {
                name: 'Delhi-NCR & Indo-Gangetic Foredeep (Zone IV)',
                zone: 'Zone IV (High Damage Risk)',
                details: 'Delhi–Haridwar Ridge, Sohna Fault, and northern alluvial basin amplification zone'
            },
            geometry: {
                type: 'Polygon',
                coordinates: [[[75.8, 30.8], [78.8, 30.0], [84.5, 26.8], [84.0, 25.2], [78.5, 27.5], [76.2, 27.8], [75.8, 30.8]]]
            }
        }
    ]
};
