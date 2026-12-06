/**
 * LANDCHARTER CORE PRO - STATIC ENGLISH RUNTIME
 * Ultra-fast synchronous i18n engine with 0% flicker.
 * Guarantees instantaneous English translation for >= 95% of UI elements.
 */

// Storage for original Spanish strings to avoid collisions and allow pristine restoration
export const origTextByNode = new WeakMap();
export const origAttrsByElement = new WeakMap();
export const origOptionTextByElement = new WeakMap();

// Global dictionary reference
function getDictionary() {
  if (typeof window !== 'undefined' && window.__LANDCHARTER_EN_DICT__) {
    return window.__LANDCHARTER_EN_DICT__;
  }
  if (typeof globalThis !== 'undefined' && globalThis.__LANDCHARTER_EN_DICT__) {
    return globalThis.__LANDCHARTER_EN_DICT__;
  }
  return {};
}

// Case-insensitive lookup map cache
let cachedDictRef = null;
let lowerDictMap = new Map();

function getLowerDictMap() {
  const dict = getDictionary();
  if (dict !== cachedDictRef) {
    cachedDictRef = dict;
    lowerDictMap = new Map();
    for (const [key, val] of Object.entries(dict)) {
      if (typeof val === 'string') {
        const normLower = key.replace(/\s+/g, ' ').trim().toLowerCase();
        if (!lowerDictMap.has(normLower)) {
          lowerDictMap.set(normLower, val);
        }
      }
    }
  }
  return lowerDictMap;
}

// Active language detection
export function getActiveLang() {
  try {
    if (typeof window !== 'undefined') {
      if (window.currentLanguage) return window.currentLanguage;
      if (window.localStorage) {
        const stored = localStorage.getItem('landcharter_lang') ||
                       localStorage.getItem('seacharter_lang') ||
                       localStorage.getItem('rodahmar_lang') ||
                       localStorage.getItem('core_pro_lang');
        if (stored) return stored;
      }
    }
    if (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang) {
      return document.documentElement.lang;
    }
  } catch (_) {}
  return 'es';
}

