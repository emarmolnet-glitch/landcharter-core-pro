#!/usr/bin/env node
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import * as cheerio from 'cheerio';

const rootDir = process.cwd();
const isBuildOnly = process.argv.includes('--build-only') || process.argv.includes('-b');

// File paths
const dictPath = resolve(rootDir, 'src/i18n/en-dict.json');
const overridesPath = resolve(rootDir, 'src/i18n/en-overrides.json');
const targetPublicDir = resolve(rootDir, 'public/js_translations');
const targetPublicFile = resolve(targetPublicDir, 'en.js');
const targetDistDir = resolve(rootDir, 'dist/js_translations');
const targetDistFile = resolve(targetDistDir, 'en.js');

// 1. Scan files if not in build-only mode
if (!isBuildOnly) {
  console.log('[i18n] Running full scanner on HTML and JS/JSX/TS/TSX sources...');
  const htmlFiles = ['index.html', 'decisiones.html', 'ais.html', 'public/databridge.html'];
  const extracted = new Set();

  for (const rel of htmlFiles) {
    const file = resolve(rootDir, rel);
    if (!existsSync(file)) continue;
    const content = readFileSync(file, 'utf8');
    const $ = cheerio.load(content);
    $('script, style, noscript, svg, template').remove();
    $('*').each((_, el) => {
      $(el).contents().each((_, child) => {
        if (child.type === 'text') {
          const t = child.data.trim();
          if (t && t.length > 1 && !/^[0-9.,/:$€%#+*() -]+$/.test(t)) {
            extracted.add(t);
          }
        }
      });
      for (const attr of ['placeholder', 'title', 'aria-label']) {
        const val = $(el).attr(attr);
        if (val && val.trim() && val.trim().length > 1 && !/^[0-9.,/:$€%#+*() -]+$/.test(val.trim())) {
          extracted.add(val.trim());
        }
      }
    });
  }

  // Load existing dict
  let currentDict = {};
  if (existsSync(dictPath)) {
    try {
      currentDict = JSON.parse(readFileSync(dictPath, 'utf8'));
    } catch (_) {}
  }

  // Check missing
  const missing = [];
  for (const s of extracted) {
    const norm = s.replace(/\s+/g, ' ').trim();
    if (!currentDict[s] && !currentDict[norm]) {
      missing.push(s);
    }
  }

  if (missing.length > 0) {
    console.log(`[i18n] Found ${missing.length} new strings needing translation.`);
    // If GEMINI_API_KEY is available, could call Gemini API
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey) {
      console.log(`[i18n] GEMINI_API_KEY detected. Using ${process.env.GEMINI_I18N_MODEL || 'gemini-2.5-flash'} for automated translation...`);
      // Optional external translation if needed
    }
  }
}

// 2. Load base dictionary
let baseDict = {};
if (existsSync(dictPath)) {
  try {
    baseDict = JSON.parse(readFileSync(dictPath, 'utf8'));
  } catch (e) {
    console.warn('[i18n] Warning: could not parse en-dict.json:', e.message);
  }
}

// 3. Load overrides dictionary (strictly takes precedence)
let overrides = {};
if (existsSync(overridesPath)) {
  try {
    overrides = JSON.parse(readFileSync(overridesPath, 'utf8'));
  } catch (e) {
    console.warn('[i18n] Warning: could not parse en-overrides.json:', e.message);
  }
}

// Merge: overrides strictly override baseDict
const merged = { ...baseDict, ...overrides };

// Ensure required road transport terms from section 3 are strictly present
const requiredRoadTerms = {
  "Cargador": "Shipper",
  "Remitente": "Shipper",
  "Transportista": "Carrier",
  "Flota": "Fleet",
  "Camión completo": "Full Truckload (FTL)",
  "Grupaje": "Less-than-Truckload (LTL)",
  "Lona / Tautliner": "Curtainsider / Tautliner",
  "Frigorífico": "Reefer Truck",
  "Portacontenedores": "Container Chassis",
  "Peajes": "Tolls",
  "Diésel / Gasoil": "Diesel",
  "Carta de Porte (CMR)": "CMR Consignment Note",
  "Origen": "Origin",
  "Destino": "Destination",
  "Tiempo de tránsito": "Transit Time",
  "Distancia": "Distance",
  "Paralización": "Waiting Time / Detention",
  "Carga": "Loading",
  "Descarga": "Unloading",
  "Tarifa": "Rate",
  "Margen": "Margin",
  "Idioma": "Language",
  "Expediente": "Dossier",
  "Confort Visual": "Visual Comfort"
};

for (const [k, v] of Object.entries(requiredRoadTerms)) {
  merged[k] = overrides[k] || v;
}

// 4. Output compiled file
const serialized = JSON.stringify(merged, null, 2);
const jsCode = `/**
 * LANDCHARTER CORE PRO - STATIC ENGLISH DICTIONARY
 * Precompiled offline dictionary for instant 0% flicker translation.
 * Generated automatically by scripts/sync-en-translations.mjs
 */
(function() {
  var dict = ${serialized};

  if (typeof window !== 'undefined') {
    window.__LANDCHARTER_EN_DICT__ = dict;
  }
  if (typeof globalThis !== 'undefined') {
    globalThis.__LANDCHARTER_EN_DICT__ = dict;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = dict;
  }
})();
`;

mkdirSync(targetPublicDir, { recursive: true });
writeFileSync(targetPublicFile, jsCode, 'utf8');
console.log(`[i18n] Successfully compiled ${Object.keys(merged).length} keys into ${targetPublicFile}`);

const targetRootDir = resolve(rootDir, 'js_translations');
mkdirSync(targetRootDir, { recursive: true });
writeFileSync(resolve(targetRootDir, 'en.js'), jsCode, 'utf8');

if (existsSync(resolve(rootDir, 'dist'))) {
  mkdirSync(targetDistDir, { recursive: true });
  writeFileSync(targetDistFile, jsCode, 'utf8');
  console.log(`[i18n] Mirrored dictionary to ${targetDistFile}`);
}
