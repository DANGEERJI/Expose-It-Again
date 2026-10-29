import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');

const RAW_DIR = path.join(__dirname, 'raw');
const RAW_FILE = path.join(RAW_DIR, 'india-districts.geojson');
const DISSOLVED_FILE = path.join(RAW_DIR, 'india-states-dissolved.geojson');
const MAPPED_FILE = path.join(RAW_DIR, 'india-states-mapped.geojson');

const BACKEND_OUTPUT = path.join(ROOT_DIR, 'backend/src/main/resources/geo/india-states.geojson');
const FRONTEND_OUTPUT = path.join(ROOT_DIR, 'frontend/public/geo/india-states.simplified.geojson');

// Canonical 36 Indian states and UTs (Section 3.1)
const CANONICAL_STATES = [
  { code: 'IN-AN', name: 'Andaman and Nicobar Islands' },
  { code: 'IN-AP', name: 'Andhra Pradesh' },
  { code: 'IN-AR', name: 'Arunachal Pradesh' },
  { code: 'IN-AS', name: 'Assam' },
  { code: 'IN-BR', name: 'Bihar' },
  { code: 'IN-CH', name: 'Chandigarh' },
  { code: 'IN-CT', name: 'Chhattisgarh' },
  { code: 'IN-DH', name: 'Dadra and Nagar Haveli and Daman and Diu' },
  { code: 'IN-DL', name: 'Delhi' },
  { code: 'IN-GA', name: 'Goa' },
  { code: 'IN-GJ', name: 'Gujarat' },
  { code: 'IN-HP', name: 'Himachal Pradesh' },
  { code: 'IN-HR', name: 'Haryana' },
  { code: 'IN-JH', name: 'Jharkhand' },
  { code: 'IN-JK', name: 'Jammu and Kashmir' },
  { code: 'IN-KA', name: 'Karnataka' },
  { code: 'IN-KL', name: 'Kerala' },
  { code: 'IN-LA', name: 'Ladakh' },
  { code: 'IN-LD', name: 'Lakshadweep' },
  { code: 'IN-MH', name: 'Maharashtra' },
  { code: 'IN-ML', name: 'Meghalaya' },
  { code: 'IN-MN', name: 'Manipur' },
  { code: 'IN-MP', name: 'Madhya Pradesh' },
  { code: 'IN-MZ', name: 'Mizoram' },
  { code: 'IN-NL', name: 'Nagaland' },
  { code: 'IN-OD', name: 'Odisha' },
  { code: 'IN-PB', name: 'Punjab' },
  { code: 'IN-PY', name: 'Puducherry' },
  { code: 'IN-RJ', name: 'Rajasthan' },
  { code: 'IN-SK', name: 'Sikkim' },
  { code: 'IN-TN', name: 'Tamil Nadu' },
  { code: 'IN-TG', name: 'Telangana' },
  { code: 'IN-TR', name: 'Tripura' },
  { code: 'IN-UP', name: 'Uttar Pradesh' },
  { code: 'IN-UK', name: 'Uttarakhand' },
  { code: 'IN-WB', name: 'West Bengal' }
];

const CODE_BY_NAME = new Map(CANONICAL_STATES.map(s => [s.name.toLowerCase(), s]));

// Known aliases / spelling variants
const ALIASES = {
  'andaman & nicobar islands': 'IN-AN',
  'andaman & nicobar island': 'IN-AN',
  'andaman and nicobar': 'IN-AN',
  'dadra & nagar haveli': 'IN-DH',
  'daman & diu': 'IN-DH',
  'dadra and nagar haveli': 'IN-DH',
  'daman and diu': 'IN-DH',
  'dadra and nagar haveli and daman and diu': 'IN-DH',
  'dnh and dd': 'IN-DH',
  'nct of delhi': 'IN-DL',
  'delhi': 'IN-DL',
  'jammu & kashmir': 'IN-JK',
  'jammu and kashmir': 'IN-JK',
  'orissa': 'IN-OD',
  'odisha': 'IN-OD',
  'pondicherry': 'IN-PY',
  'puducherry': 'IN-PY',
  'uttaranchal': 'IN-UK',
  'uttarakhand': 'IN-UK',
  'chattisgarh': 'IN-CT',
  'chhattisgarh': 'IN-CT',
  'arunanchal pradesh': 'IN-AR',
  'arunachal pradesh': 'IN-AR'
};

const DOWNLOAD_URL = 'https://raw.githubusercontent.com/udit-001/india-maps-data/main/geojson/india.geojson';

