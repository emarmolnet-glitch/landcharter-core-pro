import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';
import * as cheerio from 'cheerio';

const rootDir = process.cwd();
const indexHtmlSource = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

// Load compiled translations
const translationsPath = new URL('../public/js_translations/en.js', import.meta.url);
const overridesPath = new URL('../src/i18n/en-overrides.json', import.meta.url);

test('1. public/js_translations/en.js exists, is valid executable JS, exposes dictionary, and respects en-overrides.json', async () => {
  assert.ok(existsSync(translationsPath), 'public/js_translations/en.js must exist on disk');

  const fileContent = readFileSync(translationsPath, 'utf8');
  assert.ok(fileContent.length > 500, 'en.js must not be empty');

  // Execute in isolated sandbox
  const sandbox = { window: {}, globalThis: {}, module: { exports: {} } };
  vm.createContext(sandbox);
  vm.runInContext(fileContent, sandbox);

  const dict = sandbox.window.__LANDCHARTER_EN_DICT__ || sandbox.globalThis.__LANDCHARTER_EN_DICT__ || sandbox.module.exports;
  assert.ok(dict && typeof dict === 'object', '__LANDCHARTER_EN_DICT__ must be exposed');

  const dictKeys = Object.keys(dict);
  assert.ok(dictKeys.length >= 1000, `Dictionary should contain at least 1000 keys, got ${dictKeys.length}`);

  // Check en-overrides.json strict priority
  assert.ok(existsSync(overridesPath), 'src/i18n/en-overrides.json must exist');
  const overrides = JSON.parse(readFileSync(overridesPath, 'utf8'));

  for (const [key, expectedVal] of Object.entries(overrides)) {
    assert.equal(dict[key], expectedVal, `Override for "${key}" must match strictly: expected "${expectedVal}", got "${dict[key]}"`);
  }

  // Mandatory 21 road logistics terms
  const requiredTerms = {
    'Cargador': 'Shipper',
    'Remitente': 'Shipper',
    'Transportista': 'Carrier',
    'Flota': 'Fleet',
    'Camión completo': 'Full Truckload (FTL)',
    'Grupaje': 'Less-than-Truckload (LTL)',
    'Lona / Tautliner': 'Curtainsider / Tautliner',
    'Frigorífico': 'Reefer Truck',
    'Portacontenedores': 'Container Chassis',
    'Peajes': 'Tolls',
    'Diésel / Gasoil': 'Diesel',
    'Carta de Porte (CMR)': 'CMR Consignment Note',
    'Origen': 'Origin',
    'Destino': 'Destination',
    'Tiempo de tránsito': 'Transit Time',
    'Distancia': 'Distance',
    'Paralización': 'Waiting Time / Detention',
    'Carga': 'Loading',
    'Descarga': 'Unloading',
    'Tarifa': 'Rate',
    'Margen': 'Margin',
    'Idioma': 'Language',
    'Expediente': 'Dossier',
    'Confort Visual': 'Visual Comfort'
  };

  for (const [term, expected] of Object.entries(requiredTerms)) {
    assert.equal(dict[term], expected, `Dictionary must have mandatory road term "${term}" -> "${expected}"`);
  }
});