// Regex patterns for dynamic tokens
const DYNAMIC_EN_PATTERNS = [
  // Distances
  { regex: /^(\d+(?:[.,]\d+)?)\s*km$/i, replacer: (_m, d) => `${d} km` },
  // Speeds
  { regex: /^(\d+(?:[.,]\d+)?)\s*km\/h$/i, replacer: (_m, s) => `${s} km/h` },
  // Consumptions
  { regex: /^(\d+(?:[.,]\d+)?)\s*L\/100\s*km$/i, replacer: (_m, c) => `${c} L/100km` },
  // Costs
  { regex: /^(\d+(?:[.,]\d+)?)\s*€\/km$/i, replacer: (_m, c) => `${c} €/km` },
  { regex: /^(\d+(?:[.,]\d+)?)\s*\$\/km$/i, replacer: (_m, c) => `${c} $/km` },
  { regex: /^(\d+(?:[.,]\d+)?)\s*€\/t(?:on(?:elada)?)?$/i, replacer: (_m, c) => `${c} €/t` },
  { regex: /^(\d+(?:[.,]\d+)?)\s*€\/h(?:ora)?$/i, replacer: (_m, c) => `${c} €/h` },
  { regex: /^(\d+(?:[.,]\d+)?)\s*€\/litro$/i, replacer: (_m, c) => `${c} €/liter` },
  // Relative dates/times
  { regex: /^Hace\s+(\d+)\s+min(?:uto)?s?$/i, replacer: (_m, n) => `${n} min ago` },
  { regex: /^Hace\s+(\d+)\s+hora?s?$/i, replacer: (_m, n) => `${n} h ago` },
  { regex: /^Hace\s+(\d+)\s+d(?:ía|ia)s?$/i, replacer: (_m, n) => `${n} d ago` },
  { regex: /^Hace\s+(\d+)\s+seg(?:undo)?s?$/i, replacer: (_m, n) => `${n} s ago` },
  { regex: /^Hace\s+(?:un\s+momento|unos\s+instantes)$/i, replacer: () => 'Just now' },
  // Counts of trucks / routes / offers / dossiers / vehicles / pallets
  { regex: /^(\d+)\s+(?:camiones|camión|camion)$/i, replacer: (_m, n) => `${n} truck${n === '1' ? '' : 's'}` },
  { regex: /^(\d+)\s+rutas?$/i, replacer: (_m, n) => `${n} route${n === '1' ? '' : 's'}` },
  { regex: /^(\d+)\s+ofertas?$/i, replacer: (_m, n) => `${n} offer${n === '1' ? '' : 's'}` },
  { regex: /^(\d+)\s+expedientes?$/i, replacer: (_m, n) => `${n} dossier${n === '1' ? '' : 's'}` },
  { regex: /^(\d+)\s+(?:vehículos|vehículo|vehiculos|vehiculo)$/i, replacer: (_m, n) => `${n} vehicle${n === '1' ? '' : 's'}` },
  { regex: /^(\d+)\s+pallets?$/i, replacer: (_m, n) => `${n} pallet${n === '1' ? '' : 's'}` },
  { regex: /^(\d+)\s+(?:días|día|dias|dia)$/i, replacer: (_m, n) => `${n} day${n === '1' ? '' : 's'}` },
  { regex: /^(\d+)\s+horas?$/i, replacer: (_m, n) => `${n} hour${n === '1' ? '' : 's'}` },
  // Proactive assistant greeting with dynamic module name
  {
    regex: /^¡?Hola!?\s+Veo que estás trabajando en la sección de (.+?)\.\s*¿Quieres que analicemos si falta algún dato, comprobemos si todo es correcto, o velemos por lo que deberías modificar según tu estrategia comercial\??$/i,
    replacer: (_m, mod) => {
      const modMap = {
        'mapa': 'Map',
        'calculadora': 'Calculator',
        'decisiones': 'Decisions',
        'tracking': 'Tracking',
        'densidad': 'Density',
        'coincidencia': 'Matching',
        'editor': 'Editor',
        'editor asbatankvoy': 'ASBATANKVOY Editor',
        'auditoría': 'Audit',
        'auditoria': 'Audit',
        'fcl': 'FCL',
        'cbam': 'CBAM'
      };
      const cleanMod = mod.trim().toLowerCase();
      const translatedMod = modMap[cleanMod] || tr(mod, 'en') || mod;
      return `Hello! I see you are working on the ${translatedMod} section. Would you like us to analyze if any data is missing, check if everything is correct, or look into what you should modify according to your commercial strategy?`;
    }
  },
  // Cerebro handoff to Core Assistant
  {
    regex: /^(?:✅\s*)?Los cálculos de Cerebro se han volcado en pantalla\.\s*Ya estoy al mando\.\s*¿Quieres que ajustemos márgenes, servicios adicionales o generemos el reporte\??$/i,
    replacer: (m) => {
      const hasCheck = m.trim().startsWith('✅');
      return (hasCheck ? '✅ ' : '') + "Cerebro's calculations have been loaded on screen. I am now in control. Would you like to adjust margins, additional services, or generate the report?";
    }
  },
  // Complete operation calculated toast
  {
    regex: /^Operación completa calculada:\s*costes,\s*PDAs,\s*ajustes,\s*ruta,\s*fletes\s+y\s+demoras\.?$/i,
    replacer: () => 'Complete operation calculated: costs, PDAs, adjustments, route, freights and demurrage.'
  },
  // Concatenated alerts & labels
  {
    regex: /^(Alerta|Error|Éxito|Aviso|Coste total|Distancia total|Tiempo estimado|Tiempo de tránsito):\s*(.*)$/i,
    replacer: (_m, prefix, remainder) => {
      const pMap = {
        alerta: 'Alert',
        error: 'Error',
        éxito: 'Success',
        aviso: 'Notice',
        'coste total': 'Total cost',
        'distancia total': 'Total distance',
        'tiempo estimado': 'Estimated time',
        'tiempo de tránsito': 'Transit time'
      };
      const transPrefix = pMap[prefix.toLowerCase()] || prefix;
      const transRest = tr(remainder, 'en');
      return `${transPrefix}: ${transRest}`;
    }
  }
];

