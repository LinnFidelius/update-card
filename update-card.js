/*
 * Update Card – Updates für Karten und Integrationen aus dem Marketplace auf einen Blick
 * Zeigt Version und Status je Karte; Knöpfe zum Prüfen, Aktualisieren und Neustarten von Home Assistant.
 * Erstellt mit Claude (Anthropic). MIT-Lizenz.
 */
const UC_VERSION = '1.9.0';

// Pastelltöne der Designfarben
const UC_COL = { ok: '#C6E0B4', upd: '#FFC20D', busy: '#9AC1E4', na: '#EDEDED', accent: '#5B9BD5' };

const UC_DEFAULTS = {
  name: '',
  entities: [],
  owner: '',
  auto: true,
  others: true,
  update_others: false,
  refresh_repos: true,
  marketplace_url: '/marketplace/repository/{id}',
  apps_sensor: '',
  apps_command: 'apps_update_starten',
  log_path: '',
  header_icon: '',
  columns: 3,
  show_icons: true,
  icon_style: '3d-frei',
  accent_color: UC_COL.accent,
  section_style: 'keine',
  section_color: '#808080',
  buttons: ['check', 'update', 'update_restart', 'restart'],
};

// Knöpfe: Schlüssel, Beschriftung, Symbol
const UC_BUTTONS = [
  ['check', 'Neu prüfen', 'mdi:refresh'],
  ['update', 'Aktualisieren', 'mdi:update'],
  ['update_restart', 'Update + Neustart', 'mdi:restart-alert'],
  ['restart', 'HA neu starten', 'mdi:restart'],
];

