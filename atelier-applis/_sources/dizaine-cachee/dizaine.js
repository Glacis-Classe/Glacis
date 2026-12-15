/* =====================================================================
   LA DIZAINE CACHÉE — script de l'appli (maquette)
   © 2026 Franck VARAULT — licence GNU GPL version 3 ou ultérieure (SPDX : GPL-3.0-or-later).
   Idée : une dizaine, c'est dix unités, rangées en barre ou en vrac. L'appli entoure les dizaines cachées dans les cubes
   en vrac, puis les range en barres sous les yeux des élèves : rien n'est fabriqué, la dizaine était déjà là.
   Quatre modes (déclarés au canevas commun, posés dans la barre de menus de Glacis) : Manipuler, Cachée ?, Combien ?,
   Pareil ?. Aucune voix de synthèse : l'adulte lit.
   ===================================================================== */
(() => {
'use strict';
const $ = s => document.querySelector(s);
const CLE = 'applis-classe.dizaine-cachee';
const ICONE_PAQUET = '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="18" rx="1.5"/><path d="M9 7.5h6M9 12h6M9 16.5h6"/></svg>';
const pl = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

/* hasard reproductible : une même graine redonne la même question (Rejouer, redimensionnement) */
function hasard(n) {
  let a = n >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const entre = (r, a, b) => a + Math.floor(r() * (b - a + 1));

/* ---------- géométrie du lasso : enveloppe convexe des cubes entourés ---------- */
function enveloppe(pts) {
  pts = [...new Map(pts.map(p => [p.join(), p])).values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (pts.length < 3) return pts;
  const x = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const bas = [], haut = [];
  for (const p of pts) { while (bas.length > 1 && x(bas[bas.length - 2], bas[bas.length - 1], p) <= 0) bas.pop(); bas.push(p); }
  for (const p of [...pts].reverse()) { while (haut.length > 1 && x(haut[haut.length - 2], haut[haut.length - 1], p) <= 0) haut.pop(); haut.push(p); }
  return bas.slice(0, -1).concat(haut.slice(0, -1));
}
function anneau(cx, cy, R, k = 16) { const t = []; for (let i = 0; i < k; i++) t.push([cx + R * Math.cos(2 * Math.PI * i / k), cy + R * Math.sin(2 * Math.PI * i / k)]); return t; }
function distance(p, poly) {
  const dedans = poly.every((a, i) => { const b = poly[(i + 1) % poly.length]; return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >= 0; });
  if (dedans) return 0;
  let m = 1e9;
  poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1e-9;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)); m = Math.min(m, Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)); });
  return m;
}

/* =====================================================================
   SCÈNE : des cubes posés sur la feuille. Chaque cube garde son élément d'un bout à l'autre ; on change sa PLACE
   (en barre, en vrac, rangé à côté des barres, empilé) et la transition CSS le fait voyager.
   ===================================================================== */