test('2. tr() translates fixed entries, uppercase, dynamic patterns in en, and preserves intact es and fr', async () => {
  // Execute dictionary in global scope
  const dictContent = readFileSync(translationsPath, 'utf8');
  const dictFn = new Function(dictContent);
  dictFn();

  const { tr, setAppLanguage } = await import('../src/i18n/staticEnglishRuntime.mjs');

  // Exact matches in 'en'
  assert.equal(tr('Cargador', 'en'), 'Shipper');
  assert.equal(tr('Remitente', 'en'), 'Shipper');
  assert.equal(tr('Transportista', 'en'), 'Carrier');
  assert.equal(tr('Flota', 'en'), 'Fleet');
  assert.equal(tr('Peajes', 'en'), 'Tolls');
  assert.equal(tr('Origen', 'en'), 'Origin');
  assert.equal(tr('Destino', 'en'), 'Destination');

  // ALL-CAPS preservation
  assert.equal(tr('CARGADOR', 'en'), 'SHIPPER');
  assert.equal(tr('REMITENTE', 'en'), 'SHIPPER');
  assert.equal(tr('TRANSPORTISTA', 'en'), 'CARRIER');
  assert.equal(tr('PEAJES', 'en'), 'TOLLS');
  assert.equal(tr('ORIGEN', 'en'), 'ORIGIN');
  assert.equal(tr('DESTINO', 'en'), 'DESTINATION');

  // Dynamic patterns: distances, speeds, consumptions, costs, relative time, counts
  assert.equal(tr('120 km', 'en'), '120 km');
  assert.equal(tr('80 km/h', 'en'), '80 km/h');
  assert.equal(tr('32 L/100km', 'en'), '32 L/100km');
  assert.equal(tr('1.45 €/km', 'en'), '1.45 €/km');
  assert.equal(tr('2.10 $/km', 'en'), '2.10 $/km');
  assert.equal(tr('45 €/t', 'en'), '45 €/t');
  assert.equal(tr('55 €/h', 'en'), '55 €/h');
  assert.equal(tr('Hace 5 min', 'en'), '5 min ago');
  assert.equal(tr('Hace 2 horas', 'en'), '2 h ago');
  assert.equal(tr('Hace 3 días', 'en'), '3 d ago');
  assert.equal(tr('Hace un momento', 'en'), 'Just now');
  assert.equal(tr('3 camiones', 'en'), '3 trucks');
  assert.equal(tr('1 camión', 'en'), '1 truck');
  assert.equal(tr('4 rutas', 'en'), '4 routes');
  assert.equal(tr('1 oferta', 'en'), '1 offer');
  assert.equal(tr('6 expedientes', 'en'), '6 dossiers');

  // Concatenated alerts & labels
  assert.equal(tr('Alerta: Retraso en ruta', 'en'), 'Alert: Route delay');
  assert.equal(tr('Error: Fallo de conexión', 'en'), 'Error: Connection error');

  // Preservation in Spanish 'es' and French 'fr'
  assert.equal(tr('Cargador', 'es'), 'Cargador');
  assert.equal(tr('Transportista', 'es'), 'Transportista');
  assert.equal(tr('3 camiones', 'es'), '3 camiones');
  assert.equal(tr('Cargador', 'fr'), 'Cargador');
  assert.equal(tr('Transportista', 'fr'), 'Transportista');
  assert.equal(tr('3 camiones', 'fr'), '3 camiones');
});