// Symbol aus dem Namen der Karte raten (Smart-Home-Icons)
const UC_GUESS = [[/^tasting$/i, 'tasting'], [/^kochbuch$/i, 'kochbuch'], [/^tanken$/i, 'tanken'], [/^haushaltsbuch$/i, 'haushaltsbuch'], [/^home$/i, 'haus'], [/^docs$/i, 'dokumentensuche'], [/^arbeitszeit$/i, 'arbeitszeit'], [/rollla|shutter|rollo/i, 'rollladen'], [/energie|solar|pv/i, 'pv'], [/server|nas/i, 'serverschrank'], [/steckdose|plug/i, 'steckdose'], [/klima|raum|room|temp/i, 'temperatursensor'], [/./, 'smart-home']];
const ucGuess = (name) => (UC_GUESS.find(([re]) => re.test(name || '')) || [0, 'smart-home'])[1];
// Automatische Liste: Update-Entitäten mit GitHub-Link, optional nur von einem GitHub-Benutzer
const ucAuto = (states, owner) => {
  const o = String(owner || '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`github\\.com/${o ? `${o}/` : ''}`, 'i');
  return Object.keys(states || {}).filter((id) => id.startsWith('update.') && re.test(states[id].attributes?.release_url || '')).sort();
};
// GitHub-Besitzer und Name aus dem Release-Link
const ucRepo = (url) => { const m = /github\.com\/([^/]+)\/([^/#?]+)/i.exec(url || ''); return m ? { owner: m[1], name: m[2], repo: `${m[1]}/${m[2]}` } : { owner: '', name: '', repo: '' }; };
// Zustand je Gerät merken (Auf-/Zuklappen der Bereiche)
const ucStore = (key, val) => {
  try {
    if (val === undefined) return JSON.parse(localStorage.getItem(key) || 'null');
    localStorage.setItem(key, JSON.stringify(val));
  } catch (e) { /* Speicher nicht verfügbar */ }
  return null;
};
const UC_MDI_FALLBACK = 'mdi:update';
// Marketplace-Nummern der Karten dieser Reihe (GitHub-Repository-ID), nach Repository-Name
const UC_KNOWN_IDS = { 'energiefluss-card': 1469289766, 'smart-home-icons': 1469273415, 'plug-card': 1517961080, 'room-climate-card': 1485606998, 'server-card': 1474122830, 'shutter-plan': 1484675027, 'update-card': 1485750420 };
const UC_OTHERS = 'others';   // Kennung des Sammeleintrags „Weitere Erweiterungen“

const ucIsObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
function ucMerge(a, b) {
  const o = { ...a };
  for (const [k, v] of Object.entries(b || {})) o[k] = ucIsObj(v) && ucIsObj(a?.[k]) ? ucMerge(a[k], v) : v;
  return o;
}
const ucEsc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ucNum = (v, d) => { const n = parseFloat(v); return Number.isFinite(n) ? n : d; };
function ucPatch(el, html) {
  const t = document.createElement('template');
  t.innerHTML = html;
  ucMorph(el, t.content);
}
function ucMorph(a, b) {
  const an = [...a.childNodes], bn = [...b.childNodes];
  bn.forEach((y, i) => {
    const x = an[i];
    if (!x) { a.appendChild(y); return; }
    if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName) { a.replaceChild(y, x); return; }
    if (x.nodeType !== 1) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; return; }
    for (const at of [...x.attributes]) if (!y.hasAttribute(at.name)) x.removeAttribute(at.name);
    for (const at of [...y.attributes]) if (x.getAttribute(at.name) !== at.value) x.setAttribute(at.name, at.value);
    ucMorph(x, y);
  });
  for (let i = an.length - 1; i >= bn.length; i--) an[i].remove();
}

const UC_COLORS = ['#FFE8A2', '#FFC20D', '#FFFFCC', '#CC9900', '#EF8D4B', '#F8CBAD', '#FF9999', '#FFCCFF', '#CCCCFF', '#CCFFFF', '#BCDFCE', '#C6E0B4', '#9AC1E4', '#5B9BD5', '#8497B0', '#EDEDED'];
const UC_COLORS_MORE = ['#F2F2F2', '#D9D9D9', '#BFBFBF', '#A6A6A6', '#808080', '#FFFFFF', '#FFF3B0', '#FFD54F', '#FFB300', '#FF8A65', '#E57373', '#81C784', '#4DD0E1', '#9575CD'];
const ucColor = (v, d = UC_COL.accent) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v.toUpperCase() : d);
const ucHue = (h) => '#' + [0, 8, 4].map((n) => Math.round(255 * (0.75 - 0.25 * Math.max(-1, Math.min((n + h / 30) % 12 - 3, 9 - (n + h / 30) % 12, 1)))).toString(16).padStart(2, '0')).join('').toUpperCase();
const UC_STYLES = [['3d-frei', '3D'], ['3d', '3D mit Sockel'], ['2d-frei', '2D'], ['2d', '2D mit Sockel'], ['icon-frei', 'Icon'], ['icon', 'Icon mit Sockel'], ['linie', 'Linie']];
// Klapp-Dreieck und Namen mit eigenem Umbruch wie bei den anderen Karten
const ucTri = (open) => `<svg class="tri" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="${open ? 'M7 14l5-5 5 5z' : 'M7 10l5 5 5-5z'}" fill="currentColor"/></svg>`;
const ucShy = (t) => t.replace(/([a-zäöüß]{3,})(zimmer|raum|keller|abgang|schrank|küche|haus|garten|boden|flur)/g, '$1&shy;$2');
const ucLabel = (t) => ucShy(ucEsc(t)).split('|').map((p) => p.trim()).reduce((o, p, i, a) => (i === 0 ? p : `${o}${/[A-Za-zÄÖÜäöüß]$/.test(a[i - 1]) && /^[a-zäöüß]/.test(p) ? '-' : ''}<br>${p}`), '');
const UC_EDIT_CSS = `
:host{display:block;font-size:14px;color:var(--primary-text-color);--soft:rgba(128,128,128,.14)}
*{-webkit-tap-highlight-color:transparent}button:focus{outline:none}button:focus-visible{outline:2px solid var(--acc);outline-offset:1px}
button{font:inherit;color:inherit;border:0;background:var(--soft);border-radius:12px;padding:8px 10px;cursor:pointer}
button.sel{background:var(--acc);color:#000;font-weight:600}
.tabs{display:grid;grid-template-columns:repeat(2,1fr);gap:3px;padding:3px;background:var(--soft);border-radius:16px;margin-bottom:10px}
.tabs button{background:none;padding:8px 2px;font-size:13px}.tabs button.sel{background:var(--acc)}
p{font-size:12px;color:var(--secondary-text-color);margin:8px 2px}
em{display:block;font-style:normal;font-size:12px;color:var(--secondary-text-color);margin:10px 0 4px}
.list{display:flex;flex-direction:column;gap:6px}
.card{background:var(--soft);border-radius:16px;overflow:hidden}.card.pad{padding:10px 12px;margin-bottom:8px}.card.drag{background:color-mix(in srgb,var(--acc) 35%,transparent);box-shadow:0 6px 16px #0006}
.line{display:flex;align-items:stretch}.grip{background:none;font-size:16px;letter-spacing:-3px;padding:0 10px;touch-action:none;cursor:grab;color:var(--secondary-text-color)}
.main{flex:1;min-width:0;display:flex;align-items:center;gap:10px;background:none;text-align:left;padding:6px 10px 6px 0}
.main>span:not(.mini){flex:1;min-width:0;display:flex;flex-direction:column}small{font-size:11px;color:var(--secondary-text-color)}
.mini{width:32px;height:32px;flex:none;display:flex;align-items:center;justify-content:center;color:var(--acc)}.mini img{width:32px;height:32px;object-fit:contain}
.body{padding:0 12px 12px}
.chips{display:flex;gap:4px}.chips button{flex:1;padding:8px 2px;font-size:13px}.chips.wrap{flex-wrap:wrap}.chips.wrap button{flex:none;padding:8px 12px}
.sw{display:flex;align-items:center;gap:10px;padding:10px 0 2px;cursor:pointer}.sw span{flex:1}.sw input{position:absolute;opacity:0;width:0;height:0}
.sw b{width:38px;height:22px;border-radius:22px;background:#80808066;position:relative;flex:none}.sw b::after{content:"";position:absolute;left:3px;top:3px;width:16px;height:16px;border-radius:16px;background:#fff;transition:left .15s}
.sw input:checked+b{background:var(--acc)}.sw input:checked+b::after{left:19px}.sw input:focus-visible+b{outline:2px solid var(--acc);outline-offset:2px}
input[type=text],input[type=number]{box-sizing:border-box;width:100%;font:inherit;color:var(--primary-text-color);background:var(--soft);border:1px solid var(--divider-color);border-radius:10px;padding:8px}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:6px 10px}.num span{display:block;font-size:12px;color:var(--secondary-text-color);margin:6px 0 3px}
.fold{width:100%;display:flex;align-items:center;gap:10px;margin-top:10px;text-align:left}.fold>span:first-child{flex:1}.fold s{width:22px;height:22px;border-radius:7px;flex:none}
.foldin{padding:4px 0 2px}
.swatches{display:grid;grid-template-columns:repeat(10,1fr);gap:4px;margin-top:8px}.swatches button{height:26px;min-width:0;padding:0;border-radius:7px}.swatches button.on{box-shadow:0 0 0 3px var(--primary-text-color)}
.range{display:flex;align-items:center;gap:10px;margin-top:8px}.range input{flex:1}
.range input.hue{-webkit-appearance:none;appearance:none;height:18px;border-radius:9px;background:linear-gradient(90deg,#f88,#ff8,#8f8,#8ff,#88f,#f8f,#f88)}.hue::-webkit-slider-thumb{-webkit-appearance:none;width:10px;height:26px;border-radius:5px;background:#fff;box-shadow:0 0 4px #0008}
.hex{display:flex;gap:8px;align-items:center;margin-top:8px}.hex s{width:36px;height:36px;border-radius:10px;flex:none}
.styles{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}.styles button{display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 2px;font-size:11px;color:var(--acc)}.styles button span{color:var(--primary-text-color)}.styles img{width:36px;height:36px;object-fit:contain}.styles button.sel span{color:#000}
.syms{display:grid;grid-template-columns:repeat(auto-fill,minmax(44px,1fr));gap:4px;max-height:220px;overflow-y:auto;margin-top:6px;color:var(--acc)}.syms button{padding:4px;height:44px;display:flex;align-items:center;justify-content:center}.syms img{width:34px;height:34px;object-fit:contain}.syms .auto{font-size:11px}
.add{width:100%;margin-top:8px}.acts{display:grid;grid-template-columns:1fr;gap:4px;margin-top:12px}.del{color:var(--error-color,#c33)}
.grp{margin-bottom:8px}.gh{width:100%;display:flex;align-items:center;gap:10px;background:none;text-align:left;padding:12px;border-radius:0}.gh span{flex:1;min-width:0;display:flex;flex-direction:column}.gh strong{font-size:14px}.gb{padding:0 12px 12px}.gb>em:first-child{margin-top:0}
.info{width:22px;height:22px;min-width:0;padding:0;border-radius:50%;margin-left:6px;font:italic 700 13px serif;vertical-align:middle}.info[aria-expanded=true]{background:var(--acc);color:#000}
.help[hidden]{display:none}.help{background:var(--soft);border-radius:12px;padding:10px;line-height:1.5;color:var(--primary-text-color)}
.acts.two{grid-template-columns:1fr 1fr}.acts button:disabled{opacity:.5;cursor:default}
em{display:flex;align-items:center}.tri{flex:none}
.foot{display:flex;justify-content:space-between;gap:8px;margin-top:14px;font-size:12px;color:var(--secondary-text-color)}.foot a{color:inherit}
`;

// ---------- Pop-up ----------
const UC_DLG_CSS = `
  :host { all:initial; }
  .bd { position:fixed; inset:0; z-index:9999; background:rgba(0,0,0,.5); display:flex; align-items:center; justify-content:center; font:14px/1.3 Roboto, system-ui, sans-serif; color:var(--primary-text-color, #212121); --acc:#5B9BD5; }
  .pn { width:min(94vw, 460px); max-height:88vh; box-sizing:border-box; display:flex; flex-direction:column; background:var(--card-background-color, #fff); border-radius:16px; overflow:hidden; }
  .hd { display:flex; align-items:center; gap:10px; padding:12px 10px 8px 14px; }
  .hd .tt { flex:1; min-width:0; display:flex; flex-direction:column; gap:2px; }
  .hd b { font-size:16px; font-weight:500; }
  .hd span { font-size:12px; color:var(--secondary-text-color, #727272); }
  .x { flex:none; padding:0; width:36px; height:36px; border:0; background:none; color:inherit; border-radius:22px; cursor:pointer; display:flex; align-items:center; justify-content:center; }
  .ls { overflow-y:auto; overscroll-behavior:contain; padding:0 12px 8px; display:flex; flex-direction:column; gap:6px; min-height:60px; }
  .r { display:flex; align-items:center; gap:10px; min-height:60px; padding:6px 8px; border-radius:12px; background:var(--secondary-background-color, #EDEDED); box-sizing:border-box; }
  .r.upd { background:linear-gradient(165deg, color-mix(in srgb, var(--acc) 22%, transparent), color-mix(in srgb, var(--acc) 5%, transparent)), var(--secondary-background-color, #EDEDED); box-shadow:inset 0 0 0 1.5px color-mix(in srgb, var(--acc) 75%, transparent); }
  .rm { flex:1; min-width:0; display:flex; align-items:center; gap:10px; background:none; border:0; padding:0; font:inherit; color:inherit; text-align:left; cursor:pointer; }
  .ico { width:48px; height:48px; flex:none; object-fit:contain; display:flex; align-items:center; justify-content:center; }
  .ln { color:var(--acc); }
  .rt { flex:1; min-width:0; display:flex; flex-direction:column; gap:1px; }
  .rn { font-size:14px; font-weight:600; line-height:1.2; overflow-wrap:anywhere; }
  .rv { font-size:12px; color:var(--secondary-text-color, #727272); font-variant-numeric:tabular-nums; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .b { display:flex; align-items:center; justify-content:center; gap:6px; height:36px; padding:0 14px; border:1px solid var(--divider-color, #ddd); border-radius:18px; font:inherit; font-size:13px; font-weight:500; background:transparent; color:var(--primary-text-color, #212121); cursor:pointer; flex:none; }
  .b.main { border-color:transparent; box-shadow:inset 0 0 0 1.5px color-mix(in srgb, var(--acc) 75%, transparent); background:linear-gradient(165deg, color-mix(in srgb, var(--acc) 22%, transparent), color-mix(in srgb, var(--acc) 5%, transparent)); }
  .b:disabled { opacity:.5; cursor:default; }
  .fold { display:flex; align-items:center; gap:8px; width:100%; min-height:40px; padding:0 8px; border:0; background:none; font:inherit; font-size:13px; font-weight:600; color:var(--primary-text-color, #212121); cursor:pointer; text-align:left; }
  .fold span { flex:1; }
  .tri { flex:none; color:var(--secondary-text-color, #727272); }
  .leer { opacity:.6; padding:14px 0; text-align:center; }
  .ft { display:flex; gap:8px; flex-wrap:wrap; justify-content:center; padding:10px 12px 14px; border-top:1px solid var(--divider-color, #ddd); }
  .er { margin:0 12px 8px; font-size:12px; line-height:1.35; padding:6px 10px; border-radius:8px; border-left:3px solid #FF5B5B; background:color-mix(in srgb, #FF5B5B 14%, transparent); overflow-wrap:anywhere; flex:none; }
`;

// ---------- Karte ----------
const UC_CSS = `
  :host { display:block; }
  ha-card { padding:12px 14px; }
  .uc { display:flex; flex-direction:column; color:var(--primary-text-color); font-size:12px; --acc:#5B9BD5; }
  .tap { cursor:pointer; -webkit-tap-highlight-color:transparent; user-select:none; -webkit-user-select:none; }
  .ell { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; min-width:0; }
  .kopf { display:flex; align-items:center; gap:8px; box-sizing:border-box; min-height:52px; margin-bottom:8px; padding:5px 8px 5px 7px; border-radius:14px; background:var(--secondary-background-color, #EDEDED); }
  .tri { flex:none; color:var(--secondary-text-color); }
  .kb { position:relative; flex:none; width:48px; height:48px; display:flex; align-items:center; justify-content:center; }
  .kopf .kb, .kopf .kb img, .kopf .kb .ln { width:42px; height:42px; }
  .kb img, .kb .ln { width:48px; height:48px; object-fit:contain; display:flex; align-items:center; justify-content:center; }
  .kb .ln ha-icon { --mdc-icon-size:30px; }
  .t.grp .ln { color:#9AC1E4; } .t.grp .ln ha-icon { --mdc-icon-size:36px; }
  /* Status als dezenter Streifen am linken Rand (nur wenn nicht aktuell) */
  .t::before, .kopf::before { content:""; position:absolute; left:0; top:10px; bottom:10px; width:4px; border-radius:0 3px 3px 0; background:var(--s, transparent); }
  .kopf { position:relative; }
  .kb img { transform:translateY(-2px); }
  .kt { flex:1; min-width:0; display:flex; flex-direction:column; gap:1px; }
  .kn { font-size:16px; font-weight:600; line-height:1.25; }
  .ks { font-size:12px; color:var(--secondary-text-color); font-variant-numeric:tabular-nums; }
  .grid { display:grid; grid-template-columns:repeat(var(--cols,2), minmax(0,1fr)); grid-auto-rows:1fr; gap:8px; margin:0 0 8px; }
  .t { display:flex; align-items:center; gap:10px; min-height:60px; padding:6px 8px 6px 10px; border-radius:12px; background:var(--secondary-background-color, #EDEDED); min-width:0; box-sizing:border-box; position:relative; overflow:hidden; }
  .t.na { opacity:.6; }
  /* Zähler wie bei Handy-Benachrichtigungen */
  .nbadge { position:absolute; top:6px; right:8px; min-width:20px; height:20px; padding:0 6px; box-sizing:border-box; border-radius:10px; background:#FF5B5B; color:#000; font-size:11px; font-weight:700; line-height:20px; text-align:center; font-variant-numeric:tabular-nums; box-shadow:0 0 0 2px var(--secondary-background-color, #EDEDED); }
  .t.hasb .tt { padding-right:24px; }
  .tt { flex:1; min-width:0; display:flex; flex-direction:column; gap:1px; }
  .tn { font-size:14px; font-weight:600; line-height:1.2; overflow-wrap:break-word; hyphens:auto; -webkit-hyphens:auto; }
  /* Bereiche (Apps, Integrationen): eigene getönte Fläche mit Kopfzeile zum Auf- und Zuklappen */
  .sec { --sc:#808080; border-radius:14px; padding:4px 6px 2px; margin:0 0 8px; background:color-mix(in srgb, var(--sc) 9%, transparent); }
  .sec.keine { background:none; padding:0; margin-bottom:4px; }
  .sec.keine .sh { padding:0 8px 0 0; }
  .sh { display:flex; align-items:center; gap:8px; width:100%; min-height:40px; padding:0 8px; border:0; background:none; font:inherit; color:var(--primary-text-color); cursor:pointer; text-align:left; -webkit-tap-highlight-color:transparent; }
  .sh .shn { flex:1; min-width:0; font-size:13px; font-weight:600; }
  .sh .shc { font-size:12px; color:var(--secondary-text-color); font-variant-numeric:tabular-nums; white-space:nowrap; }
  .sh .shc.upd { color:#000; background:#FFC20D; border-radius:9px; padding:1px 8px; font-weight:600; }
  .sh svg { flex:none; }
  .sec .grid { margin:2px 0 6px; }
  .tv { font-size:12px; color:var(--secondary-text-color); font-variant-numeric:tabular-nums; overflow-wrap:break-word; }
  /* schmale Kacheln (viele je Zeile): Symbol oben, Text zentriert darunter, nichts abgeschnitten */
  .grid.stk .t { flex-direction:column; justify-content:flex-start; gap:4px; min-height:104px; padding:8px 4px 8px; text-align:center; }
  .grid.stk .tt { flex:none; width:100%; align-items:center; }
  .grid.stk .tn { font-size:12.5px; }
  .grid.stk .tv { font-size:11px; }
  .grid.stk .t.hasb .tt { padding-right:0; }
  .grid.stk .nbadge { top:4px; right:4px; }
  .grid.stk .t::before { top:auto; bottom:0; left:30%; right:30%; width:auto; height:3px; border-radius:3px 3px 0 0; }
  /* flache Zeilen (1–2 je Zeile): Name und Version in einer Zeile */
  .grid.flat { gap:6px; }
  .grid.flat .t { min-height:48px; padding:4px 10px 4px 12px; gap:10px; }
  .grid.flat .kb, .grid.flat .kb img, .grid.flat .kb .ln { width:40px; height:40px; }
  .grid.flat .tt { flex-direction:row; align-items:center; column-gap:8px; }
  .grid.flat .tn { flex:1 1 auto; min-width:0; }
  /* Namen bis zu zwei Zeilen statt abgeschnitten, die Kachel bleibt gleich hoch */
  .tn > span { display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
  .grid.flat .tv { flex:0 1 auto; max-width:55%; text-align:right; white-space:nowrap; }
  .grid.flat.zwei .t { min-height:64px; padding-right:6px; } .grid.flat.zwei .tt { flex-direction:column; align-items:flex-start; justify-content:center; } .grid.flat.zwei .tn { flex:none; width:100%; font-size:13px; } .grid.flat.zwei .t.hasb .tt { padding-right:0; } .grid.flat.zwei .tv { max-width:100%; text-align:left; font-size:11.5px; }
  .ks { display:flex; flex-wrap:wrap; height:16px; line-height:16px; overflow:hidden; } .ks span { max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; } .ks:empty { display:none; }
  /* Bereiche nebeneinander */
  .secs.side { display:grid; grid-template-columns:1fr 1fr; gap:12px; align-items:start; }
  .ln { color:var(--acc); }
  .pb { position:absolute; left:0; right:0; bottom:0; height:3px; }
  .pb i { display:block; height:100%; background:var(--acc); width:0; transition:width .4s; }
  .rs { margin-bottom:8px; font-size:12px; line-height:1.35; padding:6px 10px; border-radius:8px; border-left:3px solid var(--acc, var(--primary-color)); background:color-mix(in srgb, var(--acc, var(--primary-color)) 14%, transparent); color:var(--primary-text-color); }
  .rs.er { border-left-color:#FF5B5B; background:color-mix(in srgb, #FF5B5B 14%, transparent); overflow-wrap:anywhere; margin-bottom:6px; }
  .st { display:flex; justify-content:space-between; gap:8px; height:16px; line-height:16px; font-size:12px; color:var(--secondary-text-color); font-variant-numeric:tabular-nums; }
  .bar { height:6px; border-radius:3px; background:var(--divider-color); margin:4px 0 10px; overflow:hidden; }
  .bar i { display:block; height:100%; width:0; background:color-mix(in srgb, var(--acc) 80%, transparent); transition:width .6s; }
  .bt { display:flex; flex-wrap:nowrap; gap:6px; }
  .b { flex:1 1 0; min-width:0; display:flex; align-items:center; justify-content:center; gap:6px; height:36px; padding:0 8px; border:1px solid var(--divider-color); border-radius:18px; font:inherit; font-size:13px; font-weight:500; background:transparent; color:var(--primary-text-color); cursor:pointer; }
  /* Hervorhebung wie bei Shutter Plan: zarter Verlauf mit feinem Rahmen in der gewählten Farbe */
  .t.upd, .b.main, .b.ask { --hl:var(--acc); background:linear-gradient(165deg, color-mix(in srgb, var(--hl) 22%, transparent), color-mix(in srgb, var(--hl) 5%, transparent)), var(--secondary-background-color, #EDEDED); box-shadow:inset 0 0 0 1.5px color-mix(in srgb, var(--hl) 75%, transparent); }
  .b.main, .b.ask { border-color:transparent; background-color:transparent; }
  .b.ask { --hl:#FFC20D; }
  .b:disabled { opacity:.5; cursor:default; }
  .b .bl { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .b.ask { flex:2.2 1 0; }
  /* schmale Karte: nur Symbole, bei der Rückfrage zusätzlich der Text */
  .bt.nar .b:not(.ask) .bl { display:none; }
  .b ha-icon { --mdc-icon-size:18px; flex:none; }
  .leer { opacity:.6; padding:12px 0; text-align:center; grid-column:1 / -1; }
`;

// Ablauf, den Home Assistant selbst abarbeitet: läuft weiter, auch wenn die App im Hintergrund oder geschlossen ist
const ucScript = ({ ids, sensor, cmd, restart }) => {
  const q = (v) => `'${String(v).replace(/[^\w.]/g, '')}'`;
  const tpl = (t) => ({ condition: 'template', value_template: `{{ ${t} }}` });
  const seq = ids.map((id) => ({ if: [tpl(`is_state(${q(id)}, 'on')`)], then: [{ action: 'update.install', target: { entity_id: id }, continue_on_error: true }] }));
  const read = { action: 'homeassistant.update_entity', target: { entity_id: sensor }, continue_on_error: true };
  if (sensor) {
    seq.push({ action: `shell_command.${cmd}`, continue_on_error: true }, { delay: 5 }, read,
      { repeat: { while: [tpl(`is_state_attr(${q(sensor)}, 'running', true) and repeat.index < 360`)], sequence: [{ delay: 5 }, read] } });
  }
  if (restart) {
    // Neustart nur, wenn alles geklappt hat
    const ok = [...ids.map((id) => `not is_state(${q(id)}, 'on')`), ...(sensor ? [`(state_attr(${q(sensor)}, 'apps') or []) | selectattr('state', 'eq', 'update') | list | count == 0`] : [])];
    seq.push({ delay: 3 }, { if: ok.map(tpl), then: [{ action: 'homeassistant.restart' }] });
  }
  return seq;
};

const UC_SLEEP = (ms) => new Promise((r) => setTimeout(r, ms));

class UpdateCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._config = null; this._hass = null;
    this._ask = ''; this._w = 0; this._pollMs = 3000;
    this._fold = {};
  }

  // Der Lauf gehört nicht zur einzelnen Karte: Home Assistant baut Karten beim Öffnen einer Ansicht neu auf, und dieselbe Karte kann
  // mehrfach vorkommen. Stand, Fehler und Fortschritt teilen sich deshalb alle Karten der Seite.
  get _run() { return UpdateCard._shared; }
  get _errs() { return UpdateCard._shared.errs; }
  set _errs(v) { UpdateCard._shared.errs = v; }

  // Auf-/Zuklappzustand der Bereiche, gemerkt je Gerät (eine Ablage je Kartenname)
  _foldKey() { return `update-card.fold.${this._config?.name || ''}`; }
  _isOpen(sec) { return !this._fold.all && this._fold[sec] !== false; }
  // Einzelzustand eines Bereichs; ist alles zugeklappt (Hauptkachel), öffnet ein Tipp nur diesen Bereich, die übrigen bleiben zu
  _toggle(sec) {
    const f = { ...this._fold };
    if (f.all) {
      [...new Set(this._items().map((i) => i.sec))].forEach((k) => { f[k] = k === sec; });
      f.all = false;
    } else f[sec] = f[sec] === false;
    this._fold = f;
    ucStore(this._foldKey(), this._fold);
    this._render();
  }
  // Hauptkachel: klappt alle Bereiche zu bzw. wieder auf; die einzelnen Zustände der Bereiche bleiben dabei erhalten
  _toggleAll() {
    const secs = [...new Set(this._items().map((i) => i.sec))];
    const f = { ...this._fold };
    if (secs.some((k) => this._isOpen(k))) f.all = true;
    else { f.all = false; if (!secs.some((k) => f[k] !== false)) secs.forEach((k) => { f[k] = true; }); }
    this._fold = f;
    ucStore(this._foldKey(), this._fold);
    this._render();
  }

  static getConfigElement() { return document.createElement('update-card-editor'); }
  static getStubConfig() { return { type: 'custom:update-card' }; }
  getCardSize() { return 6; }

  setConfig(config) {
    this._config = ucMerge(UC_DEFAULTS, config || {});
    if (!Array.isArray(this._config.buttons)) this._config.buttons = UC_DEFAULTS.buttons;
    this._fold = ucStore(this._foldKey()) || {};
    if (!this._box) this._build();   // nur beim ersten Mal aufbauen, danach nur abgleichen (nichts springt)
    this._render();
  }

  set hass(h) {
    const first = !this._hass;
    this._hass = h;
    if (first) { this._render(); setTimeout(() => this._resume().finally(() => { UpdateCard._ready = true; this._follow(); }), 1500); return; }
    this._follow();
    if (this._raf) return;
    this._raf = requestAnimationFrame(() => { this._raf = 0; this._render(); });
  }

  connectedCallback() {
    UpdateCard._all.add(this);
    if (this._box) this._render();   // Stand eines Laufs übernehmen, der inzwischen weitergegangen ist
    if (typeof ResizeObserver === 'undefined' || this._ro) return;
    this._ro = new ResizeObserver((es) => {
      const w = Math.round(es[0].contentRect.width);
      if (w && Math.abs(w - this._w) > 4) { this._w = w; this._render(); }
    });
    this._ro.observe(this);
  }
  disconnectedCallback() { UpdateCard._all.delete(this); if (this._ro) { this._ro.disconnect(); this._ro = null; } this._dlgClose(); }

  _build() {
    this.shadowRoot.innerHTML = `<style>${UC_CSS}</style><ha-card><div class="uc" lang="de"></div></ha-card>`;
    this._box = this.shadowRoot.querySelector('.uc');
    this._box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-b]');
      if (b) { this._press(b.dataset.b); return; }
      if (e.target.closest('[data-kopf]')) { this._toggleAll(); return; }
      const s = e.target.closest('[data-sec]');
      if (s) { this._toggle(s.dataset.sec); return; }
      const t = e.target.closest('[data-e]');
      if (t && t.dataset.e === UC_OTHERS) this._dlgOpen();
      else if (t && !t.dataset.e.startsWith('app:')) this._openEntry(t.dataset.e);
    });
  }

  // Marketplace-Nummer eines Eintrags: eigener Wert, bekannte Repos dieser Reihe, sonst die Kennung der Entität in der Registry
  async _mid(id) {
    this._mids = this._mids || {};
    if (this._mids[id]) return this._mids[id];
    const own = (this._config.entities || []).find((e) => e && typeof e === 'object' && e.entity === id)?.marketplace_id;
    let v = own || UC_KNOWN_IDS[ucRepo(this._hass?.states?.[id]?.attributes?.release_url).name.toLowerCase()];
    if (!v) {
      try { const r = await this._hass.callWS({ type: 'config/entity_registry/get', entity_id: id }); if (/^\d+$/.test(String(r?.unique_id || ''))) v = r.unique_id; } catch (e) { /* ohne Nummer */ }
    }
    if (v) this._mids[id] = String(v);
    return v ? String(v) : '';
  }

  // Eintrag im Marketplace öffnen (Adresse aus marketplace_url); ohne Adresse oder Nummer die Detailansicht der Entität
  async _openEntry(id) {
    const tpl = this._config.marketplace_url;
    const go = (url) => {
      if (/^https?:/i.test(url)) { window.open(url, '_blank', 'noopener'); return; }
      window.history.pushState(null, '', url);
      window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } }));
    };
    if (id === UC_OTHERS) { if (tpl) go(`/${tpl.split('/')[1] || ''}`); return; }   // Sammeleintrag: Übersicht des Marketplace (aus dem Pop-up)
    if (tpl) {
      const r = ucRepo(this._hass?.states?.[id]?.attributes?.release_url);
      const mid = /\{id\}/.test(tpl) ? await this._mid(id) : '';
      if (!/\{id\}/.test(tpl) || mid) { go(tpl.replace(/\{(entity|repo|owner|name|id)\}/g, (m, k) => (k === 'entity' ? id : k === 'id' ? mid : r[k] || ''))); return; }
    }
    if (id !== UC_OTHERS) this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId: id }, bubbles: true, composed: true }));
  }

  // ---------- Pop-up „Weitere Erweiterungen“ ----------
  // Eigenes Element am Seitenende, damit es nicht von der Karte oder dem Dashboard abgeschnitten wird
  _dlgOpen() {
    if (this._dlg) return;
    const el = document.createElement('div');
    el.attachShadow({ mode: 'open' }).innerHTML = `<style>${UC_DLG_CSS}</style><div class="bd"></div>`;
    document.body.appendChild(el);
    this._dlg = el; this._dlgBd = el.shadowRoot.querySelector('.bd');
    this._dlgBd.addEventListener('click', (e) => this._dlgClick(e));
    this._kd = (e) => { if (e.key === 'Escape') this._dlgClose(); };
    document.addEventListener('keydown', this._kd);
    this._dlgRender();
  }

  _dlgClose() {
    if (!this._dlg) return;
    document.removeEventListener('keydown', this._kd);
    this._dlg.remove(); this._dlg = null; this._dlgBd = null;
  }

  _dlgClick(e) {
    const q = (sel) => e.target.closest(sel);
    if (e.target === this._dlgBd || q('[data-dx]')) { this._dlgClose(); return; }
    if (q('[data-dcur]')) { this._fold = { ...this._fold, cur: this._fold.cur !== true }; ucStore(this._foldKey(), this._fold); this._dlgRender(); return; }
    if (q('[data-dmp]')) { const id = q('[data-dmp]').dataset.dmp; this._dlgClose(); this._openEntry(id); return; }
    if (q('[data-dall-mp]')) { this._dlgClose(); this._openEntry(UC_OTHERS, true); return; }
    const one = q('[data-dup]'), all = q('[data-dall]');
    if (one && !one.disabled) this._dlgInstall([one.dataset.dup]);
    else if (all && !all.disabled) this._dlgInstall(this._others()?.updIds || []);
  }

  _others() { return this._items().find((i) => i.group); }

  // Aktueller Stand von Home Assistant, auch wenn die Karte gerade nicht angezeigt wird (dann bekommt sie selbst keine neuen Daten)
  _live() { return document.querySelector('home-assistant')?.hass || this._hass; }
  _online() { const h = this._live(); return h?.connection?.connected ?? h?.connected ?? true; }
  // Verbindung abgebrochen? Home Assistant meldet das als Zahl 3 oder als { error: { code: 3 } }
  _isLost(e) { return e === 3 || e?.code === 3 || e?.error?.code === 3 || /connection lost/i.test(e?.message || e?.error?.message || '') || !this._online(); }
  _why(e) { return this._isLost(e) ? 'Verbindung unterbrochen' : String(e?.message || e?.error?.message || e?.body?.message || 'unbekannter Fehler'); }
  // Dienst aufrufen, ohne dass Home Assistant zusätzlich eine eigene Fehlermeldung einblendet
  _call(domain, service, data = {}) { return this._live().callService(domain, service, data, undefined, false); }
  // Warten, bis die Verbindung wieder steht und die Zustände neu geladen sind
  async _back() {
    this._set({ msg: 'Warte auf Verbindung …' });
    for (let n = 0; n < 600 && !this._online(); n++) await UC_SLEEP(this._pollMs);
    await UC_SLEEP(this._pollMs);
  }

  // Ein Update installieren; liefert '' bei Erfolg, sonst den Grund. Bricht nur die Verbindung ab
  // (z. B. App im Hintergrund), wird auf sie gewartet und das Update bei Bedarf erneut gestartet.
  async _inst(id) {
    const st = () => this._live()?.states?.[id];
    let why = '';
    for (let i = 0; i < 5; i++) {
      try { await this._call('update', 'install', { entity_id: id }); return ''; } catch (e) {
        why = this._why(e);
        if (!this._isLost(e)) return why;
      }
      await this._back();
      for (let n = 0; n < 100 && st()?.attributes?.in_progress; n++) await UC_SLEEP(this._pollMs);
      if (st()?.state === 'off') return '';
    }
    return why;
  }
  _failed(id, why) { this._errs = [...(this._errs || []), `${this._live()?.states?.[id]?.attributes?.friendly_name || id}: ${why}`]; }
  _errHtml(cls) { return this._errs?.length ? `<div class="${cls}" role="status">Nicht aktualisiert:<br>${this._errs.map(ucEsc).join('<br>')}</div>` : ''; }

  // Installieren aus dem Pop-up: einzeln oder alle nacheinander
  async _dlgInstall(ids) {
    if (this._dbusy || this._run.busy || UpdateCard._active || !ids.length) return;
    this._dbusy = true; this._dmsg = ''; this._errs = [];
    UpdateCard._active = true;
    this._set({ busy: true, key: 'update', chk: false, total: ids.length, done: 0, msg: '', cur: '', pct: null });
    let ok = 0, err = 0;
    if (ids.length > 1) {
      this._dlgRender();
      try { await this._server(ids, false, false); } finally { this._queue([]); this._set({ cur: '', msg: '', pct: null }); }
      const open = this._openIds(ids);
      ok = ids.length - open.length; ids = open;
    }
    for (const id of ids) {
      this._dcur = id; this._set({ cur: id, done: ok + err, msg: `Installiere ${this._live()?.states?.[id]?.attributes?.friendly_name || id} …` }); this._dlgRender();
      const why = await this._inst(id);
      if (why) { err++; this._failed(id, why); } else ok++;
    }
    this._dcur = ''; this._dbusy = false;
    if (ok) this._markRestart();
    this._dmsg = err ? `${ok} aktualisiert, ${err} fehlgeschlagen` : `${ok} aktualisiert`;
    UpdateCard._active = false;
    this._end({ msg: this._dmsg });
    this._dlgRender(); this._render();
  }

  _dlgRow(it, upd) {
    const busyRow = it.busy || this._dcur === it.entity;
    const locked = this._dbusy || this._run.busy;
    const sub = busyRow ? (it.pct != null ? `Installiert … ${Math.round(it.pct)} %` : 'Installiert …') : upd ? `${ucEsc(it.inst)} → ${ucEsc(it.latest)}` : ucEsc(it.inst);
    return `<div class="r${upd ? ' upd' : ''}"><button class="rm" data-dmp="${ucEsc(it.entity)}">${this._sym(it, 'ico')}<span class="rt"><span class="rn">${ucEsc(it.name)}</span><span class="rv">${sub}</span></span></button>
      ${upd ? `<button class="b main" data-dup="${ucEsc(it.entity)}" ${locked ? 'disabled' : ''}><span>${busyRow ? 'Läuft …' : 'Aktualisieren'}</span></button>` : ''}</div>`;
  }

  _dlgRender() {
    if (!this._dlgBd) return;
    const g = this._others();
    if (!g) { this._dlgClose(); return; }
    const upd = g.list.filter((i) => i.kind === 'upd'), cur = g.list.filter((i) => i.kind !== 'upd');
    const open = this._fold.cur === true, locked = this._dbusy || this._run.busy;
    ucPatchSafe(this._dlgBd, `<div class="pn" role="dialog" aria-label="Weitere Erweiterungen">
      <div class="hd"><div class="tt"><b>Weitere Erweiterungen</b><span>${upd.length ? `${upd.length} ${upd.length === 1 ? 'Update' : 'Updates'} verfügbar` : 'Alles aktuell'}${this._dmsg ? ` · ${ucEsc(this._dmsg)}` : ''}</span></div>
        <button class="x" data-dx aria-label="Schließen"><svg width="22" height="22" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button></div>
      ${this._errHtml('er')}
      <div class="ls">${upd.length ? upd.map((i) => this._dlgRow(i, true)).join('') : '<div class="leer">Keine Updates verfügbar.</div>'}
        ${cur.length ? `<button class="fold" data-dcur aria-expanded="${open}"><span>Aktuell (${cur.length})</span>${ucTri(open)}</button>${open ? cur.map((i) => this._dlgRow(i, false)).join('') : ''}` : ''}</div>
      <div class="ft">${upd.length > 1 ? `<button class="b main" data-dall ${locked ? 'disabled' : ''}><span>Alle aktualisieren (${upd.length})</span></button>` : ''}<button class="b" data-dall-mp><span>Marketplace öffnen</span></button></div></div>`);
    this._dlgBd.style.setProperty('--acc', ucColor(this._config.accent_color));
  }

  // Kacheln je Zeile: die Einstellung gilt; nur wenn eine Kachel schmaler als 54 px würde, automatisch weniger
  _width() { return (this._w || this.clientWidth || 400) - 28; }
  _cols() {
    const n = Math.max(1, Math.min(6, Number(this._config.columns) || 3));
    return Math.max(1, Math.min(n, Math.floor(((this._secW || this._width()) + 8) / 62)));
  }
  // Darstellung der Kacheln: 1–2 je Zeile flache Zeilen (wie Shutter Plan), sonst Kacheln; schmale Kacheln mit Symbol oben
  _layout() {
    const c = this._cols();
    if (c <= 2) return c === 2 && (this._secW || this._width()) < 520 ? 'flat zwei' : 'flat';
    return ((this._secW || this._width()) - (c - 1) * 8) / c < 150 ? 'stk' : '';
  }

  _apps() { return this._config.apps_sensor ? this._hass?.states?.[this._config.apps_sensor] : null; }

  // Liste der Karten: aus der Konfiguration, sonst alle Update-Entitäten (optional nur eines GitHub-Benutzers); dazu die Apps
  _items() {
    const h = this._hass;
    if (!h) return [];
    const c = this._config, owner = String(c.owner || '').trim();
    const manual = (c.entities || []).map((e) => (typeof e === 'string' ? { entity: e } : e)).filter((e) => e && e.entity);
    // Eigene Karten: Einträge aus der Konfiguration zuerst (in ihrer Reihenfolge), dazu die automatische Liste (bleibt auch bei manuell ergänzten Karten erhalten)
    const have = new Set(manual.map((e) => e.entity));
    const auto = c.auto === false ? [] : ucAuto(h.states, owner);
    const list = [...manual, ...auto.filter((id) => !have.has(id)).map((entity) => ({ entity }))];
    const mk = (e) => {
      const s = h.states[e.entity], a = s?.attributes || {};
      const st = s ? s.state : 'unavailable';
      const kind = st === 'on' ? 'upd' : st === 'off' ? 'ok' : 'na';
      const pct = Number.isFinite(Number(a.update_percentage)) && a.update_percentage !== null ? Number(a.update_percentage) : null;
      const busy = !!a.in_progress || this._run.cur === e.entity;
      return { entity: e.entity, icon: e.icon, kind, busy, pct, name: e.name || a.friendly_name || e.entity, short: e.short, inst: a.installed_version || '', latest: a.latest_version || '', sec: 'mp' };
    };
    const out = list.map(mk);
    // Alle übrigen Marketplace-Erweiterungen (nicht vom eigenen GitHub-Benutzer) als ein Sammeleintrag
    if (owner && c.others !== false) {
      const own = new Set(list.map((e) => e.entity));
      const rest = ucAuto(h.states, '').filter((id) => !own.has(id)).map((entity) => mk({ entity }));
      if (rest.length) {
        const upd = rest.filter((i) => i.kind === 'upd');
        out.push({ entity: UC_OTHERS, group: true, icon: 'mdi:home-assistant', kind: upd.length ? 'upd' : 'ok', busy: rest.some((i) => i.busy), pct: null, name: 'Weitere Erweiterungen', key: 'weitere', count: rest.length, updates: upd.length, ids: rest.map((i) => i.entity), updIds: upd.map((i) => i.entity), list: rest, sec: 'mp' });
      }
    }
    const ap = this._apps();
    if (ap && ap.state !== 'unavailable') {
      const running = !!ap.attributes?.running;
      (ap.attributes?.apps || []).forEach((x) => {
        const upd = x.state === 'update';
        out.push({
          entity: `app:${x.app}`, app: true, sec: 'apps', icon: null, kind: upd ? 'upd' : x.state === 'error' ? 'na' : 'ok', busy: running && upd, pct: null,
          name: x.name || ucAppName(x.app), key: x.app, inst: x.running || '', latest: x.available || '',
        });
      });
    }
    return out;
  }

  _sym(it, cls) {
    const c = this._config;
    const ic = it.icon || `shi:${ucGuess(it.key || it.name)}`;
    const st = c.icon_style;
    if (ic.startsWith('shi:')) {
      const n = ic.slice(4);
      if (st !== 'linie' && window.shiBild) {
        const u = window.shiBild(n, st) || window.shiBild(n, '3d-frei');
        if (u) return `<img class="${cls}" src="${u}" alt="">`;
      }
      return `<span class="${cls} ln"><ha-icon icon="${window.shiBild || st === 'linie' ? ic : UC_MDI_FALLBACK}"></ha-icon></span>`;
    }
    return `<span class="${cls} ln"><ha-icon icon="${ucEsc(ic)}"></ha-icon></span>`;
  }

  // Status dezent als Farbstreifen am linken Rand; aktuell = kein Streifen
  _stripe(kind, busy) {
    const k = busy ? 'busy' : kind;
    return k === 'ok' ? '' : `--s:${UC_COL[k]}`;
  }


  _tile(it) {
    const si = this._config.show_icons;
    const ver = it.group ? (it.updates ? `${it.updates} ${it.updates === 1 ? 'Update' : 'Updates'} (von ${it.count})` : `${it.count} aktuell`)
      : it.kind === 'upd' ? `${ucEsc(it.inst)}&nbsp;→ ${ucEsc(it.latest)}` : it.kind === 'ok' ? ucEsc(it.inst) : 'Nicht verfügbar';
    const sub = it.busy ? (it.pct != null ? `Installiert … ${Math.round(it.pct)} %` : 'Installiert …') : ver;
    const mk = si ? `<span class="kb">${this._sym(it, 'ico')}</span>` : '';
    const nb = it.group && it.updates ? `<span class="nbadge" aria-label="${it.updates} Updates">${it.updates}</span>` : '';
    return `<div class="t${it.app ? '' : ' tap'}${it.kind === 'na' ? ' na' : ''}${it.kind === 'upd' ? ' upd' : ''}${nb ? ' hasb' : ''}${it.group ? ' grp' : ''}" data-e="${ucEsc(it.entity)}" title="${ucEsc(it.name)}" style="${this._stripe(it.kind, it.busy)}">
      ${mk}<div class="tt"><div class="tn"><span>${ucLabel(it.short || it.name)}</span></div><div class="tv">${sub}</div></div>${nb}
      <div class="pb"><i style="width:${it.busy && it.pct != null ? Math.round(it.pct) : 0}%"></i></div></div>`;
  }

  // Bereiche Apps und Integrationen; auf breiten Bildschirmen nebeneinander (jeder mit halber Breite)
  _sections(items) {
    const secs = [['apps', 'Apps'], ['mp', 'Integrationen']].map(([k, t]) => [k, t, items.filter((i) => i.sec === k)]).filter(([, , l]) => l.length);
    const side = secs.length === 2 && this._width() >= 640;
    this._secW = side ? (this._width() - 12) / 2 : this._width();
    return `<div class="secs${side ? ' side' : ''}">${secs.map(([k, t, l]) => this._section(k, t, l)).join('')}</div>`;
  }

  // Bereich mit Kopfzeile (auf-/zuklappbar, Zustand je Gerät) und Kachelraster; ohne Einträge entfällt er
  _section(k, title, list) {
    if (!list.length) return '';
    const open = this._isOpen(k);
    const u = list.reduce((s, i) => s + (i.group ? i.updates : i.kind === 'upd' ? 1 : 0), 0);
    const cnt = u ? `<span class="shc upd">${u} ${u === 1 ? 'Update' : 'Updates'}</span>` : '<span class="shc">aktuell</span>';
    const st = this._config.section_style;
    const col = st === 'farbig' ? (k === 'apps' ? '#C6E0B4' : '#9AC1E4') : ucColor(this._config.section_color, '#808080');
    return `<div class="sec ${k}${st === 'keine' ? ' keine' : ''}" style="--sc:${col}"><button class="sh" data-sec="${k}" aria-expanded="${open}"><span class="shn">${title}</span>${cnt}${ucTri(open)}</button>
      ${open ? `<div class="grid ${this._layout()}" style="--cols:${this._cols()}">${list.map((i) => this._tile(i)).join('')}</div>` : ''}</div>`;
  }

  _btn(k, label, icon) {
    const asking = this._ask === k;
    const cls = asking ? 'b ask' : k === 'update' ? 'b main' : 'b';
    return `<button class="${cls}" data-b="${k}" title="${ucEsc(label)}" aria-label="${ucEsc(label)}" ${this._run.busy && k !== 'log' ? 'disabled' : ''}><ha-icon icon="${icon}"></ha-icon><span class="bl">${ucEsc(label)}</span></button>`;
  }

  _render() {
    if (!this._config || !this._box) return;
    const c = this._config, items = this._items();
    const n = items.reduce((s, i) => s + (i.group ? i.updates : i.kind === 'upd' ? 1 : 0), 0);
    const r = this._run, ap = this._apps();
    const busyAll = r.busy || items.some((i) => i.busy);
    const kind = busyAll ? 'busy' : n ? 'upd' : 'ok';
    const sum = !this._hass ? '' : busyAll ? (r.busy && r.chk ? 'Suche nach Updates …' : r.busy && r.key === 'restart' ? 'Neustart …' : 'Update läuft …') : n ? `${n} ${n === 1 ? 'Update' : 'Updates'} verfügbar` : 'Alles aktuell';
    let sec = r.msg;
    if (!sec && ap?.attributes) {
      const a = ap.attributes, rc = String(a.last_rc ?? '');
      sec = `${c.name ? 'Lauf' : 'Letzter Lauf:'} ${a.last_run || '–'}${rc && rc !== 'None' ? ` (${rc === '0' ? 'ok' : 'Fehler'})` : ''}`;
    }
    const pct = r.pct != null ? r.pct : r.total ? Math.round((r.done / r.total) * 100) : 0;
    const anyOpen = items.some((i) => this._isOpen(i.sec));
    const btns = UC_BUTTONS.filter(([k]) => c.buttons.includes(k));
    if (c.log_path) btns.push(['log', 'Log', 'mdi:text-box-outline']);
    const head = c.show_icons ? `<span class="kb">${this._sym({ icon: c.header_icon || 'shi:smart-home', name: '' }, 'ico')}</span>` : '';
    ucPatchSafe(this._box, `
      <div class="kopf tap" data-kopf role="button" aria-expanded="${anyOpen}" style="${this._stripe(kind === 'busy' ? 'ok' : kind, kind === 'busy')}">${head}<div class="kt"><div class="kn ell">${ucEsc(c.name || sum)}</div><div class="ks">${[c.name && sum, sec].filter(Boolean).map((t, i) => `<span>${i ? '&nbsp;· ' : ''}${ucEsc(t)}</span>`).join('')}</div></div>${items.length ? ucTri(anyOpen) : ''}</div>
      ${!items.length ? '<div class="leer">Keine Update-Entitäten gefunden.</div>' : this._fold.all ? '' : this._sections(items)}
      ${this._fold.all && !r.busy ? '' : `<div class="st"><span class="ell">${r.busy ? ucEsc(r.msg) : ''}</span><span>${r.busy && r.total ? `${r.done} / ${r.total}` : ''}</span></div>
      <div class="bar"><i style="width:${r.busy ? pct : 0}%"></i></div>`}
      ${this._errHtml('rs er')}
      ${this._needsRestart() ? '<div class="rs" role="status">Neustart von Home Assistant ausstehend</div>' : ''}
      <div class="bt${(this._w || this.clientWidth || 400) < 560 ? ' nar' : ''}">${btns.map(([k, l, ic]) => this._btn(k, l, ic)).join('')}</div>`);
    this._box.style.setProperty('--acc', ucColor(c.accent_color));
    if (this._dlg) this._dlgRender();
  }

  _set(p) {
    Object.assign(this._run, p);
    if (!UpdateCard._all.has(this)) this._render();
    UpdateCard._all.forEach((k) => k._render());
  }
  // Lauf beendet; das Ergebnis bleibt 5 min stehen, danach steht dort wieder der letzte Lauf
  _end(p = {}) {
    this._set({ busy: false, chk: false, cur: '', pct: null, ...p });
    clearTimeout(UpdateCard._endT);
    UpdateCard._endT = setTimeout(() => { if (!this._run.busy && !/^Fehler/.test(this._run.msg)) this._set({ msg: '' }); }, 300000);
  }
  // Läuft auf dem Server schon ein Apps-Update (an einem anderen Gerät oder vor dem Neuladen gestartet), Fortschritt mitlesen
  async _follow() {
    if (!UpdateCard._ready || UpdateCard._active || this._run.busy || !this.isConnected || !this._apps()?.attributes?.running || Date.now() < (UpdateCard._wait || 0)) return;
    UpdateCard._active = true;
    this._set({ busy: true, key: 'update', chk: false, total: 1, done: 0, msg: 'Apps werden aktualisiert …', cur: '', pct: null });
    let msg = '';
    try { await this._watchApps(); } catch (e) { msg = `Fehler: ${this._why(e)}`; UpdateCard._wait = Date.now() + 60000; }
    UpdateCard._active = false;
    this._end({ msg });
  }

  _press(k) {
    if ((this._run.busy || this._dbusy) && k !== 'log') return;
    if (UpdateCard._active && k !== 'log') return;
    if (k === 'log') {
      window.history.pushState(null, '', c_path(this._config.log_path));
      window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } }));
      return;
    }
    if (k === 'restart' || k === 'update_restart') {
      if (this._ask !== k) {
        this._ask = k; this._render();
        clearTimeout(this._askT);
        this._askT = setTimeout(() => { this._ask = ''; this._render(); }, 5000);
        return;
      }
      clearTimeout(this._askT); this._ask = '';
    }
    this._job(k);
  }

  async _job(k) {
    this._set({ busy: true, key: k, chk: false, done: 0, total: 0, msg: '', cur: '', pct: null });
    try {
      if (k === 'check') await this._check();
      else if (k === 'update') await this._install();
      else if (k === 'update_restart') { const res = await this._install(true); if (!res.err && !res.restarted) await this._restart(); }
      else if (k === 'restart') await this._restart();
    } catch (e) {
      this._set({ msg: `Fehler: ${e?.message || e}` });
    }
    this._end();
  }

  async _check() {
    this._hass = this._live();   // auch wenn diese Karte gerade nicht (mehr) angezeigt wird
    // Nur die eigenen Einträge prüfen, nicht die Sammelkarte „Weitere Erweiterungen“ (das dauert sonst lange)
    const ids = this._items().filter((i) => !i.app && !i.group).map((i) => i.entity);
    const total = ids.length + (this._config.apps_sensor ? 1 : 0);
    this._set({ msg: 'Prüfe auf neue Versionen …', chk: true, total, done: 0 });
    let n = 0;
    const tick = () => this._set({ done: ++n });
    // Je Karte erst das Repository im Marketplace neu laden („Informationen aktualisieren“), dann die Update-Entität; höchstens 4 gleichzeitig
    const one = async (id) => {
      try {
        const mid = this._config.refresh_repos === false ? '' : await this._mid(id);
        if (mid) await this._hass.callWS({ type: 'marketplace/repository/refresh', repository: mid });
      } catch (e) { /* weiter mit der Entität */ }
      try { await this._call('homeassistant', 'update_entity', { entity_id: id }); } catch (e) { /* ignorieren */ }
      tick();
    };
    const queue = [...ids];
    await Promise.all(Array.from({ length: Math.min(4, queue.length) }, async () => { while (queue.length) await one(queue.shift()); }));
    if (this._config.apps_sensor) { try { await this._call('homeassistant', 'update_entity', { entity_id: this._config.apps_sensor }); } catch (e) { /* ignorieren */ } tick(); }
    ucStore('update-card.checked', Date.now());
    this._set({ msg: `Geprüft um ${this._time(Date.now())}` });
  }
  _time(t) { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; }

  // Offene Updates eines Laufs je Gerät merken: Wird die Seite mittendrin neu geladen, macht die Karte beim nächsten Anzeigen weiter
  // (höchstens 60 min lang; ein Neustart von Home Assistant wird dabei nicht nachgeholt)
  _queue(ids, apps = false, more = {}) { ucStore('update-card.queue', ids.length || apps || more.chk ? { t: Date.now(), ids, apps, ...more } : null); }

  // Den ganzen Ablauf an Home Assistant übergeben und nur noch zusehen. Kehrt zurück, sobald er beendet ist
  // (oder gar nicht möglich war, z. B. ohne Adminrechte); was dann noch offen ist, übernimmt die Karte selbst.
  async _server(ids, apps, restart) {
    const h = this._live();
    if (!h?.user?.is_admin || !h.callWS) return;
    let end = null;
    this._queue(ids, apps, { srv: true, restart });
    h.callWS({ type: 'execute_script', sequence: ucScript({ ids, sensor: apps ? this._config.apps_sensor : '', cmd: this._config.apps_command, restart }) })
      .then(() => { end = 'ok'; }, (e) => { end = this._isLost(e) ? 'lost' : 'err'; });
    await this._watch(ids, apps, () => end);
  }
  // Fortschritt aus den Zuständen ablesen; end() liefert '', 'ok', 'err' oder 'lost' (dann gilt der Lauf nach 30 s Ruhe als beendet)
  async _watch(ids, apps, end) {
    let idle = 0;
    for (let n = 0; n < 2400; n++) {
      if (!this._online()) { await this._back(); idle = 0; }
      const st = this._live()?.states || {}, sa = apps ? st[this._config.apps_sensor]?.attributes || {} : {};
      const open = ids.filter((id) => st[id]?.state === 'on'), cur = open.find((id) => st[id].attributes?.in_progress);
      const appsOpen = apps && (sa.running || (sa.apps || []).some((x) => x.state === 'update'));
      const name = cur && (st[cur].attributes?.friendly_name || cur);
      this._set({ done: ids.length - open.length, cur: cur || '', pct: !cur && sa.running ? Number(sa.progress?.pct) || 0 : null,
        msg: cur ? `Installiere ${name} … (läuft auch im Hintergrund)` : sa.running ? sa.progress?.text || 'Apps werden aktualisiert …' : 'Läuft in Home Assistant, auch im Hintergrund …' });
      const e = end();
      if (e === 'ok' || e === 'err') return;
      if (e === 'lost') {
        if (!open.length && !appsOpen) return;
        idle = cur || sa.running ? 0 : idle + 1;
        if (idle > 10) return;
      }
      await UC_SLEEP(this._pollMs);
    }
  }
  _openIds(ids) { return ids.filter((id) => this._live()?.states?.[id]?.state === 'on'); }
  _openApps() { return !!(this._live()?.states?.[this._config.apps_sensor]?.attributes?.apps || []).some((x) => x.state === 'update'); }
  async _resume() {
    const q = ucStore('update-card.queue');
    if (!q || UpdateCard._active) return;
    this._queue([]);
    if (!Array.isArray(q.ids) || !(Date.now() - q.t < 3600000)) return;
    if (q.chk) { await this._job('update'); return; }
    const name = (id) => this._live()?.states?.[id]?.attributes?.friendly_name || id;
    this._errs = [];
    if (q.srv) {
      // Lauf in Home Assistant: zusehen, bis er beendet ist
      UpdateCard._active = true;
      this._queue(q.ids, q.apps, { srv: true, restart: q.restart, t: q.t });
      this._set({ busy: true, key: 'update', total: q.ids.length + (q.apps ? 1 : 0), done: 0, msg: '', cur: '', pct: null });
      try { await this._watch(q.ids, q.apps, () => 'lost'); } finally { UpdateCard._active = false; this._queue([]); }
    }
    const todo = this._openIds(q.ids).map((entity) => ({ entity, name: name(entity) }));
    const apps = q.apps && this._openApps() ? this._items().filter((i) => i.app && i.kind === 'upd') : [];
    const before = q.srv ? q.ids.length - todo.length : 0;
    if (before && (!q.restart || todo.length || apps.length)) this._markRestart();
    if (!todo.length && !apps.length) { this._end({ msg: q.srv ? 'Updates abgeschlossen' : '' }); return; }
    this._set({ busy: true, key: 'update', total: todo.length + (apps.length ? 1 : 0), done: 0, msg: '', cur: '', pct: null });
    const { ok, err } = await this._runAll(todo, apps, false, true);
    this._end({ msg: err ? `${ok + before} aktualisiert, ${err} fehlgeschlagen` : `${ok + before} aktualisiert (fortgesetzt)` });
  }

  // Erst die Marketplace-Updates, danach die eigenen Apps
  // Zuerst komplett in Home Assistant; nur was danach offen ist (oder ohne Adminrechte alles), installiert die Karte einzeln
  async _runAll(todo, apps, restart = false, local = false) {
    UpdateCard._active = true;
    try {
      const all = todo.length, allApps = apps.length;
      let gone = 0;
      if (!local) {
        await this._server(todo.map((i) => i.entity), allApps > 0, restart);
        const open = new Set(this._openIds(todo.map((i) => i.entity)));
        todo = todo.filter((i) => open.has(i.entity));
        if (allApps && !this._openApps()) apps = [];
        gone = all - todo.length + allApps - apps.length;
        if (gone && !todo.length && !apps.length) {
          // alles erledigt; den Neustart hat Home Assistant dann selbst ausgelöst
          if (restart) ucStore(this._restartKey(), null); else if (all) this._markRestart();
          return { ok: gone, err: 0, restarted: restart };
        }
        if (all > todo.length) this._markRestart();
        this._set({ total: todo.length + (apps.length ? 1 : 0), done: 0 });
      }
      let { ok, err } = await this._installList(todo, apps.length > 0);
      ok += gone;
      if (apps.length) {
        this._queue([], true);
        this._set({ cur: '', msg: 'Apps werden aktualisiert …' });
        try { await this._runApps(); ok += apps.length; } catch (e) { err++; this._errs = [...(this._errs || []), `Apps: ${this._why(e)}`]; }
        this._set({ done: this._run.total });
      }
      return { ok, err };
    } finally { UpdateCard._active = false; this._queue([]); }
  }

  // Updates nacheinander installieren
  async _installList(todo, apps) {
    let ok = 0, err = 0;
    for (let i = 0; i < todo.length; i++) {
      const it = todo[i], st = () => this._live()?.states?.[it.entity];
      this._queue(todo.slice(i).map((x) => x.entity), apps);
      this._set({ cur: it.entity, msg: `Installiere ${it.name} …` });
      // läuft dieses Update bereits (z. B. vor dem Neuladen gestartet), nur abwarten
      for (let n = 0; n < 100 && st()?.attributes?.in_progress; n++) await UC_SLEEP(this._pollMs);
      const why = st()?.state === 'off' ? '' : await this._inst(it.entity);
      if (why) { err++; this._failed(it.entity, why); } else ok++;
      this._set({ done: ok + err });
    }
    if (ok) this._markRestart();
    return { ok, err };
  }

  // Marketplace-Karten nacheinander installieren, danach die eigenen Apps (falls ein Apps-Sensor eingestellt ist)
  // Angezeigte Updates starten sofort und laufen in Home Assistant, auch wenn die App gleich danach geschlossen wird.
  // Vorher geprüft wird nur, wenn nichts angezeigt wird und die letzte Prüfung länger als 10 min her ist.
  async _install(restart = false) {
    this._errs = [];
    this._hass = this._live();
    const found = () => this._items().filter((i) => i.kind === 'upd' && (!i.group || this._config.update_others));
    if (!found().length && Date.now() - (ucStore('update-card.checked') || 0) > 600000) {
      this._queue([], false, { chk: true });   // bricht die Seite beim Prüfen ab, geht es beim nächsten Öffnen weiter
      try { await this._check(); } finally { this._queue([]); }
      await UC_SLEEP(Math.min(600, this._pollMs));   // bis Home Assistant die neuen Zustände geliefert hat
      this._hass = this._live();
    }
    const all = this._items().filter((i) => i.kind === 'upd');
    // Sammeleintrag nur mit, wenn „Weitere Erweiterungen mitaktualisieren“ aktiv ist
    const todo = all.flatMap((i) => (i.app ? [] : i.group ? (this._config.update_others ? i.updIds.map((entity) => ({ entity, name: this._hass.states[entity]?.attributes?.friendly_name || entity })) : []) : [i]));
    const apps = all.filter((i) => i.app);
    if (!all.length) { this._set({ msg: `Nichts zu tun · geprüft um ${this._time(ucStore('update-card.checked') || Date.now())}` }); return { ok: 0, err: 0 }; }
    if (!todo.length && !apps.length) { this._set({ msg: 'Nur weitere Erweiterungen verfügbar (Mitnehmen ist im Editor aus)' }); return { ok: 0, err: 0 }; }
    this._set({ chk: false, msg: '', total: todo.length + (apps.length ? 1 : 0), done: 0 });
    const { ok, err, restarted } = await this._runAll(todo, apps, restart);
    this._set({ cur: '', msg: err ? `${ok} aktualisiert, ${err} fehlgeschlagen` : `${ok} aktualisiert`, pct: null });
    return { ok, err, restarted };
  }

  // Apps-Update auf dem Server starten und den Fortschritt aus dem Sensor mitlesen, bis der Lauf endet
  async _runApps() {
    const id = this._config.apps_sensor;
    const at = () => this._live()?.states?.[id]?.attributes || {};
    const poll = () => this._pollApps();
    if (!at().running) {
      try { await this._call('shell_command', this._config.apps_command); } catch (e) {
        if (!this._isLost(e)) throw e;
        // Verbindung weg: nur neu starten, wenn der Lauf auf dem Server nicht schon begonnen hat oder fertig ist
        await this._back(); await poll(); await UC_SLEEP(this._pollMs);
        if (!at().running) {
          if (!(at().apps || []).some((x) => x.state === 'update')) return;
          await this._call('shell_command', this._config.apps_command);
        }
      }
    }
    await UC_SLEEP(this._pollMs);
    await this._watchApps();
  }
  async _pollApps() { try { await this._call('homeassistant', 'update_entity', { entity_id: this._config.apps_sensor }); } catch (e) { if (this._isLost(e)) await this._back(); else throw e; } }
  async _watchApps() {
    const at = () => this._live()?.states?.[this._config.apps_sensor]?.attributes || {};
    for (let i = 0; i < 400; i++) {
      await this._pollApps();
      await UC_SLEEP(this._pollMs);
      const a = at(), p = a.progress || {};
      this._set({ pct: Math.max(0, Math.min(100, Number(p.pct) || 0)), msg: p.text || 'Apps werden aktualisiert …' });
      if (!a.running) return;
    }
    throw new Error('Zeitüberschreitung');
  }

  // Nach installierten Marketplace-Updates wirken diese erst nach einem Neustart von Home Assistant
  _markRestart() { ucStore(this._restartKey(), Date.now()); }
  _restartKey() { return 'update-card.restart'; }
  _needsRestart() {
    const t = ucStore(this._restartKey());
    if (!t) return false;
    // Letzter Start laut Uptime-Sensor (falls vorhanden): liegt er nach dem Update, ist der Hinweis erledigt
    const boot = Date.parse(this._hass?.states?.['sensor.uptime']?.state || '');
    if (boot && boot > t) { ucStore(this._restartKey(), null); return false; }
    return true;
  }

  async _restart() {
    ucStore(this._restartKey(), null);
    this._set({ key: 'restart', chk: false, msg: 'Home Assistant startet neu …' });
    await this._hass.callService('homeassistant', 'restart', {});
  }
}
UpdateCard._shared = { busy: false, chk: false, msg: '', done: 0, total: 0, cur: '', key: '', pct: null, errs: [] };
UpdateCard._all = new Set();   // alle gerade angezeigten Karten
const c_path = (p) => (String(p).startsWith('#') ? window.location.pathname + p : p);
// Anzeigename einer App aus ihrem Kürzel
const ucAppName = (k) => String(k || '').charAt(0).toUpperCase() + String(k || '').slice(1);