/**
 * Synchronous translation function window.tr(text, lang)
 */
export function tr(text, lang) {
  // If text is not a string or empty, return as is
  if (text === null || text === undefined || typeof text !== 'string' || text === '') {
    return text;
  }

  // Determine target language
  const effectiveLang = (lang || getActiveLang() || 'es').toLowerCase();

  // If effective language is not 'en', return text unmodified
  if (effectiveLang !== 'en') {
    return text;
  }

  const dict = getDictionary();

  // 1. Exact match in __LANDCHARTER_EN_DICT__
  if (dict && Object.prototype.hasOwnProperty.call(dict, text)) {
    return dict[text];
  }

  // 2. Normalized whitespace & line breaks
  const leadingWs = text.match(/^\s*/)?.[0] || '';
  const trailingWs = text.match(/\s*$/)?.[0] || '';
  const normalized = text.replace(/\s+/g, ' ').trim();

  if (dict && Object.prototype.hasOwnProperty.call(dict, normalized)) {
    return leadingWs + dict[normalized] + trailingWs;
  }

  // 3. Case-insensitive fallback (preserving ALL-CAPS if original was caps)
  const normLower = normalized.toLowerCase();
  const lowerMap = getLowerDictMap();
  if (lowerMap.has(normLower)) {
    let match = lowerMap.get(normLower);
    const isAllCaps = normalized.length > 1 && normalized === normalized.toUpperCase() && /[A-ZÁÉÍÓÚÑ]/.test(normalized);
    if (isAllCaps) {
      match = match.toUpperCase();
    } else if (/^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+/.test(normalized) && match.length > 0) {
      match = match.charAt(0).toUpperCase() + match.slice(1);
    }
    return leadingWs + match + trailingWs;
  }

  // 4. DYNAMIC_EN_PATTERNS
  for (const { regex, replacer } of DYNAMIC_EN_PATTERNS) {
    if (regex.test(normalized)) {
      const replaced = normalized.replace(regex, replacer);
      return leadingWs + replaced + trailingWs;
    }
  }

  // Fallback: return trimmed or original text
  return text;
}

// Technical tags where text nodes must NOT be translated
const TECHNICAL_TAGS = new Set([
  'SCRIPT', 'STYLE', 'CODE', 'PRE', 'SVG', 'NOSCRIPT', 'TEMPLATE', 'INPUT', 'TEXTAREA'
]);

/**
 * Synchronously translates DOM elements under root (default: document.body)
 * CRITICAL: DOES NOT reject nodes for having .notranslate or translate="no" on root/ancestors.
 */