class Scene {
  constructor(hote) {
    this.el = document.createElement('div'); this.el.className = 'calque'; this.el.style.cssText = 'position:absolute;inset:0';
    hote.append(this.el);
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); this.svg.setAttribute('class', 'lasso');
    this.el.append(this.svg);
    this.items = []; this.m = { debut: 0, reserve: 0 }; this.groupes = [];
  }
  dims() {
    const W = this.el.clientWidth, H = this.el.clientHeight, pad = Math.max(10, Math.min(W, H) * .045);
    const s = Math.max(16, Math.min(58, (H - 2 * pad) / 10.6));
    return { W, H, pad, s, gx: s * 1.55 };
  }
  vider() { this.items.forEach(it => it.el.remove()); this.items = []; this.svg.innerHTML = ''; this.groupes = []; }
  cube(it) {
    const e = document.createElement('div'); e.className = 'cube abs'; it.el = e; this.el.insertBefore(e, this.svg); this.items.push(it); return it;
  }
  /* une collection : nb barres (à gauche) et nv cubes en vrac ; les dizaines cachées = paquets de 10 pris de gauche à
     droite, chacun entourable sans toucher un autre cube */
  poser(nb, nv, graine, reserve = 0) {
    this.vider(); this.m = { debut: nb, reserve };
    for (let b = 0; b < nb; b++) for (let i = 0; i < 10; i++) this.cube({ place: 'barre', b, i });
    const { W, H, pad, s, gx } = this.dims();
    const x0 = pad + nb * gx + (nb ? .9 * s : 0), x1 = W * (1 - reserve) - pad, y0 = pad, y1 = H - pad;
    const w = Math.max(s * 4, x1 - x0 - s), h = Math.max(s * 4, y1 - y0 - s), ng = Math.floor(nv / 10);
    let pts = [], groupes = [];
    for (let essai = 0; essai < 600; essai++) {
      const r = hasard(graine * 977 + essai); pts = [];
      for (let t = 0; pts.length < nv && t < 5000; t++) {
        const p = [r() * w, r() * h];
        if (pts.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > s * 1.6)) pts.push(p);
      }
      if (pts.length < nv) continue;
      const ordre = pts.map((p, i) => i).sort((a, b) => pts[a][0] - pts[b][0]);
      groupes = []; for (let g = 0; g < ng; g++) groupes.push(ordre.slice(g * 10, g * 10 + 10));
      const ok = groupes.every(g => {
        const poly = enveloppe(g.flatMap(i => anneau(pts[i][0], pts[i][1], s)));
        const autres = new Set(groupes.filter(h => h !== g).flat());
        return pts.every((p, i) => g.includes(i) || distance(p, poly) >= (autres.has(i) ? s * 2.15 : s * .85));
      });
      if (ok) { this.rot = pts.map(() => r() * 56 - 28); break; }
    }
    const libres = pts.map((p, i) => this.cube({ place: 'libre', fx: p[0] / w, fy: p[1] / h, r: this.rot?.[i] || 0 }));
    this.groupes = groupes.map(g => g.map(i => libres[i]));
    this.instant(); return this;
  }
  get barres() { return this.items.filter(it => it.place === 'barre').reduce((m, it) => Math.max(m, it.b + 1), 0); }
  get libres() { return this.items.filter(it => it.place === 'libre'); }
  position(it, d) {
    const { W, H, pad, s, gx } = d;
    if (it.place === 'barre' || it.place === 'pile' || it.place === 'fantome') {
      const ecart = it.place === 'barre' ? 0 : s * .1;
      return [pad + it.b * gx, H - pad - (it.i + 1) * s - it.i * ecart, 0];
    }
    if (it.place === 'rang') { const col = it.k % 5, lig = Math.floor(it.k / 5); return [pad + it.apres * gx + .9 * s + col * s * 1.25, H - pad - (lig + 1) * s * 1.25, 0]; }
    const x0 = pad + this.m.debut * gx + (this.m.debut ? .9 * s : 0), x1 = W * (1 - this.m.reserve) - pad;
    const w = Math.max(s * 4, x1 - x0 - s), h = Math.max(s * 4, H - 2 * pad - s);
    return [x0 + it.fx * w, pad + it.fy * h, it.r];
  }
  placer() {
    const d = this.dims(); this.el.style.setProperty('--cube', d.s + 'px');
    for (const it of this.items) {
      const [x, y, r] = this.position(it, d);
      it.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${r.toFixed(1)}deg)`;
      const colle = it.place === 'barre';
      it.el.classList.toggle('colle', colle); it.el.classList.toggle('haut', colle && it.i === 9); it.el.classList.toggle('bas', colle && it.i === 0);
      it.el.classList.toggle('fantome', it.place === 'fantome'); it.el.classList.toggle('etiq', colle && it.i === 5);
    }
  }
  instant() { this.el.classList.add('instant'); this.placer(); void this.el.offsetWidth; this.el.classList.remove('instant'); }
  /* lassos autour des groupes donnés (ou effacés) */
  lassos(groupes) {
    const d = this.dims(); this.svg.innerHTML = '';
    for (const g of groupes) {
      const pts = g.flatMap(it => { const [x, y] = this.position(it, d); return anneau(x + d.s / 2, y + d.s / 2, d.s * .95); });
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', 'M' + enveloppe(pts).map(q => q.map(v => v.toFixed(1)).join(' ')).join('L') + 'Z');
      this.svg.append(p); requestAnimationFrame(() => p.classList.add('on'));
    }
  }
  effacerLassos() { this.svg.querySelectorAll('path').forEach(p => p.classList.remove('on')); }
  /* rangement : chaque dizaine cachée devient une barre, les unités isolées se rangent à côté */
  ranger(fantomes = false) {
    const nb = this.m.debut;
    this.groupes.forEach((g, k) => [...g].sort((a, b) => b.fy - a.fy).forEach((it, i) => Object.assign(it, { place: 'barre', b: nb + k, i, delai: i * 45 + k * 260 })));
    const reste = this.libres.sort((a, b) => a.fx - b.fx), apres = nb + this.groupes.length;
    if (fantomes && !this.groupes.length && reste.length < 10) {
      reste.sort((a, b) => b.fy - a.fy).forEach((it, i) => Object.assign(it, { place: 'pile', b: nb, i, delai: i * 45 }));
      for (let i = reste.length; i < 10; i++) {
        const f = this.cube({ place: 'fantome', b: nb, i }); f.el.style.opacity = '0';
        this.placerUn(f); setTimeout(() => { f.el.style.transition = 'opacity .4s'; f.el.style.opacity = '1'; }, 700 + i * 60);
      }
    } else reste.forEach((it, k) => Object.assign(it, { place: 'rang', k, apres, delai: 200 + k * 35 }));
    this.items.forEach(it => { it.el.style.transitionDelay = (it.delai || 0) + 'ms'; });
    this.placer();
    setTimeout(() => this.items.forEach(it => { it.el.style.transitionDelay = ''; it.delai = 0; }), 1800);
  }
  placerUn(it) { const d = this.dims(); const [x, y, r] = this.position(it, d); it.el.style.transform = `translate(${x}px,${y}px) rotate(${r}deg)`; it.el.classList.toggle('fantome', it.place === 'fantome'); }
  /* une place libre pour un cube qui arrive en vrac (le plus loin des autres) */
  placeLibre(r) {
    const d = this.dims(), autres = this.libres.map(it => this.position(it, d));
    let mieux = null, dm = -1;
    for (let t = 0; t < 120; t++) {
      const c = { place: 'libre', fx: r(), fy: r(), r: r() * 56 - 28 }, [x, y] = this.position(c, d);
      const m = autres.reduce((v, q) => Math.min(v, Math.hypot(q[0] - x, q[1] - y)), 1e9);
      if (m > dm) { dm = m; mieux = c; } if (m > d.s * 2) break;
    }
    return mieux;
  }
}

/* =====================================================================
   ÉTAT, RÉGLAGES (gardés par le pont dans Glacis, sinon dans le navigateur)
   ===================================================================== */
const S = { mode: 'cachee', max: 59, rangement: 'vrac', serie: 8, ecrire: false, materiel: 'cubes', flash: false };
Object.assign(S, { q: null, revele: false, enCours: false, choix: null, liste: [], idx: 0, graine: 1, scenes: [] });
const Donnees = {
  pont: false,
  async demarrer() { this.pont = !!(window.MaClasse && await MaClasse.pret.catch(() => false)); },
  async lire() {
    if (this.pont) return await MaClasse.lireJSON('reglages.json', {}).catch(() => ({})) || {};
    try { return JSON.parse(localStorage.getItem(CLE) || '{}'); } catch (e) { return {}; }
  },
  ecrire(v) {
    if (this.pont) return MaClasse.ecrireJSON('reglages.json', v).catch(e => console.warn('réglages', e));
    try { localStorage.setItem(CLE, JSON.stringify(v)); } catch (e) { /* page ouverte dans un cadre protégé : rien à garder */ }
  },
};
function sauver() { const { mode, max, rangement, serie, ecrire, materiel, flash } = S; Donnees.ecrire({ mode, max, rangement, serie, ecrire, materiel, flash }); }

/* ---------- questions ---------- */
function question(mode, graine) {
  const r = hasard(graine), maxB = Math.floor(S.max / 10) - 1;
  const nbAuHasard = () => S.rangement === 'vrac' ? 0 : entre(r, 1, Math.max(1, Math.min(4, maxB)));
  if (mode === 'cachee') {
    const nb = nbAuHasard(), oui = r() < .55;
    let nv = oui ? entre(r, 10, Math.min(S.max <= 20 ? 20 : 26, S.max - nb * 10)) : entre(r, 5, 9);
    return { nb, nv, juste: nv >= 10 ? 'oui' : 'non' };
  }
  if (mode === 'combien') {
    const nb = S.rangement === 'vrac' ? 0 : entre(r, 0, Math.max(0, Math.min(4, maxB)));
    const nv = Math.min(S.max - nb * 10, r() < .75 ? entre(r, 10, S.max <= 20 ? 20 : 24) : entre(r, 3, 9));
    return { nb, nv };
  }
  /* pareil : souvent la même quantité rangée autrement (une dizaine en barre d'un côté, cachée de l'autre) */
  const nbG = Math.max(1, Math.min(3, maxB)), a = { nb: entre(r, 1, nbG), nv: entre(r, 2, 9) };
  const meme = r() < .6, b = { nb: a.nb - 1, nv: a.nv + 10 };
  if (!meme) b.nv += r() < .5 ? -1 : 1;
  return r() < .5 ? { g: a, d: b, juste: meme ? 'pareil' : 'diff' } : { g: b, d: a, juste: meme ? 'pareil' : 'diff' };
}

/* ---------- options du mode (ligne d'options du canevas) ---------- */
function seg(id, v, choix) { return `<span class="cvSeg" id="${id}">${choix.map(([k, t]) => `<button type="button" data-v="${k}" aria-pressed="${String(k) === String(v)}"${String(k) === String(v) ? ' class="on"' : ''}>${t}</button>`).join('')}</span>`; }
function majOptions() {
  const o = $('#opts'), dr = $('#droite');
  if (S.mode === 'manipuler') {
    o.innerHTML = `<span class="cvG"><span class="cvNom">Ajouter</span><button type="button" class="cvBtn" id="plusCube">+ 1 cube</button><button type="button" class="cvBtn" id="plusBarre">+ 1 barre</button></span>
      <span class="cvG"><span class="cvNom">Ranger</span><button type="button" class="cvBtn" id="melanger">Mélanger</button><button type="button" class="cvBtn" id="vider">Vider</button></span>
      <span class="cvG"><span class="cvNom">Barres</span>${seg('segMat', S.materiel, [['cubes', 'cubes'], ['sachets', 'sachets']])}</span>
      <label class="cvPast" title="Montre « J'écris » et le nombre sous la feuille"><input type="checkbox" id="pEcrire"${S.ecrire ? ' checked' : ''}>J'écris</label>`;
    dr.innerHTML = `<button type="button" class="cvBtn" id="auHasard" title="Une collection au hasard"><svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3.5"/><circle cx="9" cy="9" r="1.2"/><circle cx="15" cy="15" r="1.2"/><circle cx="15" cy="9" r="1.2"/><circle cx="9" cy="15" r="1.2"/></svg>Au hasard</button>`;
    $('#plusCube').onclick = () => Manip.ajouterCube(); $('#plusBarre').onclick = () => Manip.ajouterBarre();
    $('#melanger').onclick = () => Manip.melanger(); $('#vider').onclick = () => Manip.vider();
    $('#pEcrire').onchange = e => { S.ecrire = e.target.checked; sauver(); Manip.compter(); };
    $('#auHasard').onclick = () => Manip.auHasard();
  } else {
    o.innerHTML = `<span class="cvG"><span class="cvNom">Jusqu'à</span>${seg('segMax', S.max, [[20, '20'], [59, '59'], [99, '99']])}</span>
      <span class="cvG" id="grpRang"><span class="cvNom">Cubes</span>${seg('segRang', S.rangement, [['vrac', 'en vrac'], ['barres', 'avec barres']])}</span>
      <span class="cvG"><span class="cvNom">Barres</span>${seg('segMat', S.materiel, [['cubes', 'cubes'], ['sachets', 'sachets']])}</span>
      <label class="cvPast" title="La collection s'efface après deux secondes : on n'a pas le temps de compter un par un"><input type="checkbox" id="pFlash"${S.flash ? ' checked' : ''}>Flash</label>`;
    dr.innerHTML = '<div class="serie" id="serie"></div>';
    o.querySelectorAll('#segMax button').forEach(b => b.onclick = () => { S.max = +b.dataset.v; sauver(); nouvelleSerie(); });
    o.querySelectorAll('#segRang button').forEach(b => b.onclick = () => { S.rangement = b.dataset.v; sauver(); nouvelleSerie(); });
    $('#grpRang').hidden = S.mode === 'pareil';
    $('#pFlash').onchange = e => { S.flash = e.target.checked; sauver(); afficher(); };
    majSerie();
  }
  o.querySelectorAll('#segMat button').forEach(b => b.onclick = () => { S.materiel = b.dataset.v; sauver(); $('#scene').classList.toggle('sachets', S.materiel === 'sachets'); o.querySelectorAll('#segMat button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); Canevas.glisser(); });
  Canevas.glisser();
}
function majSerie() {
  const el = $('#serie'); if (!el) return;
  el.title = `Série de ${S.serie} questions`;
  el.innerHTML = S.liste.map((e, i) => `<i class="${e || ''}${i === S.idx ? ' cur' : ''}"></i>`).join('');
}

/* ---------- consigne, choix, message ---------- */
const CONSIGNES = {
  manipuler: ['Où sont les dizaines ?', 'Touche une barre pour l\'ouvrir. « Grouper » cherche dix cubes en vrac et les range en barre.'],
  cachee: ['Y a-t-il une dizaine cachée ?', 'Dix cubes, rangés en barre ou en vrac, c\'est toujours une dizaine.'],
  combien: ['Combien de dizaines ? Combien d\'unités ?', 'Cherche les dizaines cachées, puis écris le nombre sur l\'ardoise.'],
  pareil: ['Pareil ou pas pareil ?', 'Les deux côtés ont-ils autant de cubes ?'],
};
const PIC = {
  oui: '<svg class="pic" viewBox="0 0 58 44"><path d="M10 14c6-10 30-11 38-3 7 8 4 22-4 27-9 5-26 5-32-2-5-6-6-15-2-22z" fill="#fdf1d6" stroke="#d9891a" stroke-width="2.4" stroke-dasharray="5 3.5"/><rect x="18" y="14" width="8" height="8" rx="2" fill="#4b7be0"/><rect x="31" y="12" width="8" height="8" rx="2" fill="#4b7be0"/><rect x="24" y="25" width="8" height="8" rx="2" fill="#4b7be0"/><rect x="37" y="25" width="8" height="8" rx="2" fill="#4b7be0"/></svg>',
  non: '<svg class="pic" viewBox="0 0 58 44"><rect x="10" y="20" width="8" height="8" rx="2" fill="#4b7be0"/><rect x="24" y="11" width="8" height="8" rx="2" fill="#4b7be0"/><rect x="36" y="24" width="8" height="8" rx="2" fill="#4b7be0"/><path d="M42 6l10 10M52 6 42 16" stroke="#e0604f" stroke-width="3" stroke-linecap="round"/></svg>',
  pareil: '<svg class="pic" viewBox="0 0 58 44"><path d="M14 17h30M14 27h30" stroke="#2f4fa8" stroke-width="4.5" stroke-linecap="round"/></svg>',
  diff: '<svg class="pic" viewBox="0 0 58 44"><path d="M14 17h30M14 27h30" stroke="#2f4fa8" stroke-width="4.5" stroke-linecap="round"/><path d="M36 7 22 37" stroke="#e0604f" stroke-width="4" stroke-linecap="round"/></svg>',
  ardoise: '<svg class="pic" viewBox="0 0 58 44"><rect x="5" y="5" width="48" height="34" rx="4" fill="#fff" stroke="#8a6a4a" stroke-width="3"/><text x="29" y="27" text-anchor="middle" font-size="13" font-weight="700" fill="#2f4fa8">… d … u</text></svg>',
};
function choixDefs() {
  if (S.mode === 'cachee') return [{ v: 'oui', lib: 'Oui', geste: 'pouce en haut' }, { v: 'non', lib: 'Non', geste: 'pouce en bas' }];
  if (S.mode === 'pareil') return [{ v: 'pareil', lib: 'Pareil', geste: 'pouce en haut' }, { v: 'diff', lib: 'Pas pareil', geste: 'pouce en bas' }];
  if (S.mode === 'combien') return [{ v: 'ardoise', lib: 'Sur l\'ardoise', geste: 'dizaines, unités, nombre', info: true }];
  return [];
}
const COCHE = '<span class="badge"><svg class="v" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7"/></svg><svg class="x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></span>';
function dessinerChoix() {
  const defs = choixDefs(), c = $('#choix');
  c.className = S.mode === 'manipuler' ? 'compte' : ''; c.style.setProperty('--n', defs.length || 1);
  if (S.mode === 'manipuler') {
    c.innerHTML = `<div class="carteC"><span class="t">Je vois</span><span class="v" id="jeVois"></span></div>
      <div class="carteC${S.ecrire ? '' : ' masque'}" id="carteEcris"><span class="t">J'écris</span><span class="v" id="jEcris"></span></div>`;
    return;
  }
  c.innerHTML = defs.map((d, k) => `<button type="button" class="choix" data-v="${d.v}"${d.info ? ' disabled' : ''}>${d.info ? '' : `<span class="k">${k + 1}</span>`}${PIC[d.v]}<span class="lib">${d.lib}</span><span class="geste">${d.geste}</span>${COCHE}</button>`).join('');
  c.querySelectorAll('.choix:not(:disabled)').forEach(b => b.onclick = () => choisir(b.dataset.v));
}
function message(l1, l2 = '') { $('#msg').innerHTML = `<div class="l1">${l1}</div>${l2 ? `<div class="l2">${l2}</div>` : ''}`; }
function boutons() {
  const m = S.mode === 'manipuler';
  $('#btnVoir').hidden = m || S.revele; $('#btnSuivant').hidden = m || !S.revele; $('#btnRejouer').hidden = m || !S.revele;
  $('#btnGrouper').hidden = !m;
}

/* ---------- une question ---------- */
function nouvelleSerie() { S.liste = Array(S.serie).fill(''); S.idx = 0; S.graine = Math.floor(Math.random() * 1e6); afficher(); }
function afficher(force) {
  const [q, sq] = CONSIGNES[S.mode]; $('#q').textContent = q; $('#sq').textContent = sq;
  S.revele = false; S.choix = null; majOptions(); dessinerChoix(); boutons();
  const hote = $('#scene'); hote.innerHTML = ''; hote.classList.toggle('manip', S.mode === 'manipuler'); hote.classList.toggle('sachets', S.materiel === 'sachets'); hote.classList.remove('eteint'); clearTimeout(S.minFlash); S.scenes = [];
  if (S.mode === 'manipuler') { Manip.monter(hote); return; }
  S.q = force || question(S.mode, S.graine + S.idx * 101);
  if (S.mode === 'pareil') {
    hote.innerHTML = '<div class="duo"><div class="moitie" id="mg"><span class="tot" id="tg"></span></div><div class="moitie" id="md"><span class="tot" id="td"></span></div></div>';
    S.scenes = [new Scene($('#mg')).poser(S.q.g.nb, S.q.g.nv, S.graine + S.idx * 7), new Scene($('#md')).poser(S.q.d.nb, S.q.d.nv, S.graine + S.idx * 13)];
  } else {
    const res = S.mode === 'combien' ? .25 : 0;
    S.scenes = [new Scene(hote).poser(S.q.nb, S.q.nv, S.graine + S.idx * 7, res)];
    if (S.mode === 'combien') {
      hote.insertAdjacentHTML('beforeend', `<div class="ecr" id="ecr"><span class="t">Je vois</span><span class="du"><span class="trou">…</span> d <span class="trou">…</span> u</span>
        <span class="cache"></span><span class="t">J'écris</span><span class="du"><span class="trou">…</span> d <span class="trou">…</span> u</span><span class="nombre trou">?</span></div>`);
    }
  }
  if (S.flash) S.minFlash = setTimeout(() => { if (!S.revele) hote.classList.add('eteint'); }, 2000);
  message(S.mode === 'combien' ? 'Écris ta réponse sur l\'ardoise, puis regarde !' : 'Choisis, puis regarde !', '<span class="discret">Espace : voir · 1, 2 : choisir · Entrée : suivant</span>');
  majSerie();
}
function choisir(v) {
  if (S.revele || S.mode === 'combien') return;
  S.choix = v; document.querySelectorAll('.choix').forEach(b => b.classList.toggle('choisi', b.dataset.v === v));
}
function reveler() {
  if (S.revele || S.mode === 'manipuler') return;
  S.revele = true; S.enCours = true; boutons(); clearTimeout(S.minFlash);
  const q = S.q, eteint = $('#scene').classList.contains('eteint'); $('#scene').classList.remove('eteint');
  setTimeout(() => S.scenes.forEach(sc => sc.lassos(sc.groupes)), eteint ? 500 : 0);
  setTimeout(() => { S.scenes.forEach(sc => { sc.effacerLassos(); sc.ranger(S.mode === 'cachee'); }); }, eteint ? 1600 : 1100);
  setTimeout(() => { S.enCours = false; }, eteint ? 3100 : 2600);
  if (S.mode !== 'combien') {
    const juste = q.juste;
    document.querySelectorAll('.choix').forEach(b => { b.disabled = true; if (b.dataset.v === juste) b.classList.add('juste'); else if (b.dataset.v === S.choix) b.classList.add('faux'); });
    S.liste[S.idx] = !S.choix ? 'v' : S.choix === juste ? 'j' : 'f';
  } else S.liste[S.idx] = 'v';
  majSerie();
  if (S.mode === 'cachee') {
    const g = Math.floor(q.nv / 10), u = q.nv % 10, N = q.nb * 10 + q.nv;
    if (g) message(`Oui : dans les ${q.nv} cubes en vrac, il y a ${g > 1 ? g + ' dizaines cachées' : 'une dizaine cachée'}.`,
      `<b>Je vois</b> ${q.nb ? pl(q.nb, 'barre') + ' et ' : ''}${q.nv} cubes en vrac · <b>J'écris</b> ${N / 10 | 0} d ${u} u, c'est ${N}`);
    else message(`Non : ${q.nv} unités isolées. Il en manque ${10 - q.nv} pour faire une dizaine.`, q.nb ? `<b>J'écris</b> ${q.nb} d ${q.nv} u, c'est ${N}` : '');
  } else if (S.mode === 'combien') {
    const g = Math.floor(q.nv / 10), N = q.nb * 10 + q.nv, D = N / 10 | 0, U = N % 10;
    setTimeout(() => {
      const e = $('#ecr'); if (!e) return; e.classList.add('vu');
      e.innerHTML = `<span class="t">Je vois</span><span class="du apparait"><span class="d">${q.nb} d</span> <span class="u">${q.nv} u</span></span>
        <span class="cache apparait">${g ? (g > 1 ? g + ' dizaines cachées' : '1 dizaine cachée') : 'pas de dizaine cachée'}</span>
        <span class="t">J'écris</span><span class="du apparait" style="animation-delay:.9s"><span class="d">${D} d</span> <span class="u">${U} u</span></span>
        <span class="nombre apparait" style="animation-delay:1.4s">${N}</span>`;
    }, 900);
    message(`${pl(D, 'dizaine')} et ${pl(U, 'unité')} : ${N}.`, g ? `Dans les ${q.nv} unités, il y avait ${g > 1 ? g + ' dizaines cachées' : 'une dizaine cachée'}.` : 'Moins de dix cubes en vrac : pas de dizaine cachée.');
  } else {
    const a = q.g.nb * 10 + q.g.nv, b = q.d.nb * 10 + q.d.nv;
    setTimeout(() => { $('#tg').textContent = a; $('#td').textContent = b; $('#tg').classList.add('on'); $('#td').classList.add('on'); }, 2000);
    message(a === b ? `Pareil : ${a} et ${b}. Une dizaine est rangée d'un côté, cachée de l'autre.` : `Pas pareil : ${a} et ${b}.`, a === b ? '' : 'Une fois les dizaines cachées rangées, on voit la différence.');
  }
}
function rejouer() {
  if (!S.revele || S.enCours) return;
  const c = S.choix, e = S.liste[S.idx];
  afficher(); if (c) choisir(c); reveler(); S.liste[S.idx] = e; majSerie();
}
function suivant() {
  if (!S.revele || S.enCours) return;
  if (S.idx < S.serie - 1) { S.idx++; afficher(); return; }
  const j = S.liste.filter(e => e === 'j').length;
  message(`Série finie !`, S.mode === 'combien' ? 'Une nouvelle série commence.' : `${j} bonne${j > 1 ? 's' : ''} réponse${j > 1 ? 's' : ''} sur ${S.liste.filter(e => e !== 'v').length || S.serie}. Une nouvelle série commence.`);
  setTimeout(nouvelleSerie, 1600);
}

/* =====================================================================
   MANIPULER : l'adulte (ou un élève au tableau) groupe, ouvre, ajoute
   ===================================================================== */
const Manip = {
  sc: null, r: hasard(Math.floor(Math.random() * 1e6)),
  monter(hote) {
    this.sc = new Scene(hote); this.sc.poser(2, 14, Math.floor(Math.random() * 1e6)); this.ecouter(); this.compter();
    message('Touche une barre pour l\'ouvrir : les dix cubes partent en vrac, la dizaine reste là.', '<span class="discret">Espace : grouper · « J\'écris » montre l\'écriture et le nombre</span>');
  },
  ecouter() { this.sc.el.onclick = e => { const it = this.sc.items.find(x => x.el === e.target); if (it && it.place === 'barre') this.ouvrir(it.b); }; },
  compter() {
    const nb = this.sc.barres, nv = this.sc.libres.length, N = nb * 10 + nv;
    const v = $('#jeVois'), j = $('#jEcris'); if (!v) return;
    v.innerHTML = [nb ? pl(nb, 'barre') : '', nv ? pl(nv, 'cube') + ' en vrac' : ''].filter(Boolean).join(' et ') || 'rien';
    j.innerHTML = `${N / 10 | 0} d ${N % 10} u<span class="nb">${N}</span>`;
    $('#carteEcris').classList.toggle('masque', !S.ecrire);
  },
  total() { return this.sc.barres * 10 + this.sc.libres.length; },
  grouper() {
    const sc = this.sc, lib = sc.libres;
    if (lib.length < 10) {
      lib.forEach(it => { it.el.classList.remove('refus'); void it.el.offsetWidth; it.el.classList.add('refus'); });
      message(lib.length ? `${pl(lib.length, 'cube')} en vrac : pas de dizaine cachée. Il en manque ${10 - lib.length}.` : 'Plus aucun cube en vrac : toutes les dizaines sont rangées.');
      return;
    }
    const g = [...lib].sort((a, b) => a.fx - b.fx).slice(0, 10);
    sc.lassos([g]);
    message('Voici dix cubes en vrac : c\'est une dizaine cachée.', 'On les range en barre : rien ne change, la dizaine était déjà là.');
    setTimeout(() => {
      sc.effacerLassos();
      const b = sc.barres;
      [...g].sort((a, c) => c.fy - a.fy).forEach((it, i) => Object.assign(it, { place: 'barre', b, i, delai: i * 45 }));
      sc.m.debut = b + 1;
      sc.items.forEach(it => { it.el.style.transitionDelay = (it.delai || 0) + 'ms'; }); sc.placer();
      setTimeout(() => sc.items.forEach(it => { it.el.style.transitionDelay = ''; it.delai = 0; }), 1300);
      this.compter();
    }, 900);
  },
  ouvrir(b) {
    const sc = this.sc;
    sc.items.filter(it => it.place === 'barre' && it.b === b).forEach(it => Object.assign(it, sc.placeLibre(this.r), { place: 'libre' }));
    sc.items.filter(it => it.place === 'barre' && it.b > b).forEach(it => { it.b--; });
    sc.m.debut = sc.barres;
    sc.items.forEach((it, k) => { it.el.style.transitionDelay = it.place === 'libre' ? (k % 10) * 25 + 'ms' : ''; }); sc.placer();
    message('La barre est ouverte : dix cubes en vrac.', 'C\'est toujours une dizaine : elle est seulement cachée.');
    this.compter();
  },
  ajouterCube() {
    if (this.total() >= 99) return;
    const it = this.sc.cube(Object.assign(this.sc.placeLibre(this.r), { place: 'libre' }));
    it.el.style.opacity = '0'; this.sc.placerUn(it); requestAnimationFrame(() => { it.el.style.transition = 'opacity .3s'; it.el.style.opacity = '1'; setTimeout(() => { it.el.style.transition = ''; }, 350); });
    this.compter();
  },
  ajouterBarre() {
    if (this.total() > 89) return;
    const b = this.sc.barres;
    for (let i = 0; i < 10; i++) { const it = this.sc.cube({ place: 'barre', b, i }); this.sc.placerUn(it); it.el.classList.add('colle'); }
    this.sc.m.debut = b + 1; this.sc.placer(); this.compter();
  },
  melanger() { this.sc.libres.forEach(it => Object.assign(it, this.sc.placeLibre(this.r), { place: 'libre' })); this.sc.placer(); },
  vider() { this.sc.vider(); this.sc.m.debut = 0; this.compter(); message('La feuille est vide.', 'Ajoute des cubes ou des barres.'); },
  auHasard() { const nb = entre(this.r, 0, 3), nv = entre(this.r, 8, 24); this.sc.poser(nb, nv, Math.floor(this.r() * 1e6)); this.ecouter(); this.compter(); },
};

/* ---------- commandes ---------- */
$('#btnVoir').addEventListener('click', () => reveler());
$('#btnSuivant').addEventListener('click', suivant);
$('#btnRejouer').addEventListener('click', rejouer);
$('#btnGrouper').addEventListener('click', () => Manip.grouper());
function ouvrirReglages(pos) {
  Canevas.panneau(`<h3>Réglages</h3>
    <div class="cvLig"><span class="cvNom">Questions par série</span>${seg('segSerie', S.serie, [[6, '6'], [8, '8'], [10, '10']])}</div>
    <p class="cvNote">Les réglages sont gardés dans le dossier de la classe.</p>`, pos);
  document.querySelectorAll('#segSerie button').forEach(b => b.onclick = () => { S.serie = +b.dataset.v; sauver(); document.querySelectorAll('#segSerie button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); Canevas.glisser(); if (S.mode !== 'manipuler') nouvelleSerie(); });
}
function ouvrirAide(pos) {
  Canevas.panneau(`<h3>La dizaine cachée</h3>
    <p><b>Manipuler</b> : on ouvre une barre (elle part en vrac), on groupe dix cubes en vrac (ils se rangent en barre). La dizaine reste une dizaine.</p>
    <p><b>Cachée ?</b> : y a-t-il une dizaine dans les cubes en vrac ? On répond au pouce, puis on regarde.</p>
    <p><b>Combien ?</b> : on écrit sur l'ardoise les dizaines, les unités, puis le nombre.</p>
    <p><b>Pareil ?</b> : une barre d'un côté, dix cubes en vrac de l'autre : est-ce autant ?</p>
    <p class="cvNote">Touches : 1 et 2 pour choisir · Espace pour voir (ou grouper) · Entrée pour la question suivante · R pour revoir le rangement.</p>`, pos);
}
document.addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('input,textarea')) return;
  if (e.key === ' ') { e.preventDefault(); if (S.mode === 'manipuler') Manip.grouper(); else if (!S.revele) reveler(); return; }
  if (e.key === 'Enter' || e.key === 'ArrowRight') { if (S.revele && !S.enCours) { e.preventDefault(); suivant(); } return; }
  if (e.key === 'r' || e.key === 'R') { rejouer(); return; }
  const n = parseInt(e.key, 10); if (n >= 1) { const d = choixDefs()[n - 1]; if (d && !d.info) choisir(d.v); }
});
let minuteur = null;
addEventListener('resize', () => { clearTimeout(minuteur); minuteur = setTimeout(() => { S.scenes.forEach(sc => sc.instant()); if (Manip.sc && S.mode === 'manipuler') Manip.sc.instant(); }, 160); });

/* ---------- démarrage ---------- */
(async () => {
  await Donnees.demarrer();
  const r = await Donnees.lire();
  if (['manipuler', 'cachee', 'combien', 'pareil'].includes(r.mode)) S.mode = r.mode;
  if ([20, 59, 99].includes(r.max)) S.max = r.max;
  if (['vrac', 'barres'].includes(r.rangement)) S.rangement = r.rangement;
  if ([6, 8, 10].includes(r.serie)) S.serie = r.serie;
  if (typeof r.ecrire === 'boolean') S.ecrire = r.ecrire;
  if (['cubes', 'sachets'].includes(r.materiel)) S.materiel = r.materiel;
  if (typeof r.flash === 'boolean') S.flash = r.flash;
  await Canevas.monter({
    nom: 'La dizaine cachée', icone: document.getElementById('iconeDizaine')?.innerHTML || '',
    modes: [{ id: 'manipuler', nom: 'Manipuler', icone: 'main' }, { id: 'cachee', nom: 'Cachée ?', icone: 'mystere' },
      { id: 'combien', nom: 'Combien ?', icone: 'ardoise' }, { id: 'pareil', nom: 'Pareil ?', icone: 'comparer' }],
    mode: S.mode,
    surMode: id => { if (id !== S.mode) { S.mode = id; sauver(); nouvelleSerie(); } },
    reglages: { libelle: 'Réglages', ouvrir: ouvrirReglages },
    aide: { libelle: 'Aide', ouvrir: ouvrirAide },
  });
  nouvelleSerie();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { majOptions(); });
})();
window.__dizaine = S; // pour les essais (tests/essai.py) : état, et une question posée à la main
window.__poser = q => afficher(q);
})();