// Eigener Name, damit die gemeinsamen Hilfsfunktionen eindeutig bleiben
function ucPatchSafe(el, html) {
  const t = document.createElement('template');
  t.innerHTML = html.replace('<style></style>', '');
  ucMorph(el, t.content);
}

// ---------- Editor ----------
const UC_LABELS = { entity: 'Update-Entität' };
const UC_ENTITY_SCHEMA = [{ name: 'entity', selector: { entity: { domain: 'update' } } }];

// Editor-Abgleich: wie ucMorph, hält aber Eingabewerte, Schalter und die eingebetteten HA-Auswahlfelder fest (kein Springen, Fokus bleibt)
function ucMorphEd(a, b) {
  const an = [...a.childNodes], bn = [...b.childNodes];
  bn.forEach((y, i) => {
    const x = an[i];
    if (!x) { a.appendChild(y); return; }
    if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName) { a.replaceChild(y, x); return; }
    if (x.nodeType !== 1) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; return; }
    for (const at of [...x.attributes]) if (!y.hasAttribute(at.name)) x.removeAttribute(at.name);
    for (const at of [...y.attributes]) if (x.getAttribute(at.name) !== at.value) x.setAttribute(at.name, at.value);
    if (x.nodeName === 'INPUT') {
      if (x.type === 'checkbox') x.checked = y.hasAttribute('checked');
      else if (x !== x.getRootNode().activeElement && x.value !== (y.getAttribute('value') ?? '')) x.value = y.getAttribute('value') ?? '';
      return;
    }
    if (x.classList.contains('haf')) return;   // HA-Auswahlfeld bleibt bestehen
    ucMorphEd(x, y);
  });
  for (let i = an.length - 1; i >= bn.length; i--) an[i].remove();
}

class UpdateCardEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._config = {}; this._hass = null; this._tab = 'cards'; this._fold = ''; this._open = -1; this._last = '';
    this._grp = new Set(ucStore('update-card.editor.grp') || ['liste', 'karte']);   // offene Gruppen, je Gerät gemerkt
    this._info = '';
    this._wire();
  }

  setConfig(config) {
    if (this._last && JSON.stringify(config) === this._last) return;   // eigenes Echo nicht neu zeichnen
    this._config = JSON.parse(JSON.stringify(config || {}));
    this._render();
  }

  set hass(h) {
    const first = !this._hass;
    this._hass = h;
    this.shadowRoot.querySelectorAll('ha-form').forEach((f) => { f.hass = h; });
    if (first) { this._loadHa(); this._render(); }
  }

  async _loadHa() {
    if (customElements.get('ha-form') && customElements.get('ha-entity-picker')) return;
    try {
      const helpers = await window.loadCardHelpers();
      const card = await helpers.createCardElement({ type: 'entities', entities: [] });
      await card.constructor.getConfigElement();
      this._render();
    } catch (e) { /* ignorieren */ }
  }

  get _c() { return ucMerge(UC_DEFAULTS, this._config); }

  _chips(attr, current, options, wrap = false) {
    return `<div class="chips${wrap ? ' wrap' : ''}">${options.map(([v, t]) => `<button ${attr} data-v="${ucEsc(v)}" class="${String(current) === String(v) ? 'sel' : ''}" aria-pressed="${String(current) === String(v)}">${t}</button>`).join('')}</div>`;
  }
  _switch(attr, on, label) { return `<label class="sw"><span>${label}</span><input type="checkbox" ${attr} ${on ? 'checked' : ''}><b></b></label>`; }
  // Info-Knopf (i) mit Erklärung, die erst beim Antippen erscheint
  _i(key) { return `<button class="info" data-info="${key}" aria-label="Erklärung" aria-expanded="${this._info === key}">i</button>`; }
  _help(key, text) { return `<p class="help"${this._info === key ? '' : ' hidden'}>${text}</p>`; }   // immer im Aufbau, nur versteckt: nichts verschiebt sich

  // Klappgruppe wie bei Shutter Plan: Titel, Zusammenfassung, Inhalt
  _group(key, title, summary, body) {
    const open = this._grp.has(key);
    return `<div class="card grp"><button class="gh" data-grp="${key}" aria-expanded="${open}"><span><strong>${title}</strong><small>${ucEsc(summary)}</small></span>${ucTri(open)}</button>${open ? `<div class="gb">${body}</div>` : ''}</div>`;
  }

  _symImg(name, style) {
    const st = style || this._c.icon_style;
    if (st === 'linie') return `<ha-icon icon="shi:${ucEsc(name)}" style="--mdc-icon-size:26px"></ha-icon>`;
    const u = window.shiBild ? (window.shiBild(name, st) || window.shiBild(name, '3d-frei')) : '';
    return u ? `<img src="${u}" alt="">` : '';
  }
  _symOf(e, name) {
    const ic = e.icon || `shi:${ucGuess(name)}`;
    if (ic.startsWith('shi:')) return this._symImg(ic.slice(4));
    return `<ha-icon icon="${ucEsc(ic)}" style="--mdc-icon-size:24px"></ha-icon>`;
  }

  _picker(i, current) {
    const names = window.shiBilder ? window.shiBilder('3d-frei') : [];
    const a = `data-pick="${i}"`;
    const sel = (v) => (String(current || '') === v ? ' sel' : '');
    return `<div class="syms"><button ${a} data-v="" class="auto${sel('')}">Auto</button>${names.map((n) => `<button ${a} data-v="shi:${n}" class="${sel(`shi:${n}`)}" title="${n}">${this._symImg(n)}</button>`).join('')}</div>
      ${names.length ? '' : '<p>Für die Bildsymbole die Smart-Home-Icons (ab 1.6.0) über den Marketplace installieren.</p>'}
      <em>Oder Symbol aus Home Assistant, z. B. mdi:update</em><input type="text" data-pick-text="${i}" value="${current && !String(current).startsWith('shi:') ? ucEsc(current) : ''}" placeholder="mdi:…">`;
  }

  _foldBox(key, label, inner, right = '') {
    const open = this._fold === key;
    return `<button class="fold" data-fold="${key}" aria-expanded="${open}"><span>${label}</span>${right}${ucTri(open)}</button>${open ? `<div class="foldin">${inner}</div>` : ''}`;
  }

  // Farbwähler (Palette, Farbton, Hex); key = Einstellung, fk = Klappbereich, label = Beschriftung
  _colorPicker(cur, key = 'accent_color', fk = 'color', label = 'Farbe der Hervorhebung', def = UC_COL.accent) {
    const c = ucColor(cur, def);
    return this._foldBox(fk, label, `<div class="swatches">${[...UC_COLORS, ...UC_COLORS_MORE].map((x) => `<button data-color="${x}" data-ck="${key}" style="background:${x}" class="${c === x ? 'on' : ''}" aria-label="${x}"></button>`).join('')}</div>
      <em>Frei wählen</em><div class="range"><input class="hue" type="range" min="0" max="100" value="12" data-hue data-ck="${key}" aria-label="Farbton"></div>
      <div class="hex"><s style="background:${c}"></s><input type="text" data-hex data-ck="${key}" data-def="${def}" value="${c}" maxlength="7" aria-label="Farbcode"></div>`, `<s style="background:${c}"></s>`);
  }

  // ---------- Reiter ----------
  _entities() { return (this._config.entities || []).map((e) => (typeof e === 'string' ? { entity: e } : e)); }

  _tabCards() {
    const c = this._c;
    const list = this._entities();
    const nameOf = (e) => e.name || this._hass?.states?.[e.entity]?.attributes?.friendly_name || e.entity || 'Neu';
    const rows = list.map((e, i) => {
      const open = this._open === i;
      return `<div class="card" data-row="${i}" data-k="entities"><div class="line"><button class="grip" aria-label="Verschieben">⋮⋮</button>
        <button class="main" data-openrow="${i}" aria-expanded="${open}"><span class="mini">${this._symOf(e, nameOf(e))}</span><span class="ell">${ucEsc(nameOf(e))}<small>${ucEsc(e.entity || 'noch keine Entität')}</small></span>${ucTri(open)}</button></div>
        ${open ? `<div class="body"><div class="haf" data-i="${i}"></div>
          <em>Anzeigename</em><input type="text" data-name="${i}" value="${ucEsc(e.name || '')}" placeholder="Name aus Home Assistant">
          <em>Kurzname auf der Kachel ${this._i(`short${i}`)}</em>${this._help(`short${i}`, 'Optional, nur für die Kachel. Ein senkrechter Strich | setzt den Zeilenumbruch selbst: Raum|klima ergibt Raum- und klima, Meine|Karte zwei Zeilen ohne Bindestrich.')}<input type="text" data-short="${i}" value="${ucEsc(e.short || '')}" placeholder="wie Anzeigename">
          <em>Marketplace-Nummer ${this._i(`mid${i}`)}</em>${this._help(`mid${i}`, 'Optional. Die Nummer steht am Ende der Marketplace-Adresse des Eintrags. Ohne Angabe sucht die Karte sie selbst.')}<input type="text" data-mid="${i}" value="${ucEsc(e.marketplace_id || '')}" placeholder="automatisch">
          ${this._foldBox(`sym${i}`, 'Symbol', this._picker(i, e.icon), `<span class="mini">${this._symOf(e, nameOf(e))}</span>`)}
          <div class="acts"><button class="del" data-del="${i}">Eintrag entfernen</button></div></div>` : ''}</div>`;
    }).join('');
    const nAuto = this._autoRest().length;

    const liste = `<em>GitHub-Benutzer ${this._i('owner')}</em>${this._help('owner', 'Die Karte zeigt automatisch alle Marketplace-Updates dieses GitHub-Benutzers. Leer = alle Einträge mit GitHub-Link.')}
      <input type="text" data-cfg-text="owner" value="${ucEsc(this._config.owner || '')}" placeholder="z. B. dein GitHub-Name">
      ${this._switch('data-cfg-bool="auto"', c.auto, 'Automatische Liste verwenden')}
      <em>Eigene Einträge ${this._i('rows')}</em>${this._help('rows', 'Einträge bestimmen Reihenfolge, Namen und Symbole. Weitere Karten aus der automatischen Liste kommen zusätzlich dazu. Am Griff links verschieben, Antippen öffnet den Eintrag.')}
      <div class="list">${rows || '<p>Keine eigenen Einträge: die Karte zeigt die automatische Liste.</p>'}</div>
      <div class="acts two"><button data-new>Karte hinzufügen</button><button data-find ${nAuto ? '' : 'disabled'}>Automatische Liste übernehmen${nAuto ? ` (${nAuto})` : ''}</button></div>`;

    const weitere = `<em>Sammelkarte ${this._i('others')}</em>${this._help('others', 'Fasst alle Erweiterungen anderer GitHub-Benutzer zu einer Kachel mit Zähler zusammen. Tippen öffnet eine Übersicht zum einzelnen oder gemeinsamen Aktualisieren. Wirkt nur mit eingetragenem GitHub-Benutzer.')}
      ${this._switch('data-cfg-bool="others"', c.others, 'Sammelkarte „Weitere Erweiterungen“ anzeigen')}
      ${c.others ? this._switch('data-cfg-bool="update_others"', c.update_others, 'Beim Aktualisieren der Karte mitnehmen') : ''}`;

    const mp = `${this._switch('data-cfg-bool="refresh_repos"', c.refresh_repos, 'Beim Prüfen Repositories im Marketplace neu laden')}
      <em>Adresse beim Antippen ${this._i('url')}</em>${this._help('url', 'Beim Tippen auf eine Kachel (außer der Sammelkarte) wird diese Adresse geöffnet. Platzhalter: {id} (Marketplace-Nummer), {repo}, {owner}, {name}, {entity}. Ohne bekannte Nummer öffnet sich die Detailansicht der Entität.')}
      <input type="text" data-cfg-text="marketplace_url" value="${ucEsc(this._config.marketplace_url || '')}" placeholder="/marketplace/repository/{id}">`;

    const apps = `<em>Sensor mit dem Status ${this._i('apps')}</em>${this._help('apps', 'Optional. Mit Sensor zeigt die Karte deine Apps mit an und aktualisiert sie über den Server-Befehl apps_update_starten mit.')}
      <input type="text" data-cfg-text="apps_sensor" value="${ucEsc(this._config.apps_sensor || '')}" placeholder="z. B. sensor.apps_update">
      <em>Log öffnen über (optional)</em><input type="text" data-cfg-text="log_path" value="${ucEsc(this._config.log_path || '')}" placeholder="z. B. #apps-update-log">`;

    const owner = String(this._config.owner || '').trim();
    return this._group('liste', 'Liste', `${c.auto ? (owner ? `automatisch: ${owner}` : 'automatisch: alle') : 'nur eigene Einträge'}${list.length ? `, ${list.length} eigene` : ''}`, liste) +
      this._group('weitere', 'Weitere Erweiterungen', !c.others ? 'aus' : !owner ? 'an (wirkt erst mit GitHub-Benutzer)' : c.update_others ? 'an, wird mitaktualisiert' : 'an', weitere) +
      this._group('mp', 'Marketplace', c.refresh_repos ? 'beim Prüfen neu laden' : 'nur Entitäten prüfen', mp) +
      this._group('apps', 'Eigene Apps', this._config.apps_sensor ? this._config.apps_sensor : 'aus', apps);
  }

  _tabView() {
    const c = this._c;
    const styleName = (UC_STYLES.find(([v]) => v === c.icon_style) || [0, c.icon_style])[1];
    const karte = `<em>Titel</em><input type="text" data-cfg-text="name" value="${ucEsc(this._config.name ?? '')}" placeholder="ohne Titel">
      <em>Kacheln je Zeile ${this._i('cols')}</em>${this._help('cols', 'Ab etwa vier Kacheln je Zeile (am Handy schon ab drei) steht das Symbol über dem Namen, damit Name und Version ganz lesbar bleiben. Nur wenn die Kacheln zu schmal würden, zeigt die Karte automatisch weniger.')}
      ${this._chips('data-cfg="columns" data-n', c.columns, [1, 2, 3, 4, 5, 6].map((n) => [n, String(n)]))}`;
    const sym = `${this._switch('data-cfg-bool="show_icons"', c.show_icons, 'Symbole anzeigen')}
      ${c.show_icons ? `<em>Symbolstil</em><div class="styles">${UC_STYLES.map(([v, t]) => `<button data-cfg="icon_style" data-v="${v}" class="${c.icon_style === v ? 'sel' : ''}">${this._symImg('smart-home', v)}<span>${t}</span></button>`).join('')}</div>${this._foldBox('symhead', 'Symbol der Kopfzeile', this._picker('head', this._config.header_icon), `<span class="mini">${this._symOf({ icon: c.header_icon || 'shi:smart-home' }, '')}</span>`)}` : ''}`;
    const farben = `${this._colorPicker(c.accent_color)}
      <em>Hinterlegung der Bereiche</em>${this._chips('data-cfg="section_style"', c.section_style, [['keine', 'Keine'], ['einheitlich', 'Einheitlich'], ['farbig', 'Je Bereich verschieden']])}
      ${c.section_style === 'einheitlich' ? this._colorPicker(c.section_color, 'section_color', 'seccolor', 'Farbe der Hinterlegung', '#808080') : ''}`;
    const knoepfe = `${UC_BUTTONS.map(([k, l]) => this._switch(`data-btn="${k}"`, c.buttons.includes(k), l)).join('')}
      <p>Neustart-Knöpfe fragen vor dem Auslösen noch einmal nach.</p>`;
    const sec = { keine: 'keine Hinterlegung', einheitlich: 'Bereiche einheitlich', farbig: 'Bereiche verschieden' }[c.section_style] || '';
    return this._group('karte', 'Karte', `${c.columns} ${c.columns === 1 ? 'Kachel' : 'Kacheln'} je Zeile${this._config.name ? `, „${this._config.name}“` : ''}`, karte) +
      this._group('sym', 'Symbole', c.show_icons ? styleName : 'aus', sym) +
      this._group('farben', 'Farben', sec, farben) +
      this._group('knoepfe', 'Knöpfe', `${c.buttons.length} von ${UC_BUTTONS.length} sichtbar`, knoepfe);
  }

  _render() {
    if (!this._hass) return;
    const tabs = [['cards', 'Karten'], ['view', 'Anzeige']];
    const body = this._tab === 'cards' ? this._tabCards() : this._tabView();
    const html = `<style>${UC_EDIT_CSS}:host{--acc:${ucColor(this._c.accent_color)}}</style><div class="tabs">${tabs.map(([k, t]) => `<button data-tab="${k}" class="${this._tab === k ? 'sel' : ''}">${t}</button>`).join('')}</div>
      <div class="tabbody" data-tabbody="${this._tab}">${body}</div><div class="foot"><a href="https://github.com/LinnFidelius/update-card/issues/new/choose" target="_blank" rel="noopener">Fehler melden oder Wunsch äußern</a><span>Update Card ${UC_VERSION}</span></div>`;
    // Abgleich statt Neuaufbau: Scrollposition, Fokus und geladene Bilder bleiben
    const t = document.createElement('template');
    t.innerHTML = html;
    ucMorphEd(this.shadowRoot, t.content);
    this.shadowRoot.querySelectorAll('.haf').forEach((el) => {
      const i = Number(el.dataset.i), e = this._entities()[i] || {};
      let f = el.querySelector('ha-form');
      if (!f || f._i !== i) {
        el.textContent = '';
        f = document.createElement('ha-form');
        f._i = i;
        f.schema = UC_ENTITY_SCHEMA;
        f.computeLabel = (s) => UC_LABELS[s.name] || s.name;
        f.addEventListener('value-changed', (ev) => { ev.stopPropagation(); this._entSet(f._i, 'entity', ev.detail.value?.entity, false); });
        el.appendChild(f);
      }
      f.hass = this._hass;
      if ((f.data?.entity || '') !== (e.entity || '')) f.data = { entity: e.entity || '' };
    });
  }

  // ---------- Ändern ----------
  _setPath(path, v) {
    const cfg = { ...this._config };
    if (v === '' || v === undefined || v === null) delete cfg[path]; else cfg[path] = v;
    this._config = cfg; this._fire(); this._render();
  }
  _entSet(i, k, v, render = true) {
    const l = this._entities(); const e = { ...(l[i] || {}) };
    if (v === '' || v === undefined || v === null) delete e[k]; else e[k] = v;
    l[i] = e; this._config = { ...this._config, entities: l };
    this._fire(); if (render) this._render();
  }

  // Ereignisse einmal am Schatten-Wurzelknoten (bleibt beim Abgleich gültig)
  _wire() {
    const r = this.shadowRoot;
    const on = (ev, sel, fn) => r.addEventListener(ev, (e) => { const el = e.target.closest?.(sel); if (el && r.contains(el)) fn(el, e); });
    on('click', '[data-tab]', (el) => { this._tab = el.dataset.tab; this._fold = ''; this._info = ''; this._render(); });
    on('click', '[data-grp]', (el) => { const k = el.dataset.grp; if (this._grp.has(k)) this._grp.delete(k); else this._grp.add(k); ucStore('update-card.editor.grp', [...this._grp]); this._render(); });
    on('click', '[data-info]', (el, e) => { e.preventDefault(); this._info = this._info === el.dataset.info ? '' : el.dataset.info; this._render(); });
    on('click', '[data-fold]', (el) => { this._fold = this._fold === el.dataset.fold ? '' : el.dataset.fold; this._render(); });
    on('click', '[data-cfg]', (el) => this._setPath(el.dataset.cfg, el.hasAttribute('data-n') ? Number(el.dataset.v) : el.dataset.v));
    on('change', '[data-cfg-text]', (el) => this._setPath(el.dataset.cfgText, el.value.trim()));
    on('change', '[data-cfg-bool]', (el) => this._setPath(el.dataset.cfgBool, el.checked));
    on('change', '[data-btn]', () => this._setPath('buttons', UC_BUTTONS.map(([k]) => k).filter((k) => r.querySelector(`[data-btn="${k}"]`).checked)));
    on('click', '[data-color]', (el) => this._setPath(el.dataset.ck, el.dataset.color));
    on('input', '[data-hue]', (el) => { const c = ucHue(el.value * 3.6), box = el.closest('.foldin'); box.querySelector('.hex s').style.background = c; box.querySelector('[data-hex]').value = c; });
    on('change', '[data-hue]', (el) => this._setPath(el.dataset.ck, ucHue(el.value * 3.6)));
    on('change', '[data-hex]', (el) => { const v = el.value.trim().replace(/^#?/, '#').toUpperCase(); if (ucColor(v, '') === v) this._setPath(el.dataset.ck, v); else el.value = ucColor(this._c[el.dataset.ck], el.dataset.def); });
    on('click', '[data-openrow]', (el) => { const i = Number(el.dataset.openrow); this._open = this._open === i ? -1 : i; this._fold = ''; this._render(); });
    on('change', '[data-mid]', (el) => this._entSet(Number(el.dataset.mid), 'marketplace_id', el.value.trim().replace(/\D/g, ''), false));
    on('change', '[data-name]', (el) => this._entSet(Number(el.dataset.name), 'name', el.value.trim()));
    on('change', '[data-short]', (el) => this._entSet(Number(el.dataset.short), 'short', el.value.trim()));
    on('click', '[data-pick="head"]', (el) => this._setPath('header_icon', el.dataset.v));
    on('change', '[data-pick-text="head"]', (el) => this._setPath('header_icon', el.value.trim()));
    on('click', '[data-pick]:not([data-pick="head"])', (el) => this._entSet(Number(el.dataset.pick), 'icon', el.dataset.v));
    on('change', '[data-pick-text]:not([data-pick-text="head"])', (el) => this._entSet(Number(el.dataset.pickText), 'icon', el.value.trim()));
    on('click', '[data-del]', (el) => { const l = this._entities(); l.splice(Number(el.dataset.del), 1); this._config = { ...this._config, entities: l }; this._open = -1; this._fire(); this._render(); });
    on('click', '[data-new]', () => { const l = [...this._entities(), {}]; this._config = { ...this._config, entities: l }; this._open = l.length - 1; this._fire(); this._render(); });
    on('click', '[data-find]', () => this._findAll());
    on('pointerdown', '.grip', (el, e) => this._drag(el, e));
  }

  // Automatisch gefundene Karten, die noch nicht als eigener Eintrag vorhanden sind
  _autoRest() {
    if (this._config.auto === false) return [];
    const have = this._entities().map((e) => e.entity);
    return ucAuto(this._hass?.states || {}, this._config.owner).filter((id) => !have.includes(id));
  }
  // Automatische Liste als eigene Einträge übernehmen (zum Sortieren, Umbenennen, Symbole ändern)
  _findAll() {
    const add = this._autoRest().map((entity) => ({ entity }));
    if (!add.length) return;
    this._config = { ...this._config, entities: [...this._entities(), ...add] };
    this._fire(); this._render();
  }

  // Verschieben per Griff (wie bei Shutter Plan)
  _drag(grip, ev) {
    ev.preventDefault();
    const row = grip.closest('[data-row]'), list = row.parentElement;
    grip.setPointerCapture(ev.pointerId);
    row.classList.add('drag');
    const move = (e) => {
      const before = [...list.children].find((el) => el !== row && e.clientY < el.getBoundingClientRect().top + el.offsetHeight / 2);
      if (before !== row.nextElementSibling) {
        const rest = [...list.children].filter((el) => el !== row);
        const at = before ? rest.indexOf(before) : rest.length;
        rest.slice(0, at).forEach((el) => list.insertBefore(el, row));
        rest.slice(at).reverse().forEach((el) => list.insertBefore(el, row.nextElementSibling));
      }
    };
    const end = () => {
      grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', end); grip.removeEventListener('pointercancel', end);
      row.classList.remove('drag');
      const old = this._entities();
      this._config = { ...this._config, entities: [...list.children].map((el) => old[Number(el.dataset.row)]) };
      this._open = -1; this._fire(); this._render();
    };
    grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end);
  }

  _fire() {
    // nur Abweichungen von den Vorgaben speichern
    const out = { type: this._config.type || 'custom:update-card' };
    for (const [k, v] of Object.entries(this._config)) {
      if (k === 'type') continue;
      if (k === 'entities') { const l = this._entities().filter((e) => e && e.entity); if (l.length) out[k] = l.map((e) => (Object.keys(e).length === 1 ? e.entity : e)); continue; }
      if (v === '' || v === undefined || v === null) continue;
      if (JSON.stringify(v) === JSON.stringify(UC_DEFAULTS[k])) continue;
      out[k] = v;
    }
    this._last = JSON.stringify(out);
    this.dispatchEvent(new CustomEvent('config-changed', { detail: { config: out }, bubbles: true, composed: true }));
  }
}

if (!customElements.get('update-card')) customElements.define('update-card', UpdateCard);
if (!customElements.get('update-card-editor')) customElements.define('update-card-editor', UpdateCardEditor);
window.customCards = window.customCards || [];
if (!window.customCards.find((c) => c.type === 'update-card')) {
  window.customCards.push({ type: 'update-card', name: 'Update Card', description: 'Updates für Karten und Integrationen: Version, Status, Aktualisieren und Neustart', preview: false });
}
console.info(`%c UPDATE-CARD %c ${UC_VERSION} `, 'background:#5B9BD5;color:#000;font-weight:bold', 'background:#C6E0B4;color:#000');