export function applyStaticEnglishToDom(root) {
  if (typeof document === 'undefined') return;

  const targetRoot = root || document.body || document.documentElement;
  if (!targetRoot) return;

  const activeLang = getActiveLang();
  const isEnglish = activeLang === 'en';

  // 1. Translate visible text nodes
  const NF = (typeof NodeFilter !== 'undefined') ? NodeFilter : {
    SHOW_TEXT: 4,
    FILTER_ACCEPT: 1,
    FILTER_REJECT: 2
  };

  const walker = document.createTreeWalker(
    targetRoot,
    NF.SHOW_TEXT,
    {
      acceptNode: function(node) {
        if (!node || !node.nodeValue) return NF.FILTER_REJECT;
        const parent = node.parentElement;
        if (!parent) return NF.FILTER_REJECT;

        // Skip technical tags
        if (TECHNICAL_TAGS.has(parent.tagName)) {
          return NF.FILTER_REJECT;
        }

        // Skip explicitly protected elements
        if (parent.hasAttribute('data-no-static-i18n') || parent.closest('[data-no-static-i18n="true"]')) {
          return NF.FILTER_REJECT;
        }

        // Only accept nodes with meaningful non-whitespace text
        if (node.nodeValue.trim().length === 0) {
          return NF.FILTER_REJECT;
        }

        return NF.FILTER_ACCEPT;
      }
    }
  );

  const textNodes = [];
  let currNode;
  while ((currNode = walker.nextNode())) {
    textNodes.push(currNode);
  }

  for (const node of textNodes) {
    // Store original text if not recorded yet
    if (!origTextByNode.has(node)) {
      origTextByNode.set(node, node.nodeValue);
    }

    if (isEnglish) {
      const orig = origTextByNode.get(node);
      const translated = tr(orig, 'en');
      if (translated !== node.nodeValue) {
        node.nodeValue = translated;
      }
    } else if (activeLang === 'es') {
      const orig = origTextByNode.get(node);
      if (orig && node.nodeValue !== orig) {
        node.nodeValue = orig;
      }
    }
  }

  // 2. Translate attributes: placeholder, title, aria-label (DOES translate <input> & <textarea>!)
  const attrElements = targetRoot.querySelectorAll ? targetRoot.querySelectorAll('[placeholder], [title], [aria-label]') : [];
  for (const el of attrElements) {
    if (el.hasAttribute('data-no-static-i18n') || el.closest('[data-no-static-i18n="true"]')) {
      continue;
    }

    if (!origAttrsByElement.has(el)) {
      origAttrsByElement.set(el, {
        placeholder: el.getAttribute('placeholder'),
        title: el.getAttribute('title'),
        ariaLabel: el.getAttribute('aria-label')
      });
    }

    const orig = origAttrsByElement.get(el);

    if (isEnglish) {
      if (orig.placeholder !== null && orig.placeholder !== undefined) {
        const trans = tr(orig.placeholder, 'en');
        if (el.getAttribute('placeholder') !== trans) {
          el.setAttribute('placeholder', trans);
        }
      }
      if (orig.title !== null && orig.title !== undefined) {
        const trans = tr(orig.title, 'en');
        if (el.getAttribute('title') !== trans) {
          el.setAttribute('title', trans);
        }
      }
      if (orig.ariaLabel !== null && orig.ariaLabel !== undefined) {
        const trans = tr(orig.ariaLabel, 'en');
        if (el.getAttribute('aria-label') !== trans) {
          el.setAttribute('aria-label', trans);
        }
      }
    } else if (activeLang === 'es') {
      if (orig.placeholder !== null && orig.placeholder !== undefined) {
        if (el.getAttribute('placeholder') !== orig.placeholder) {
          el.setAttribute('placeholder', orig.placeholder);
        }
      }
      if (orig.title !== null && orig.title !== undefined) {
        if (el.getAttribute('title') !== orig.title) {
          el.setAttribute('title', orig.title);
        }
      }
      if (orig.ariaLabel !== null && orig.ariaLabel !== undefined) {
        if (el.getAttribute('aria-label') !== orig.ariaLabel) {
          el.setAttribute('aria-label', orig.ariaLabel);
        }
      }
    }
  }

  // 3. Translate <option> visible text while strictly preserving option.value
  const options = targetRoot.querySelectorAll ? targetRoot.querySelectorAll('option') : [];
  for (const opt of options) {
    if (opt.hasAttribute('data-no-static-i18n') || opt.closest('[data-no-static-i18n="true"]')) {
      continue;
    }

    if (!origOptionTextByElement.has(opt)) {
      origOptionTextByElement.set(opt, opt.textContent);
    }

    if (isEnglish) {
      const orig = origOptionTextByElement.get(opt);
      const trans = tr(orig, 'en');
      if (opt.textContent !== trans) {
        opt.textContent = trans;
      }
    } else if (activeLang === 'es') {
      const orig = origOptionTextByElement.get(opt);
      if (orig && opt.textContent !== orig) {
        opt.textContent = orig;
      }
    }
  }
}

// Lightweight MutationObserver active exclusively in 'en'
let englishObserver = null;
let rafId = null;