function downloadFile(url, destPath) {
  return new Promise((resolve, reject) => {
    if (fs.existsSync(destPath) && fs.statSync(destPath).size > 0) {
      console.log(`[P0-01] Using existing raw download: ${destPath}`);
      return resolve();
    }
    console.log(`[P0-01] Downloading GeoJSON from ${url}...`);
    const file = fs.createWriteStream(destPath);
    https.get(url, (response) => {
      if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
        return downloadFile(response.headers.location, destPath).then(resolve).catch(reject);
      }
      if (response.statusCode !== 200) {
        return reject(new Error(`Failed to download: HTTP ${response.statusCode}`));
      }
      response.pipe(file);
      file.on('finish', () => {
        file.close();
        console.log(`[P0-01] Download completed (${fs.statSync(destPath).size} bytes).`);
        resolve();
      });
    }).on('error', (err) => {
      fs.unlink(destPath, () => {});
      reject(err);
    });
  });
}

async function main() {
  console.log('=== [P0-01] Prepare India GeoJSON Dataset ===');
  
  if (!fs.existsSync(RAW_DIR)) {
    fs.mkdirSync(RAW_DIR, { recursive: true });
  }

  // 1. Download
  await downloadFile(DOWNLOAD_URL, RAW_FILE);

  // 2. Dissolve district boundaries by st_nm
  console.log('[P0-01] Dissolving districts into states via mapshaper...');
  execSync(`npx --yes mapshaper -i "${RAW_FILE}" -dissolve st_nm -o "${DISSOLVED_FILE}"`, {
    stdio: 'inherit'
  });

  // 3. Read dissolved GeoJSON and map names to canonical codes
  console.log('[P0-01] Reading and mapping state features...');
  const dissolvedData = JSON.parse(fs.readFileSync(DISSOLVED_FILE, 'utf8'));

  const mappedFeatures = [];
  const unmappedNames = [];

  for (const feature of dissolvedData.features) {
    const rawName = feature.properties.st_nm || feature.properties.ST_NM || feature.properties.name || '';
    const normName = rawName.trim().toLowerCase();

    let matchedState = CODE_BY_NAME.get(normName);
    if (!matchedState && ALIASES[normName]) {
      const code = ALIASES[normName];
      matchedState = CANONICAL_STATES.find(s => s.code === code);
    }

    if (!matchedState) {
      unmappedNames.push(rawName);
    } else {
      feature.properties = {
        code: matchedState.code,
        name: matchedState.name
      };
      mappedFeatures.push(feature);
    }
  }

  if (unmappedNames.length > 0) {
    console.error('[P0-01] FATAL: Found unmapped raw state names:', unmappedNames);
    process.exit(1);
  }

  // 4. Hard checks
  console.log('[P0-01] Running hard validation checks:');
  const codeSet = new Set(mappedFeatures.map(f => f.properties.code));

  // Check 1: exactly 36 features
  console.log(`- Feature count: ${mappedFeatures.length} (Expected: 36)`);
  if (mappedFeatures.length !== 36) {
    console.error(`[P0-01] FAILED: Feature count is ${mappedFeatures.length}, expected 36`);
    process.exit(1);
  }

  // Check 2: Jammu & Kashmir and Ladakh are two separate features
  const hasJK = codeSet.has('IN-JK');
  const hasLA = codeSet.has('IN-LA');
  console.log(`- Jammu and Kashmir (IN-JK) present: ${hasJK}, Ladakh (IN-LA) present: ${hasLA}`);
  if (!hasJK || !hasLA) {
    console.error('[P0-01] FAILED: Jammu & Kashmir and Ladakh must be two separate features');
    process.exit(1);
  }

  // Check 3: Telangana is separate from Andhra Pradesh
  const hasTG = codeSet.has('IN-TG');
  const hasAP = codeSet.has('IN-AP');
  console.log(`- Telangana (IN-TG) present: ${hasTG}, Andhra Pradesh (IN-AP) present: ${hasAP}`);
  if (!hasTG || !hasAP) {
    console.error('[P0-01] FAILED: Telangana and Andhra Pradesh must be separate features');
    process.exit(1);
  }

  // Check 4: Dadra and Nagar Haveli and Daman and Diu is one merged feature
  const dhCount = mappedFeatures.filter(f => f.properties.code === 'IN-DH').length;
  console.log(`- Dadra and Nagar Haveli and Daman and Diu (IN-DH) feature count: ${dhCount} (Expected: 1)`);
  if (dhCount !== 1) {
    console.error(`[P0-01] FAILED: IN-DH count is ${dhCount}, expected exactly 1 merged feature`);
    process.exit(1);
  }

  // Check 5: No feature missing or duplicated after mapping to the 36 codes
  if (codeSet.size !== 36) {
    console.error(`[P0-01] FAILED: Unique state code count is ${codeSet.size}, expected 36`);
    process.exit(1);
  }
  for (const canonical of CANONICAL_STATES) {
    if (!codeSet.has(canonical.code)) {
      console.error(`[P0-01] FAILED: Missing canonical state ${canonical.code} (${canonical.name})`);
      process.exit(1);
    }
  }
  console.log('- All 36 canonical state codes are uniquely present without duplicates or omissions.');

  // Ensure RFC 7946 winding order (exterior ring counter-clockwise, holes clockwise)
  function ringArea(ring) {
    let area = 0;
    for (let i = 0; i < ring.length - 1; i++) {
      const [x1, y1] = ring[i];
      const [x2, y2] = ring[i + 1];
      area += (x2 - x1) * (y2 + y1);
    }
    return area;
  }

  function rewindRings(rings) {
    rings.forEach((ring, idx) => {
      const a = ringArea(ring);
      if (idx === 0) {
        if (a < 0) ring.reverse();
      } else {
        if (a > 0) ring.reverse();
      }
    });
  }

  function rewindFeature(feature) {
    if (feature.geometry.type === 'Polygon') {
      rewindRings(feature.geometry.coordinates);
    } else if (feature.geometry.type === 'MultiPolygon') {
      feature.geometry.coordinates.forEach(rewindRings);
    }
  }

  mappedFeatures.forEach(rewindFeature);

  // Sort features by code for deterministic output
  mappedFeatures.sort((a, b) => a.properties.code.localeCompare(b.properties.code));
  const fullResGeoJson = {
    type: 'FeatureCollection',
    features: mappedFeatures
  };

  // Write mapped intermediate file for mapshaper simplification
  fs.writeFileSync(MAPPED_FILE, JSON.stringify(fullResGeoJson, null, 2), 'utf8');

  // 5. Output full resolution GeoJSON to backend
  fs.mkdirSync(path.dirname(BACKEND_OUTPUT), { recursive: true });
  fs.writeFileSync(BACKEND_OUTPUT, JSON.stringify(fullResGeoJson), 'utf8');
  const fullResSizeKB = (fs.statSync(BACKEND_OUTPUT).size / 1024).toFixed(1);
  console.log(`[P0-01] Wrote full-res GeoJSON: ${BACKEND_OUTPUT} (${fullResSizeKB} KB)`);

  // 6. Simplify to 100-250 KB (target <= 300 KB) for frontend
  fs.mkdirSync(path.dirname(FRONTEND_OUTPUT), { recursive: true });
  console.log('[P0-01] Generating simplified GeoJSON for frontend (target 100-250 KB, <= 300 KB)...');
  
  // Find a simplification level yielding between 100 KB and 250 KB (never above 300 KB)
  let simplifyPct = 80;
  let simplifiedSize = 0;
  while (simplifyPct >= 5) {
    execSync(`npx --yes mapshaper -i "${MAPPED_FILE}" -simplify ${simplifyPct}% keep-shapes -o "${FRONTEND_OUTPUT}"`, {
      stdio: 'pipe'
    });
    simplifiedSize = fs.statSync(FRONTEND_OUTPUT).size;
    const sizeKB = (simplifiedSize / 1024).toFixed(1);
    console.log(`- Tested simplify ${simplifyPct}%: size = ${sizeKB} KB (${simplifiedSize} bytes)`);
    if (simplifiedSize <= 250 * 1024 && simplifiedSize >= 100 * 1024) {
      break;
    }
    if (simplifiedSize > 250 * 1024) {
      simplifyPct -= 5;
    } else {
      break;
    }
  }

  if (simplifiedSize > 300 * 1024) {
    console.error(`[P0-01] FAILED: Simplified GeoJSON size is ${simplifiedSize} bytes (> 300 KB limit)`);
    process.exit(1);
  }

  // Ensure frontend simplified GeoJSON only has { code, name } in properties and RFC 7946 winding
  const frontendData = JSON.parse(fs.readFileSync(FRONTEND_OUTPUT, 'utf8'));
  for (const f of frontendData.features) {
    rewindFeature(f);
    f.properties = {
      code: f.properties.code,
      name: f.properties.name
    };
  }
  fs.writeFileSync(FRONTEND_OUTPUT, JSON.stringify(frontendData), 'utf8');
  const finalSizeKB = (fs.statSync(FRONTEND_OUTPUT).size / 1024).toFixed(1);
  console.log(`[P0-01] Wrote simplified GeoJSON: ${FRONTEND_OUTPUT} (${finalSizeKB} KB <= 300 KB limit)`);

  console.log('=== [P0-01] All checks passed successfully. ===');
}

main().catch(err => {
  console.error('[P0-01] ERROR:', err);
  process.exit(1);
});