test('3. Main HTML disables Google Translate in en and es, enables in secondary, and has acronym firewall', () => {
  // Google Translate cookie cleanup in 'es' and 'en'
  assert.match(indexHtmlSource, /function clearGoogtransCookie\(\)/);
  assert.match(indexHtmlSource, /googtrans=/);

  // Checks tri-modal logic
  assert.match(indexHtmlSource, /activeLang === 'es'/);
  assert.match(indexHtmlSource, /activeLang === 'en'/);

  // HTML attributes in es and en
  assert.match(indexHtmlSource, /document\.documentElement\.lang = 'es'/);
  assert.match(indexHtmlSource, /document\.documentElement\.lang = 'en'/);
  assert.match(indexHtmlSource, /setAttribute\('translate',\s*'no'\)/);
  assert.match(indexHtmlSource, /classList\.add\('notranslate'\)/);

  // Acronym firewall: applyNotranslateProtections MUST NOT execute in es or en
  assert.match(indexHtmlSource, /function applyNotranslateProtections\(\)/);
  assert.match(
    indexHtmlSource,
    /if\s*\(\s*(?:activeLang|current|currentLang)\s*===\s*['"]es['"]\s*\|\|\s*(?:activeLang|current|currentLang)\s*===\s*['"]en['"]\s*\)\s*(?:return|return;)/,
    'applyNotranslateProtections must exit early for es and en'
  );

  // Ecosystem events fired
  assert.match(indexHtmlSource, /['"]language:change['"]/);
  assert.match(indexHtmlSource, /['"]seacharter:language-change['"]/);
  assert.match(indexHtmlSource, /['"]core-pro:language-change['"]/);

  // Ecosystem localStorage keys synchronized
  assert.match(indexHtmlSource, /localStorage\.setItem\(['"]landcharter_lang['"]/);
  assert.match(indexHtmlSource, /localStorage\.setItem\(['"]seacharter_lang['"]/);
  assert.match(indexHtmlSource, /localStorage\.setItem\(['"]rodahmar_lang['"]/);
  assert.match(indexHtmlSource, /localStorage\.setItem\(['"]core_pro_lang['"]/);
});

test('4. applyStaticEnglishToDom translates under notranslate, translates placeholders without touching .value, and translates options preserving option.value', async () => {
  const { applyStaticEnglishToDom, origTextByNode, origAttrsByElement, origOptionTextByElement } = await import('../src/i18n/staticEnglishRuntime.mjs');

  // Setup DOM mock simulation
  const textNode1 = { nodeType: 3, nodeValue: 'Cargador', parentElement: { tagName: 'DIV', hasAttribute: () => false, closest: () => null } };
  const textNode2 = { nodeType: 3, nodeValue: 'Transportista', parentElement: { tagName: 'SPAN', hasAttribute: () => false, closest: () => null } };

  const inputEl = {
    tagName: 'INPUT',
    hasAttribute: () => false,
    closest: () => null,
    getAttribute: (attr) => attr === 'placeholder' ? 'Buscar en base de datos' : null,
    setAttribute: (attr, val) => { inputEl[attr] = val; },
    value: 'TRACTOR_1234_ABC', // .value must never be modified!
    placeholder: 'Buscar en base de datos'
  };

  const optionEl = {
    tagName: 'OPTION',
    hasAttribute: () => false,
    closest: () => null,
    textContent: 'Origen',
    value: 'ORIGIN_CODE_ES_001' // option.value must never be modified!
  };

  const mockRoot = {
    querySelectorAll: (sel) => {
      if (sel.includes('placeholder')) return [inputEl];
      if (sel === 'option') return [optionEl];
      return [];
    }
  };

  // Mock global document
  const prevDoc = globalThis.document;
  globalThis.document = {
    body: mockRoot,
    documentElement: { lang: 'en', classList: { contains: () => false } },
    createTreeWalker: (_root, _whatToShow, filter) => {
      const nodes = [textNode1, textNode2];
      let idx = 0;
      return {
        nextNode: () => {
          while (idx < nodes.length) {
            const n = nodes[idx++];
            if (filter.acceptNode(n) === 1) { // NodeFilter.FILTER_ACCEPT = 1
              return n;
            }
          }
          return null;
        },
        currentNode: null
      };
    }
  };

  globalThis.window = globalThis.window || {};
  globalThis.window.currentLanguage = 'en';

  try {
    applyStaticEnglishToDom(mockRoot);

    // Verify text nodes translated under notranslate
    assert.equal(textNode1.nodeValue, 'Shipper', 'Text node "Cargador" must be translated to "Shipper"');
    assert.equal(textNode2.nodeValue, 'Carrier', 'Text node "Transportista" must be translated to "Carrier"');

    // Verify input placeholder translated and .value strictly unchanged
    assert.equal(inputEl.placeholder, 'Search in database', 'Placeholder must be translated to "Search in database"');
    assert.equal(inputEl.value, 'TRACTOR_1234_ABC', 'input.value MUST remain completely intact and untouched');

    // Verify option textContent translated and option.value strictly unchanged
    assert.equal(optionEl.textContent, 'Origin', 'Option text must be translated to "Origin"');
    assert.equal(optionEl.value, 'ORIGIN_CODE_ES_001', 'option.value MUST remain completely intact and untouched');
  } finally {
    globalThis.document = prevDoc;
  }
});

test('5. Quantitative global coverage test: scans entire visible body and confirms >= 95% real English coverage', () => {
  // Load compiled en.js
  const dictContent = readFileSync(translationsPath, 'utf8');
  const dictFn = new Function(dictContent);
  dictFn();
  const dict = globalThis.__LANDCHARTER_EN_DICT__ || window.__LANDCHARTER_EN_DICT__;

  const overrides = JSON.parse(readFileSync(overridesPath, 'utf8'));
  const fullDict = { ...dict, ...overrides };

  // Parse index.html with Cheerio
  const $ = cheerio.load(indexHtmlSource);
  $('script, style, noscript, svg, template').remove();

  const items = [];
  $('*').each((_, el) => {
    $(el).contents().each((_, child) => {
      if (child.type === 'text') {
        const t = child.data.trim();
        // Skip pure numbers, codes, punctuation
        if (t && t.length > 1 && !/^[0-9.,/:$€%#+*()\-–—_'"\s]+$/.test(t)) {
          items.push(t);
        }
      }
    });

    for (const attr of ['placeholder', 'title', 'aria-label']) {
      const val = $(el).attr(attr);
      if (val && val.trim() && val.trim().length > 1 && !/^[0-9.,/:$€%#+*()\-–—_'"\s]+$/.test(val.trim())) {
        items.push(val.trim());
      }
    }
  });

  const uniqueItems = [...new Set(items)];
  let covered = 0;
  const pending = [];

  for (const str of uniqueItems) {
    const norm = str.replace(/\s+/g, ' ').trim();
    if (fullDict[str] || fullDict[norm]) {
      covered++;
    } else {
      pending.push(str);
    }
  }

  const coveragePercent = (covered / uniqueItems.length) * 100;
  console.log(`\n[Coverage Report] ${covered}/${uniqueItems.length} items covered (${coveragePercent.toFixed(2)}%)`);
  if (pending.length > 0) {
    console.log(`[Pending Strings (${pending.length})]:`, pending.slice(0, 10));
  }

  assert.ok(
    coveragePercent >= 95.0,
    `English static coverage must be >= 95.0%, currently ${coveragePercent.toFixed(2)}%`
  );
});

test('6. Outgoing fetch calls to DataBridge send X-Maritime-Lang and uiLanguage', () => {
  // Check index.html fetch interceptor
  assert.match(indexHtmlSource, /X-Maritime-Lang/);
  assert.match(indexHtmlSource, /calm-shortbread-55bcfc\.netlify\.app/);
  assert.match(indexHtmlSource, /sync-road/);
  assert.match(indexHtmlSource, /madre-chat/);
  assert.match(indexHtmlSource, /uiLanguage/);

  // Check GlobalMadreDrawer.jsx
  const drawerSource = readFileSync(new URL('../src/components/GlobalMadreDrawer.jsx', import.meta.url), 'utf8');
  assert.match(drawerSource, /X-Maritime-Lang/);
  assert.match(drawerSource, /uiLanguage/);

  // Check dataBridgeSyncService.js
  const serviceSource = readFileSync(new URL('../dataBridgeSyncService.js', import.meta.url), 'utf8');
  assert.match(serviceSource, /X-Maritime-Lang/);
  assert.match(serviceSource, /uiLanguage/);

  // Check sea-assistant-entry.js
  const assistantSource = readFileSync(new URL('../src/sea-assistant-entry.js', import.meta.url), 'utf8');
  assert.match(assistantSource, /X-Maritime-Lang/);
  assert.match(assistantSource, /uiLanguage/);
});

test('7. Assistant messages, Cerebro handoff, calculated operation toasts translate to English, and /api/routing/truck is properly routed', async () => {
  const { tr } = await import('../src/i18n/staticEnglishRuntime.mjs');

  // 1. Proactive greeting in en
  const greetingEs = '¡Hola! Veo que estás trabajando en la sección de Mapa. ¿Quieres que analicemos si falta algún dato, comprobemos si todo es correcto, o velemos por lo que deberías modificar según tu estrategia comercial?';
  const greetingEn = tr(greetingEs, 'en');
  assert.match(greetingEn, /^Hello! I see you are working on the Map section\./);

  // Dynamic module greeting test
  const calcGreetingEs = '¡Hola! Veo que estás trabajando en la sección de Calculadora. ¿Quieres que analicemos si falta algún dato, comprobemos si todo es correcto, o velemos por lo que deberías modificar según tu estrategia comercial?';
  const calcGreetingEn = tr(calcGreetingEs, 'en');
  assert.match(calcGreetingEn, /^Hello! I see you are working on the Calculator section\./);

  // 2. Cerebro handoff to Core Assistant in en
  const handoffEs = '✅ Los cálculos de Cerebro se han volcado en pantalla. Ya estoy al mando. ¿Quieres que ajustemos márgenes, servicios adicionales o generemos el reporte?';
  const handoffEn = tr(handoffEs, 'en');
  assert.match(handoffEn, /Cerebro's calculations have been loaded on screen\. I am now in control/);

  // 3. Toast of operation calculated in en
  const toastEs = 'Operación completa calculada: costes, PDAs, ajustes, ruta, fletes y demoras.';
  const toastEn = tr(toastEs, 'en');
  assert.equal(toastEn, 'Complete operation calculated: costs, PDAs, adjustments, route, freights and demurrage.');

  // 4. Verify /api/routing/truck in _redirects and public/_redirects
  const redirects = readFileSync(new URL('../_redirects', import.meta.url), 'utf8');
  const pubRedirects = readFileSync(new URL('../public/_redirects', import.meta.url), 'utf8');
  assert.match(redirects, /\/api\/routing\/truck\s+\/\.netlify\/functions\/routing-truck\s+200!/);
  assert.match(pubRedirects, /\/api\/routing\/truck\s+\/\.netlify\/functions\/routing-truck\s+200!/);
});