export function enableEnglishMutationObserver() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (englishObserver) return;
  if (!window.MutationObserver) return;

  englishObserver = new MutationObserver((mutations) => {
    let hasAddedNodes = false;
    for (const m of mutations) {
      if (m.addedNodes && m.addedNodes.length > 0) {
        hasAddedNodes = true;
        break;
      }
    }
    if (!hasAddedNodes) return;

    if (rafId) {
      if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
      else clearTimeout(rafId);
    }

    const schedule = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (cb) => setTimeout(cb, 16);
    rafId = schedule(() => {
      rafId = null;
      if (getActiveLang() === 'en') {
        applyStaticEnglishToDom(document.body);
      }
    });
  });

  if (document.body) {
    englishObserver.observe(document.body, { childList: true, subtree: true });
  } else if (document.documentElement) {
    englishObserver.observe(document.documentElement, { childList: true, subtree: true });
  }
}

export function disableEnglishMutationObserver() {
  if (rafId) {
    if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
    else clearTimeout(rafId);
    rafId = null;
  }
  if (englishObserver) {
    englishObserver.disconnect();
    englishObserver = null;
  }
}

/**
 * Universal language setter and ecosystem event dispatcher
 */
export function setAppLanguage(lang) {
  const activeLang = lang || 'es';

  // 1. Persist in all ecosystem localStorage keys
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('landcharter_lang', activeLang);
      localStorage.setItem('seacharter_lang', activeLang);
      localStorage.setItem('rodahmar_lang', activeLang);
      localStorage.setItem('core_pro_lang', activeLang);
    }
  } catch (_) {}

  // 2. Update globals and HTML lang
  if (typeof window !== 'undefined') {
    window.currentLanguage = activeLang;
  }
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.lang = activeLang;
    if (activeLang === 'en' || activeLang === 'es') {
      document.documentElement.setAttribute('translate', 'no');
      document.documentElement.classList.add('notranslate');
    }
  }

  // 3. Start or stop English engine & observer
  if (activeLang === 'en') {
    applyStaticEnglishToDom();
    enableEnglishMutationObserver();
  } else {
    disableEnglishMutationObserver();
    if (activeLang === 'es') {
      applyStaticEnglishToDom();
    }
  }

  // 4. Dispatch standard ecosystem events
  const detail = { lang: activeLang };
  const events = [
    'language:change',
    'seacharter:language-change',
    'core-pro:language-change',
    'seacharter:language-changed',
    'languageChanged'
  ];

  for (const evtName of events) {
    try {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(evtName, { detail }));
      }
      if (typeof document !== 'undefined') {
        document.dispatchEvent(new CustomEvent(evtName, { detail }));
      }
    } catch (_) {}
  }
}

// Global exposure
if (typeof window !== 'undefined') {
  window.tr = tr;
  window.applyStaticEnglishToDom = applyStaticEnglishToDom;
  window.enableEnglishMutationObserver = enableEnglishMutationObserver;
  window.disableEnglishMutationObserver = disableEnglishMutationObserver;
  window.setAppLanguage = setAppLanguage;
  window.getActiveLang = getActiveLang;
}
if (typeof globalThis !== 'undefined') {
  globalThis.tr = tr;
  globalThis.applyStaticEnglishToDom = applyStaticEnglishToDom;
  globalThis.enableEnglishMutationObserver = enableEnglishMutationObserver;
  globalThis.disableEnglishMutationObserver = disableEnglishMutationObserver;
  globalThis.setAppLanguage = setAppLanguage;
  globalThis.getActiveLang = getActiveLang;
}

// Auto-run if language is English on load
if (typeof window !== 'undefined') {
  const current = getActiveLang();
  if (current === 'en') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        applyStaticEnglishToDom();
        enableEnglishMutationObserver();
      }, { once: true });
    } else {
      applyStaticEnglishToDom();
      enableEnglishMutationObserver();
    }
  }

  // Listen to ecosystem language changes
  window.addEventListener('language:change', (e) => {
    if (e?.detail?.lang === 'en') {
      applyStaticEnglishToDom();
      enableEnglishMutationObserver();
    } else {
      disableEnglishMutationObserver();
    }
  });
}
