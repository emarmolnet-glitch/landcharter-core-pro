import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const indexHtml = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const assistantCss = readFileSync(new URL('../assets/css/sea-assistant.css', import.meta.url), 'utf8');
const assistantJs = readFileSync(new URL('../src/sea-assistant-entry.js', import.meta.url), 'utf8');

test('1. Sidebar width is set to 350px in desktop and maintains compact/collapsed state', () => {
  // Check CSS rule for .app-sidebar
  assert.match(
    indexHtml,
    /\.app-sidebar\s*\{[^}]*width:\s*350px;[^}]*flex:\s*0\s+0\s+350px;[^}]*position:\s*relative;[^}]*overflow:\s*visible\s*!important;/s,
    '.app-sidebar must have width 350px, flex 0 0 350px, position: relative and overflow: visible !important'
  );

  // Check compact / collapsed width
  assert.match(
    indexHtml,
    /\.app-sidebar\.is-compact,\s*\.app-sidebar\.is-collapsed\s*\{[^}]*width:\s*56px\s*!important;[^}]*flex:\s*0\s+0\s+56px\s*!important;/s,
    '.app-sidebar.is-compact and is-collapsed must maintain width 56px !important'
  );

  // Check internal scroll container
  assert.match(
    indexHtml,
    /\.sidebar-content-top\s*\{[^}]*overflow-y:\s*auto\s*!important;[^}]*flex:\s*1\s+1\s+auto\s*!important;[^}]*min-height:\s*0\s*!important;/s,
    '.sidebar-content-top must have scrollable flex layout'
  );
});

test('2. Old collapse button is hidden via CSS without DOM deletion, and circular edge button (26px) is present', () => {
  // Old button is hidden via CSS
  assert.match(
    indexHtml,
    /#sidebar-toggle-btn\s*\{[^}]*display:\s*none\s*!important;/s,
    '#sidebar-toggle-btn must have display: none !important in CSS'
  );

  // Old button node is retained in DOM
  assert.match(
    indexHtml,
    /<button[^>]*id="sidebar-toggle-btn"[^>]*onclick="toggleSidebar\(\)"/,
    '#sidebar-toggle-btn must be present in DOM with onclick="toggleSidebar()"'
  );

  // New 26px edge button is placed inside aside#app-sidebar
  assert.match(
    indexHtml,
    /<button[^>]*id="sidebar-collapse-edge-btn"[^>]*class="sidebar-collapse-edge-btn"[^>]*onclick="toggleSidebar\(\)"/,
    '#sidebar-collapse-edge-btn must exist with onclick="toggleSidebar()"'
  );

  // Edge button SVG icon has 14px and required polyline
  assert.match(
    indexHtml,
    /<polyline\s+points="15\s+18\s+9\s+12\s+15\s+6"><\/polyline>/,
    'Default SVG polyline points for expanded sidebar must be 15 18 9 12 15 6'
  );

  // Edge button styles match exact specification
  assert.match(
    indexHtml,
    /\.sidebar-collapse-edge-btn\s*\{[\s\S]*?position:\s*absolute;[\s\S]*?top:\s*14px;[\s\S]*?right:\s*-13px;[\s\S]*?z-index:\s*50;[\s\S]*?width:\s*26px;[\s\S]*?height:\s*26px;[\s\S]*?border-radius:\s*9999px;[\s\S]*?border:\s*1px solid #cbd5e1;[\s\S]*?background:\s*#ffffff;[\s\S]*?color:\s*#334155;[\s\S]*?box-shadow:\s*0 2px 6px rgba\(15,\s*23,\s*42,\s*0\.12\);[\s\S]*?cursor:\s*pointer;/s,
    '.sidebar-collapse-edge-btn CSS must match exact specifications'
  );

  // Edge button hover and focus-visible styles
  assert.match(indexHtml, /\.sidebar-collapse-edge-btn:hover\s*\{[^}]*transform:\s*scale\(1\.08\);/s);
  assert.match(indexHtml, /\.sidebar-collapse-edge-btn:focus-visible\s*\{[^}]*box-shadow:\s*0 0 0 2px #06b6d4/s);

  // applySidebarState updates both buttons
  assert.match(indexHtml, /edgeBtn\.setAttribute\('aria-expanded'/);
  assert.match(indexHtml, /<polyline points="9 18 15 12 9 6"><\/polyline>/);
});

test('3. Assistant floating button is replaced by right-edge tab (24px x 38px) at bottom: 112px', () => {
  // Check index.html markup
  assert.match(
    indexHtml,
    /<button[^>]*id="sea-assistant-toggle"[^>]*class="sea-assistant-fab"[^>]*aria-controls="sea-assistant-panel"/,
    '#sea-assistant-toggle must preserve id, sea-assistant-fab class and aria-controls'
  );

  // Check SVG chevron inside toggle button
  assert.match(
    indexHtml,
    /<svg[^>]*class="sca-toggle-chevron[^"]*"[^>]*width="14"[^>]*height="14"[\s\S]*?<polyline points="15 18 9 12 15 6"><\/polyline>/,
    '#sea-assistant-toggle must contain SVG chevron pointing left when closed'
  );

  // Check badge is preserved
  assert.match(
    indexHtml,
    /<span class="sea-assistant-alert-badge" hidden aria-live="polite"><\/span>/,
    'Alert badge must be preserved inside #sea-assistant-toggle'
  );

  // Check CSS styles for .sea-assistant-fab
  assert.match(
    assistantCss,
    /\.sea-assistant-fab\s*\{[\s\S]*?position:\s*fixed;[\s\S]*?right:\s*0\s*!important;[\s\S]*?bottom:\s*112px\s*!important;[\s\S]*?z-index:\s*2147483400\s*!important;[\s\S]*?width:\s*24px\s*!important;[\s\S]*?height:\s*38px\s*!important;[\s\S]*?border-top-left-radius:\s*8px\s*!important;[\s\S]*?border-bottom-left-radius:\s*8px\s*!important;[\s\S]*?border-right:\s*none\s*!important;[\s\S]*?background:\s*#0B1F3A\s*!important;/s,
    '.sea-assistant-fab CSS must match exact tab specifications'
  );
});

test('4. Assistant interactivity: click toggle, hover open, chevron update, and click-outside closing', () => {
  // Chevron update on open/close
  assert.match(
    assistantJs,
    /const updateToggleIcon = \(open\) =>\s*\{[\s\S]*?<polyline points="9 18 15 12 9 6"><\/polyline>[\s\S]*?<polyline points="15 18 9 12 15 6"><\/polyline>/,
    'updateToggleIcon must toggle chevron between > (open) and < (closed)'
  );

  // Mouseenter opens panel
  assert.match(
    assistantJs,
    /toggleButton\.addEventListener\("mouseenter",\s*\(\)\s*=>\s*\{[\s\S]*?if\s*\(panel\.hidden\)\s*setOpen\(true\);/,
    'toggleButton must open panel on mouseenter'
  );

  // Click outside closes panel
  assert.match(
    assistantJs,
    /document\.addEventListener\("pointerdown",\s*\(event\)\s*=>\s*\{[\s\S]*?setOpen\(false\);/,
    'Clicking outside assistant must close the panel'
  );
});
