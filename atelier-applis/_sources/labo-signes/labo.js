/* =====================================================================
   LABO DES SIGNES : comprendre ce que font les signes +, −, « fois » et =
   (prédire, voir avec des tours de cubes, expliquer). Trois activités :
   Prédis, Signe mystère, La balance. Aucune voix de synthèse.
   © 2026 Franck VARAULT — licence GNU GPL version 3 ou ultérieure
   (SPDX : GPL-3.0-or-later).
   ===================================================================== */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const REDUIT = matchMedia('(prefers-reduced-motion: reduce)').matches;
const CLE = 'glacis-labo-signes';
const TH_MAX = 9 * Math.PI / 180;      // inclinaison maximale de la balance
const TH_CUBE = 4 * Math.PI / 180;     // inclinaison par cube d'écart
const SERIE = 8;

/* ---------- état ---------- */
const S = { act: 'predis', signe: '+', max: 10, vue: 'cubes', pieges: false, niveau: 'CP' };
Object.assign(S, { item: null, revele: false, enCours: false, choix: null, rateV: null, serie: [], idx: 0, jeton: 0, D: null, geo: null, msgTemp: '', rejeu: false });
/* réglages : dans « Applis/labo-signes/donnees/reglages.json » quand l'appli tourne dans Glacis (le pont), sinon dans le
   navigateur, pour que la page marche aussi ouverte seule */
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
function sauver() { const { act, signe, max, vue, pieges, niveau } = S; Donnees.ecrire({ act, signe, max, vue, pieges, niveau }); }

/* ---------- outils ---------- */
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const som = t => t.reduce((x, y) => x + y, 0);
const vivant = j => j === S.jeton;
const wait = ms => new Promise(r => setTimeout(r, REDUIT ? 0 : ms));
function elt(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
function cubes(tour, n, cls) { for (let i = 0; i < n; i++) tour.append(elt('div', 'cube ' + cls)); }
const GLYPHE = s => s === '-' ? '−' : s === 'x' ? (S.niveau === 'CE1' ? '×' : 'fois') : s;
const TEINTE = s => ({ '+': 'plus', '-': 'moins', 'x': 'fois', '=': 'egal', '?': 'myst' }[s]);

/* ---------- questions ---------- */
function genPredis() {
  const s = S.signe === 'tout' ? pick(['+', '-', 'x']) : S.signe, M = S.max, p = S.pieges && Math.random() < .35;
  if (s === '+') { if (p) return { s, a: rnd(1, M), b: 0 }; const a = rnd(1, M - 1); return { s, a, b: rnd(1, M - a) }; }
  if (s === '-') {
    if (p) {
      const k = pick(['zero', 'tout', 'imp', 'imp']);
      if (k === 'zero') return { s, a: rnd(1, M), b: 0 };
      if (k === 'tout') { const a = rnd(1, M); return { s, a, b: a }; }
      const a = rnd(1, M - 1); return { s, a, b: rnd(a + 1, Math.min(M, a + 4)) };
    }
    const a = rnd(2, M); return { s, a, b: rnd(1, a - 1) };
  }
  // Jamais de tour d'un seul cube : « 3 fois 1 » serait à la fois plus grand que la tour (1 → 3)
  // et pareil que 3 (× 1 ne change rien). Le seul « pareil » de fois est « 1 fois la tour ».
  if (p) { if (S.niveau === 'CE1' && Math.random() < .4) return { s, a: 0, b: rnd(2, Math.min(4, M)) }; return { s, a: 1, b: rnd(2, Math.min(5, M)) }; }
  const lim = Math.max(M, 6); // en « jusqu'à 5 », on va jusqu'à 6 pour avoir 2 fois 3 et 3 fois 2
  const o = []; for (let n = 2; n <= 5; n++) for (let g = 2; g <= 5; g++) if (n * g <= lim) o.push([n, g]);
  const [n, g] = pick(o); return { s, a: n, b: g };
}
function genMystere() {
  const M = S.max;
  if (S.pieges && Math.random() < .2) return { s: '?0', a: rnd(1, M), b: 0 };
  const s = pick(['+', '-']);
  if (s === '+') { const a = rnd(1, M - 1); return { s, a, b: rnd(1, M - a) }; }
  const a = rnd(2, M); return { s, a, b: rnd(1, a - 1) };
}
function decomposer(t, sauf) { // t en deux termes non nuls, différente de « sauf »
  for (let k = 0; k < 20; k++) { const a = rnd(1, t - 1); if (!sauf || (a !== sauf[0] && a !== sauf[1])) return [a, t - a]; }
  const a = rnd(1, t - 1); return [a, t - a];
}
function genBalance() {
  const M = S.max, vrai = Math.random() < .5;
  const types = vrai ? ['ab=n', 'n=ab', 'ab=cd'].concat(S.pieges ? ['ab=ba', 'n=ab'] : [])
                     : ['ab≠n', 'ab≠cd', 'n≠ab'].concat(S.pieges ? ['chaine', 'chaine'] : []);
  const t = pick(types), T = rnd(Math.min(3, M), M);
  const voisin = x => { const v = x + pick([-1, 1, -2, 2]); return v >= 1 && v <= M && v !== x ? v : (x < M ? x + 1 : x - 1); };
  switch (t) {
    case 'ab=n': return { g: decomposer(T), d: [T] };
    case 'n=ab': return { g: [T], d: decomposer(T), resGauche: true };
    case 'ab=cd': { const g = decomposer(Math.max(T, 3)); return { g, d: decomposer(Math.max(T, 3), g) }; }
    case 'ab=ba': { let g = decomposer(T); if (g[0] === g[1]) g = decomposer(T); return { g, d: [g[1], g[0]] }; }
    case 'ab≠n': return { g: decomposer(T), d: [voisin(T)] };
    case 'n≠ab': { const v = Math.max(2, voisin(T)); return { g: [T], d: decomposer(v) }; }
    case 'ab≠cd': { const v = Math.max(2, voisin(T)); return { g: decomposer(Math.max(T, 2)), d: decomposer(v) }; }
    case 'chaine': { const s0 = rnd(2, Math.max(2, M - 1)), c = rnd(1, Math.max(1, M - s0)); return { g: decomposer(s0), d: [s0, c], chaine: true }; }
  }
}
function nouvelItem() {
  let it, k = 0;
  do { it = S.act === 'predis' ? genPredis() : S.act === 'mystere' ? genMystere() : genBalance(); k++; }
  while (k < 12 && S.item && JSON.stringify(it) === JSON.stringify(S.item));
  return it;
}
function sEff() { const it = S.item; return S.act === 'mystere' ? (it.s === '?0' ? (S.choix || '+') : it.s) : it.s; }
function resultat(it, s = it.s) { return s === '+' ? it.a + it.b : s === '-' ? it.a - it.b : s === 'x' ? it.a * it.b : it.a; }
function attendu(it) { if (it.s === '-' && it.b > it.a) return 'impossible'; const r = resultat(it), ref = it.s === 'x' ? it.b : it.a; return r > ref ? 'grand' : r < ref ? 'petit' : 'pareil'; }
function estBon(v) {
  const it = S.item;
  if (S.act === 'predis') return v === attendu(it);
  if (S.act === 'mystere') return it.s === '?0' ? true : v === it.s;
  return v === (som(it.g) === som(it.d) ? 'oui' : 'non');
}

/* ---------- pictogrammes des choix ---------- */
function pictoTour(n, extra) {
  let s = '<svg class="pc" viewBox="0 0 64 48" aria-hidden="true"><line x1="3" y1="45.5" x2="61" y2="45.5" class="sol"/>';
  for (let i = 0; i < 2; i++) s += `<rect x="8" y="${36 - 9 * i}" width="12" height="8" rx="2" class="fant"/>`;
  s += '<line x1="4" y1="26.5" x2="48" y2="26.5" class="rep"/>';
  for (let i = 0; i < n; i++) s += `<rect x="30" y="${36 - 9 * i}" width="12" height="8" rx="2" class="plein"/>`;
  return s + extra + '</svg>';
}
const PICTO = {
  grand: pictoTour(4, '<path d="M54 31V11M48.5 16.5 54 11l5.5 5.5" class="fl"/>'),
  petit: pictoTour(1, '<path d="M54 13v20M48.5 27.5 54 33l5.5-5.5" class="fl"/>'),
  pareil: pictoTour(2, '<path d="M49 22h10M49 30h10" class="fl"/>'),
  impossible: pictoTour(0, '<path d="M29 23l14 14M43 23 29 37" class="fl rouge"/>'),
  oui: '<svg class="pc" viewBox="0 0 64 48" aria-hidden="true"><path d="M32 28 25.5 44h13z" class="bp"/><rect x="5" y="25" width="54" height="4" rx="2" class="bb"/><rect x="8" y="14" width="11" height="10" rx="2" class="plein"/><rect x="45" y="14" width="11" height="10" rx="2" class="plein2"/></svg>',
  non: '<svg class="pc" viewBox="0 0 64 48" aria-hidden="true"><path d="M32 28 25.5 44h13z" class="bp"/><g transform="rotate(14 32 27)"><rect x="5" y="25" width="54" height="4" rx="2" class="bb"/><rect x="8" y="15" width="11" height="9" rx="2" class="plein"/><rect x="45" y="15" width="11" height="9" rx="2" class="plein2"/><rect x="45" y="5" width="11" height="9" rx="2" class="plein2"/></g></svg>',
};
const BADGE = '<svg class="v" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg><svg class="x" viewBox="0 0 24 24"><path d="M7 7l10 10M17 7 7 17"/></svg>';
function choixDefs() {
  if (S.act === 'balance') return [
    { v: 'oui', picto: PICTO.oui, lib: "c'est pareil", geste: 'pouce en haut' },
    { v: 'non', picto: PICTO.non, lib: 'pas pareil', geste: 'pouce en bas' }];
  if (S.act === 'mystere') return [
    { v: '+', picto: '<span class="sym mini s-plus"><i class="b h"></i><i class="b v"></i></span>', lib: 'plus', geste: 'les bras en croix' },
    { v: '-', picto: '<span class="sym mini s-moins"><i class="b h"></i></span>', lib: 'moins', geste: 'un bras à plat' }];
  const nb = S.vue === 'nombres';
  const d = [
    { v: 'grand', picto: PICTO.grand, lib: 'plus grand', geste: 'pouce en haut' },
    { v: 'petit', picto: PICTO.petit, lib: 'plus petit', geste: 'pouce en bas' },
    { v: 'pareil', picto: PICTO.pareil, lib: 'pareil', geste: 'main à plat' }];
  if (S.pieges && (S.signe === '-' || S.signe === 'tout')) d.push({ v: 'impossible', picto: PICTO.impossible, lib: 'impossible', geste: 'bras croisés' });
  return d;
}

/* ---------- consigne et retour ---------- */
function consigne() {
  const it = S.item, nb = S.vue === 'nombres';
  if (S.act === 'balance') return { q: 'Peut-on écrire = ?', sq: 'Le signe = veut dire : pareil des deux côtés. Est-ce pareil ?' };
  if (S.act === 'mystere') return { q: 'Quel signe se cache ?', sq: nb ? 'Compare le nombre de départ et le nombre d\'arrivée.' : 'Compare la tour de départ et la tour d\'arrivée.' };
  const obj = nb ? 'le résultat sera-t-il plus grand, plus petit ou pareil' : 'la tour d\'arrivée sera-t-elle plus grande, plus petite ou pareille';
  if (it.s === 'x') return { q: 'Que va-t-il se passer ?', sq: `${it.a} ${GLYPHE('x')} ${nb ? 'le nombre' : 'la tour'} : ${obj} ${nb ? 'que ce nombre' : 'que la tour'} ?` };
  return { q: 'Que va-t-il se passer ?', sq: `Après le signe ${GLYPHE(it.s)}, ${obj} ${nb ? 'que le nombre de départ' : 'que la tour de départ'} ?` };
}
function texteRetour() {
  const it = S.item, act = S.act, nb = S.vue === 'nombres';
  const u = n => nb ? `${n}` : `${n} cube${n > 1 ? 's' : ''}`, laTour = nb ? 'le nombre' : 'la tour', LaTour = nb ? 'Le nombre' : 'La tour';
  const bon = S.choix == null ? null : act === 'mystere' ? !S.rateV : estBon(S.choix);
  const pre = bon === true ? 'Oui ! ' : bon === false ? (act === 'mystere' ? '' : 'Pas tout à fait. ') : '';
  if (act === 'balance') {
    const tg = som(it.g), td = som(it.d), eg = it.g.join(' + '), ed = it.d.join(' + ');
    if (tg === td) return { l1: pre + `Il y a ${tg} de chaque côté : on peut écrire ${eg} = ${ed}.`,
      l2: it.resGauche ? 'Le résultat peut aussi s\'écrire avant le signe =.' : 'Le signe = veut dire : la même quantité des deux côtés.' };
    return { l1: pre + `Il y a ${tg} d'un côté et ${td} de l'autre : on ne peut pas écrire = !`,
      l2: it.chaine ? `On n'enchaîne pas les calculs avec = : on écrit ${eg} = ${tg}, puis ${ed} = ${td}.` : 'On écrit = seulement quand c\'est pareil des deux côtés.' };
  }
  const s = sEff(), a = it.a, b = it.b, G = GLYPHE(s);
  if (act === 'mystere') {
    if (it.s === '?0') return { l1: 'Les deux marchent ! Ajouter 0 ou enlever 0 : rien ne change.', l2: '+ 0 et − 0 ne changent rien.' };
    return { l1: pre + `C'est le signe ${G} : ${laTour} a ${s === '+' ? 'grandi' : 'rapetissé'} (${u(resultat(it, s))} au lieu de ${a}).`,
      l2: s === '+' ? 'Avec +, on ajoute : on obtient plus qu\'au départ.' : 'Avec −, on enlève : on obtient moins qu\'au départ.' };
  }
  if (s === '+') {
    if (b === 0) return { l1: pre + `On n'a rien ajouté : ${laTour} reste pareil${nb ? '' : 'le'} (${u(a)}).`, l2: '+ 0 ne change rien.' };
    return { l1: pre + `${LaTour} a grandi : ${u(a + b)} au lieu de ${a}.`, l2: 'Avec +, on ajoute : on obtient plus qu\'au départ.' };
  }
  if (s === '-') {
    if (b > a) return { l1: pre + `Impossible : on ne peut pas enlever ${b}, il n'y en a que ${a} !`, l2: 'Avec −, on ne peut pas enlever plus que ce qu\'on a.' };
    if (b === 0) return { l1: pre + `On n'a rien enlevé : ${laTour} reste pareil${nb ? '' : 'le'} (${u(a)}).`, l2: '− 0 ne change rien.' };
    if (b === a) return { l1: pre + 'On a tout enlevé : il ne reste rien !', l2: `${a} − ${a} = 0.` };
    return { l1: pre + `${LaTour} a rapetissé : ${u(a - b)} au lieu de ${a}.`, l2: 'Avec −, on enlève : on obtient moins qu\'au départ.' };
  }
  const n = a, g = b, add = Array(Math.max(n, 1)).fill(g).join(' + '), ce1 = S.niveau === 'CE1';
  if (n === 0) return { l1: pre + `0 fois ${laTour} : il n'y a rien.`, l2: `0 × ${g} = 0.` };
  if (n === 1) return { l1: pre + `1 fois ${laTour}, c'est ${laTour} : pareil !`, l2: ce1 ? `1 × ${g} = ${g}.` : `1 fois ${g}, c'est ${g}.` };
  return ce1 ? { l1: pre + `${n} × ${g} = ${n * g} : c'est ${add}.`, l2: 'Avec ×, on recopie la même quantité plusieurs fois.' }
             : { l1: pre + `${n} fois ${g}, c'est ${add} = ${n * g}.`, l2: '« Fois » : on recopie la même quantité plusieurs fois.' };
}
function indice() {
  if (S.act === 'balance') return 'Pareil, ou pas pareil ?';
  if (S.act === 'mystere') return 'Plus, ou moins ?';
  return 'Choisis, puis regarde !';
}

/* ---------- mouvements ---------- */
function vole(el, de, { dur = 560, delai = 0, saut = 44 } = {}) {
  if (REDUIT) return Promise.resolve();
  const a = el.getBoundingClientRect(), dx = de.left - a.left, dy = de.top - a.top, pic = Math.min(dy, 0) - saut;
  const x = el.animate({ translate: [`${dx}px 0`, '0 0'] }, { duration: dur, delay: delai, easing: 'cubic-bezier(.4,0,.25,1)', fill: 'backwards' });
  const y = el.animate([
    { transform: `translateY(${dy}px)`, easing: 'cubic-bezier(.2,.65,.4,1)' },
    { transform: `translateY(${pic}px)`, offset: .42, easing: 'cubic-bezier(.55,0,.8,.3)' },
    { transform: 'translateY(0)' }], { duration: dur, delay: delai, fill: 'backwards' });
  return Promise.all([x.finished, y.finished]).catch(() => {});
}
function clac(el) { if (!REDUIT) el.animate([{ transform: 'scale(1.14,.8)' }, { transform: 'scale(.97,1.05)', offset: .55 }, { transform: 'none' }], { duration: 260, easing: 'ease-out' }); }
function pulse(el) { if (!REDUIT && el) el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.2)', offset: .35 }, { transform: 'scale(1)' }], { duration: 560, easing: 'cubic-bezier(.3,1.5,.5,1)' }); }
function secoue(el) { if (!REDUIT && el) el.animate([{ translate: '0' }, { translate: '-9px 0' }, { translate: '8px 0' }, { translate: '-5px 0' }, { translate: '3px 0' }, { translate: '0' }], { duration: 460, composite: 'add' }); }
function apparait(el) { if (!REDUIT) el.animate([{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.12)', opacity: 1, offset: .6 }, { transform: 'none' }], { duration: 480, easing: 'ease-out' }); }
function efface(el) { if (REDUIT) return Promise.resolve(); return el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.6)' }], { duration: 260, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {}); }

/* ---------- scène des opérations ---------- */
function construireSym(s) {
  const e = elt('div', 'sym s-' + TEINTE(s));
  if (s === '+') e.append(elt('i', 'b h'), elt('i', 'b v'));
  else if (s === '-') e.append(elt('i', 'b h'));
  else if (s === 'x') { if (S.niveau === 'CE1') { e.classList.add('croix'); e.append(elt('i', 'b h'), elt('i', 'b v')); } else e.append(elt('span', 'mot', 'fois')); }
  else e.append(elt('span', 'mot q', '?'));
  return e;
}
function construireTampon(n) { const t = elt('div', 'tampon'); t.append(elt('div', 'manche'), elt('div', 'cou'), elt('div', 'semelle', String(n)), elt('div', 'compteur', '')); return t; }

function construireOp() {
  const it = S.item, myst = S.act === 'mystere', fin = S.revele, nb = S.vue === 'nombres';
  const s = sEff(), cache = myst && !fin;
  const op = elt('div', 'op'), D = { op, s };
  const slot = c => { const sl = elt('div', 'slot ' + c); op.append(sl); return sl; };
  const puits = sl => { const p = elt('div', 'puits'); sl.append(p); return p; };
  D.sA = slot('sA'); D.pA = puits(D.sA);
  D.sS = slot('sSym'); D.sym = construireSym(cache ? '?' : s); D.sS.append(D.sym);
  D.sB = slot('sB'); D.pB = puits(D.sB);
  D.sF = slot('sFl'); D.sF.innerHTML = '<svg viewBox="0 0 48 24" aria-hidden="true"><path d="M4 12h37M33 4.5l8 7.5-8 7.5"/></svg>';
  D.sR = slot('sR'); D.pR = puits(D.sR);

  // opérande de gauche
  if (s === 'x' && !myst) { D.tampon = construireTampon(it.a); D.pA.append(D.tampon); }
  else if (nb) { D.pA.append(D.nbA = elt('div', 'nb c-a', String(it.a))); }
  else { D.aTour = elt('div', 'tour'); D.pA.append(D.aTour); }
  // opérande de droite
  if (nb) { D.pB.append(D.nbB = elt('div', 'nb ' + (s === '-' && !cache ? 'moins' : 'c-b'), String(it.b))); }
  else { D.bTour = elt('div', 'tour'); D.pB.append(D.bTour); }
  // arrivée
  if (nb) {
    if (fin || myst) D.pR.append(D.nbR = resultatNb(it, s));
    else D.pR.append(D.inconnu = elt('div', 'inconnu', '?'));
  } else {
    D.rTour = elt('div', 'tour');
    if (!fin && !myst) D.pR.append(D.inconnu = elt('div', 'inconnu', '?'));
    D.pR.append(D.rTour);
  }
  // drapeaux
  const pRef = s === 'x' && !myst ? D.pB : D.pA;
  pRef.prepend(elt('div', 'drapeau', s === 'x' && !myst ? 'la tour' : 'départ'));
  if (myst) D.pR.prepend(elt('div', 'drapeau', 'arrivée'));

  // contenu des tours
  if (!nb) {
    if (myst && !fin) { cubes(D.aTour, it.a, 'c-a'); cubes(D.bTour, it.b, 'c-b'); cubes(D.rTour, resultat(it, it.s === '?0' ? '+' : it.s), 'c-a'); }
    else if (!fin) {
      if (s === '+') { cubes(D.aTour, it.a, 'c-a'); cubes(D.bTour, it.b, 'c-b'); }
      else if (s === '-') { cubes(D.aTour, it.a, 'c-a'); cubes(D.bTour, it.b, 'vide moins'); }
      else cubes(D.bTour, it.b, 'c-b');
    } else remplirFinal(D, it, s);
  }

  // écriture
  const ec = (txt, col, cls = '') => { const e = elt('div', 'ecrit ' + cls, txt); e.style.gridColumn = col; op.append(e); return e; };
  ec(String(it.a), 1);
  D.eSym = ec(cache ? '?' : GLYPHE(s), 2, 't-' + TEINTE(cache ? '?' : s) + (cache || GLYPHE(s) !== 'fois' ? ' gros' : ''));
  ec(String(it.b), 3);
  ec('=', 4, 't-egal');
  D.eR = ec('', 5);
  majEcritR(D, it, s, fin || myst);
  D.repere = elt('div', 'repere'); op.append(D.repere);
  return D;
}
function resultatNb(it, s) {
  if (s === '-' && it.b > it.a) { const e = elt('div', 'impossible', 'impossible'); return e; }
  return elt('div', 'nb res', String(resultat(it, s)));
}
function majEcritR(D, it, s, connu) {
  if (!connu) D.eR.innerHTML = '<span class="inc">?</span>';
  else if (s === '-' && it.b > it.a) D.eR.innerHTML = '<span class="imp">impossible</span>';
  else D.eR.textContent = String(resultat(it, s));
}
function remplirFinal(D, it, s) {
  if (s === '+') { cubes(D.aTour, it.a, 'vide'); cubes(D.bTour, it.b, 'vide'); cubes(D.rTour, it.a, 'c-a'); cubes(D.rTour, it.b, 'c-b'); }
  else if (s === '-') {
    cubes(D.aTour, it.a, 'vide');
    if (it.b <= it.a) { cubes(D.bTour, it.b, 'c-out'); cubes(D.rTour, it.a - it.b, 'c-a'); }
    else { cubes(D.bTour, it.a, 'c-out'); cubes(D.bTour, it.b - it.a, 'vide moins'); D.pR.prepend(elt('div', 'impossible', 'impossible')); }
  } else {
    cubes(D.bTour, it.b, 'c-b');
    for (let g = 0; g < it.a; g++) for (let i = 0; i < it.b; i++) D.rTour.append(elt('div', `cube c-b${g % 2 ? ' clair' : ''}${i === 0 && g > 0 ? ' g-debut' : ''}`));
    if (D.tampon) D.tampon.querySelector('.compteur').textContent = `${it.a} fois`;
  }
}
function placerRepere(D, anime) {
  if (S.vue === 'nombres' || !D || !D.repere) return Promise.resolve();
  const ref = D.s === 'x' && S.act !== 'mystere' ? D.bTour : D.aTour;
  if (!ref || !ref.lastElementChild) return Promise.resolve();
  const o = D.op.getBoundingClientRect(), c = ref.lastElementChild.getBoundingClientRect();
  const x1 = (D.s === 'x' && S.act !== 'mystere' ? D.sB : D.sA).getBoundingClientRect().left + 6, x2 = D.sR.getBoundingClientRect().right - 6;
  Object.assign(D.repere.style, { display: 'block', left: (x1 - o.left) + 'px', top: (c.top - o.top - 1.5) + 'px', width: (x2 - x1) + 'px' });
  if (!anime || REDUIT) return Promise.resolve();
  return D.repere.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 520, easing: 'cubic-bezier(.4,0,.2,1)' }).finished.catch(() => {});
}
function transferer(src, dst, cls, { stagger = 70, saut = 44, dur = 560 } = {}) {
  const pleins = [...src.children].filter(c => !c.classList.contains('vide'));
  return Promise.all(pleins.map((c, i) => {
    const r = c.getBoundingClientRect(); const n = elt('div', 'cube ' + cls); dst.append(n); c.className = 'cube vide';
    return vole(n, r, { delai: i * stagger, saut, dur }).then(() => clac(n));
  }));
}
async function animOp(j, D) {
  const it = S.item, s = D.s, myst = S.act === 'mystere';
  if (myst) {
    const neuf = construireSym(s); D.sym.replaceWith(neuf); D.sym = neuf; apparait(neuf);
    D.eSym.textContent = GLYPHE(s); D.eSym.className = 'ecrit gros t-' + TEINTE(s);
    await wait(500); if (!vivant(j)) return;
    if (S.vue !== 'nombres') {
      await Promise.all([...D.rTour.children].map(c => efface(c))); D.rTour.innerHTML = '';
      if (s === '-') [...D.bTour.children].forEach(c => c.className = 'cube vide moins');
    } else { await efface(D.nbR); D.nbR.remove(); if (s === '-') D.nbB.className = 'nb moins'; }
    await wait(300); if (!vivant(j)) return;
  }
  pulse(D.sym);
  if (D.inconnu) { await efface(D.inconnu); D.inconnu.remove(); D.inconnu = null; }
  if (!vivant(j)) return;
  if (S.vue === 'nombres') {
    await wait(250); if (!vivant(j)) return;
    const r = resultatNb(it, s); D.pR.append(r); apparait(r); majEcritR(D, it, s, true); apparait(D.eR);
    if (s === '-' && it.b > it.a) secoue(D.nbB);
    await wait(500); return;
  }
  if (!myst) await placerRepere(D, true);
  if (!vivant(j)) return;
  if (s === '+') {
    await transferer(D.aTour, D.rTour, 'c-a', { stagger: 55 }); if (!vivant(j)) return;
    await wait(180);
    await transferer(D.bTour, D.rTour, 'c-b', { stagger: 120, saut: 64 });
  } else if (s === '-') {
    await transferer(D.aTour, D.rTour, 'c-a', { stagger: 55 }); if (!vivant(j)) return;
    await wait(260);
    const kids = [...D.rTour.children], k = Math.min(it.b, kids.length), haut = kids.slice(kids.length - k).reverse();
    haut.forEach(c => c.classList.add('part'));
    await wait(700); if (!vivant(j)) return;
    const cases = [...D.bTour.children];
    await Promise.all(haut.map((c, i) => {
      const r = c.getBoundingClientRect(); c.remove(); const t = cases[i]; t.className = 'cube c-out';
      return vole(t, r, { delai: i * 120, saut: 56 }).then(() => clac(t));
    }));
    if (!vivant(j)) return;
    if (it.b > it.a) {
      cases.slice(it.a).forEach(t => t.classList.add('manque')); secoue(D.bTour);
      await wait(400); const e = elt('div', 'impossible', 'impossible'); D.pR.prepend(e); apparait(e);
    }
  } else {
    const modele = [...D.bTour.children], compteur = D.tampon.querySelector('.compteur');
    if (it.a === 0) { compteur.textContent = '0 fois'; secoue(D.tampon); await wait(500); }
    for (let g = 0; g < it.a; g++) {
      if (!REDUIT) D.tampon.animate([{ transform: 'none' }, { transform: 'translateY(9px) scaleY(.92)' }, { transform: 'none' }], { duration: 300, easing: 'ease-out' });
      compteur.textContent = `${g + 1} fois`;
      await Promise.all(modele.map((c, i) => {
        const r = c.getBoundingClientRect();
        const n = elt('div', `cube c-b${g % 2 ? ' clair' : ''}${i === 0 && g > 0 ? ' g-debut' : ''}`); D.rTour.append(n);
        return vole(n, r, { delai: i * 45, saut: 70, dur: 620 }).then(() => clac(n));
      }));
      if (!vivant(j)) return;
      await wait(220);
    }
  }
  majEcritR(D, it, s, true); apparait(D.eR);
}

/* ---------- balance ---------- */
function construirePlat(termes, cls) {
  const el = elt('div', 'plat'), ch = elt('div', 'charge');
  termes.forEach((v, i) => {
    if (S.vue === 'nombres') ch.append(elt('div', 'nb ' + cls[i], String(v)));
    else { const t = elt('div', 'tour'); cubes(t, v, cls[i]); ch.append(t); }
  });
  el.append(ch, elt('div', 'assiette'), elt('div', 'tige'));
  return el;
}
function construireBalance() {
  const it = S.item, b = elt('div', 'bal'), D = { bal: b };
  D.sol = elt('div', 'sol'); D.pied = elt('div', 'pied'); D.socle = elt('div', 'socle'); D.fleau = elt('div', 'fleau');
  D.fleau.append(elt('i', 'axe'));
  D.platG = construirePlat(it.g, ['c-a', 'c-b']); D.platD = construirePlat(it.d, ['c-c', 'c-d']);
  const ec = elt('div', 'ecrit-bal');
  D.eg = elt('span', '', it.g.join(' + ')); D.eq = elt('span', 'eq', '='); D.ed = elt('span', '', it.d.join(' + '));
  ec.append(D.eg, D.eq, D.ed);
  b.append(D.sol, D.pied, D.socle, D.fleau, D.platG, D.platD, ec);
  return D;
}
function geoBalance(W, H, M) {
  const gap = 3, ecritH = Math.max(46, Math.min(72, H * .14)), sol = H - ecritH - 6;
  const L = Math.min(W * .23, 400), up = L * Math.sin(TH_MAX);
  let c = (sol - 2 * up - 30 - M * gap) / (M + .6);
  let pivotH = Math.max(1.2 * c, up + 8);
  c = (sol - pivotH - up - 26 - M * gap) / (M + .6);
  c = Math.floor(Math.max(10, Math.min(c, 58, L * .34)));
  pivotH = Math.max(1.2 * c, up + 8);
  return { W, H, c, L, sol, py: sol - pivotH, pivotH, tige: Math.round(Math.max(10, .6 * c)), eqH: Math.max(8, Math.min(18, Math.round(.34 * c))), eqW: Math.max(48, Math.min(110, 2.1 * c)), px: W / 2 };
}
const boite = (el, b, h) => Object.assign(el.style, { left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: h + 'px' });
function cible(it) { const d = som(it.d) - som(it.g); return Math.max(-TH_MAX, Math.min(TH_MAX, d * TH_CUBE)); }
function placerPlats(D, th, surFleau) {
  const g = S.geo, cos = Math.cos(th), sin = Math.sin(th);
  [[D.platG, g.px - g.L * cos, g.py - g.L * sin], [D.platD, g.px + g.L * cos, g.py + g.L * sin]].forEach(([p, x, y]) => {
    const yb = surFleau ? y - g.tige : g.sol;
    p.style.transform = `translate(${x - p.offsetWidth / 2}px, ${yb - p.offsetHeight}px)`;
  });
}
function incliner(D, th) { D.theta = th; D.fleau.style.transform = `rotate(${th}rad)`; placerPlats(D, th, true); }
function poserBalance(D, fin) {
  const g = S.geo, { px, py, L, sol, eqH, eqW, c, pivotH } = g;
  D.sol.style.top = sol + 'px';
  Object.assign(D.pied.style, { left: (px - pivotH * .55) + 'px', width: (pivotH * 1.1) + 'px', top: py + 'px', height: (sol - eqH - py + 2) + 'px', transform: fin ? 'none' : 'scaleY(0)' });
  const socW = Math.max(3 * c, pivotH * 1.7);
  D.socFin = { left: px - socW / 2, top: sol - eqH, width: socW };
  D.flFin = { left: px - L - eqH, top: py - eqH / 2, width: 2 * L + 2 * eqH };
  const haut = Math.max(D.platG.offsetHeight, D.platD.offsetHeight) - 10, yEq = sol - 10 - haut / 2, ecart = eqH * 1.75;
  D.flDeb = { left: px - eqW / 2, top: yEq - ecart / 2 - eqH / 2, width: eqW };
  D.socDeb = { left: px - eqW / 2, top: yEq + ecart / 2 - eqH / 2, width: eqW };
  boite(D.fleau, fin ? D.flFin : D.flDeb, eqH); boite(D.socle, fin ? D.socFin : D.socDeb, eqH);
  D.bal.classList.toggle('montee', fin);
  if (fin) incliner(D, cible(S.item)); else { D.fleau.style.transform = 'none'; placerPlats(D, 0, false); }
  D.eg.style.left = (px - L) + 'px'; D.eq.style.left = px + 'px'; D.ed.style.left = (px + L) + 'px';
  if (fin) marquerEgal(D);
}
function marquerEgal(D) { const ok = som(S.item.g) === som(S.item.d); D.eq.classList.toggle('ok', ok); D.eq.classList.toggle('non', !ok); }
function morph(el, a, b, h, dur) {
  if (REDUIT) { boite(el, b, h); return Promise.resolve(); }
  const an = el.animate([{ left: a.left + 'px', top: a.top + 'px', width: a.width + 'px' }, { left: b.left + 'px', top: b.top + 'px', width: b.width + 'px' }], { duration: dur, easing: 'cubic-bezier(.55,0,.2,1)', fill: 'forwards' });
  return an.finished.catch(() => {}).then(() => { boite(el, b, h); an.cancel(); });
}
function ressort(j, D, cibleTh, elan) {
  return new Promise(res => {
    let th = D.theta || 0, v = elan, prec = performance.now(); const k = 55, amort = 6.5;
    function pas(t) {
      if (!vivant(j)) return res();
      const dt = Math.min(.032, (t - prec) / 1000); prec = t;
      v += (-k * (th - cibleTh) - amort * v) * dt; th += v * dt; incliner(D, th);
      if (Math.abs(th - cibleTh) < .0006 && Math.abs(v) < .003) { incliner(D, cibleTh); return res(); }
      requestAnimationFrame(pas);
    }
    requestAnimationFrame(pas);
  });
}
async function animBalance(j, D) {
  const g = S.geo;
  pulse(D.eq);
  await wait(450); if (!vivant(j)) return;
  // le « = » devient la balance : la barre du haut devient le fléau, celle du bas le socle,
  // et les plateaux montent en même temps sur le fléau
  const de = [D.platG, D.platD].map(p => p.style.transform);
  placerPlats(D, 0, true); D.theta = 0;
  const montee = REDUIT ? [] : [D.platG, D.platD].map((p, i) => p.animate([{ transform: de[i] }, { transform: p.style.transform }], { duration: 760, delay: 120, easing: 'cubic-bezier(.45,0,.2,1.15)', fill: 'backwards' }).finished.catch(() => {}));
  await Promise.all([morph(D.fleau, D.flDeb, D.flFin, g.eqH, 720), morph(D.socle, D.socDeb, D.socFin, g.eqH, 720), ...montee]);
  if (!vivant(j)) return;
  D.bal.classList.add('montee');
  D.pied.style.transform = 'none';
  if (!REDUIT) D.pied.animate([{ transform: 'scaleY(0)' }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.3,1.4,.5,1)' });
  await wait(450);
  const c = cible(S.item);
  if (REDUIT) incliner(D, c); else await ressort(j, D, c, c === 0 ? .9 : 0);
  if (!vivant(j)) return;
  marquerEgal(D); if (!D.eq.classList.contains('ok')) secoue(D.eq); else pulse(D.eq);
}

/* ---------- dimensions ---------- */
// La taille des cubes suit la plus haute tour de la question (au moins 6 cubes de haut),
// pour garder des cubes bien visibles de loin.
function hauteurMax() {
  const it = S.item; if (!it) return S.max; let h;
  if (S.act === 'balance') h = Math.max(...it.g, ...it.d);
  else if (it.s === 'x') h = it.a * it.b;
  else if (it.s === '-') h = Math.max(it.a, it.b);
  else if (it.s === '?0') h = it.a;
  else h = Math.max(it.a, it.b, resultat(it));
  return Math.max(Math.min(S.max, 6), h);
}
function dimensionner() {
  const sc = $('#scene'), W = sc.clientWidth - 36, H = sc.clientHeight - 16, N = hauteurMax();
  if (S.act === 'balance') {
    S.geo = geoBalance(sc.clientWidth, sc.clientHeight, N);
    sc.style.setProperty('--cube', S.geo.c + 'px'); sc.style.setProperty('--tige', S.geo.tige + 'px');
    sc.style.setProperty('--ecrit', Math.round(Math.min(44, Math.max(26, sc.clientHeight * .075))) + 'px');
    return;
  }
  sc.style.removeProperty('--ecrit');
  const groupes = S.item && S.item.s === 'x' ? Math.max(0, S.item.a - 1) * 8 : 0;
  let c = 36;
  for (let k = 0; k < 2; k++) {
    const ecritH = Math.min(46, Math.max(22, .9 * c)) * 1.25 + 14;
    c = (H - ecritH - 50 - groupes - N * 3) / (N + .5);
  }
  c = Math.floor(Math.max(12, Math.min(c, W / 5.4 * .62, 72)));
  sc.style.setProperty('--cube', c + 'px');
}

/* ---------- affichage ---------- */
function majSeg(el, val, surChange) {
  if (!el) return;
  if (!el._init) { el._init = true; el.addEventListener('click', e => { const b = e.target.closest('button'); if (b) surChange(b.dataset.v); }); }
  el.querySelectorAll(':scope > button').forEach(b => { const on = b.dataset.v === String(val); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  Canevas.glisser(el.parentElement);
}
function majOptions() {
  $('#grpSigne').hidden = S.act !== 'predis';
  $('#btnFois').textContent = S.niveau === 'CE1' ? '×' : 'fois'; $('#btnFois').classList.toggle('gros', S.niveau === 'CE1');
  Canevas.mode(S.act);
  majSeg($('#segSigne'), S.signe, v => { if (v !== S.signe) { S.signe = v; nouvelleSerie(); } });
  majSeg($('#segMax'), S.max, v => { if (+v !== S.max) { S.max = +v; nouvelleSerie(); } });
  majSeg($('#segVue'), S.vue, v => { if (v !== S.vue) { S.vue = v; sauver(); render(); } });
  majSeg($('#segNiveau'), S.niveau, v => { if (v !== S.niveau) { S.niveau = v; sauver(); render(); } });
  $('#pPieges').checked = S.pieges;
}
function majSerie() {
  const z = $('#serie'); z.innerHTML = '';
  for (let i = 0; i < SERIE; i++) { const d = elt('i', S.serie[i] || ''); if (i === S.idx) d.classList.add('cur'); z.append(d); }
}
function renderBas() {
  const z = $('#choix'); z.innerHTML = '';
  const defs = choixDefs(), fin = S.revele && !S.enCours;
  z.style.setProperty('--n', defs.length);
  defs.forEach((d, i) => {
    const b = elt('button', 'choix', `<span class="k">${i + 1}</span>${d.picto}<span class="lib">${d.lib}</span><span class="geste">${d.geste}</span><span class="badge">${BADGE}</span>`);
    b.dataset.v = d.v; b.title = `${d.lib} (touche ${i + 1})`;
    if (S.choix === d.v) b.classList.add('choisi');
    if (S.rateV === d.v) b.classList.add('faux');
    if (fin) { if (estBon(d.v)) b.classList.add('juste'); else if (S.choix === d.v) b.classList.add('faux'); }
    b.disabled = S.revele || S.rateV === d.v;
    b.addEventListener('click', () => choisir(d.v));
    z.append(b);
  });
  const m = $('#msg');
  if (fin) {
    const t = texteRetour(); const finie = S.serie.filter(Boolean).length === SERIE && S.idx === SERIE - 1;
    m.innerHTML = `<div class="l1">${t.l1}</div><div class="l2"><b>à retenir</b>${t.l2}</div>` +
      (finie ? `<div class="fin-serie">Série finie : ${S.serie.filter(x => x === 'j').length} réussite(s) sur ${SERIE} !</div>` : '');
  } else if (S.enCours) m.innerHTML = '<div class="l1 attente">Regarde bien…</div>';
  else m.innerHTML = `<div class="l1">${S.msgTemp || indice()}</div><div class="l2 discret">Espace : voir · ${defs.map((_, i) => i + 1).join(', ')} : choisir</div>`;
  $('#btnVoir').hidden = S.revele;
  $('#btnSuivant').hidden = !fin; $('#btnRejouer').hidden = !fin;
}
function render() {
  S.jeton++; S.enCours = false;
  majOptions();
  const c = consigne(); $('#q').textContent = c.q; $('#sq').textContent = c.sq;
  dimensionner();
  const sc = $('#scene'); sc.innerHTML = ''; sc.className = `scene vue-${S.vue} act-${S.act}`;
  if (S.act === 'balance') { S.D = construireBalance(); sc.append(S.D.bal); poserBalance(S.D, S.revele); }
  else { S.D = construireOp(); sc.append(S.D.op); if (S.revele || S.act === 'mystere') placerRepere(S.D, false); }
  renderBas(); majSerie();
}

/* ---------- déroulement ---------- */
function nouvelleQuestion() {
  S.item = nouvelItem(); S.revele = false; S.choix = null; S.rateV = null; S.msgTemp = ''; S.rejeu = false;
  render();
}
function nouvelleSerie() { sauver(); S.serie = []; S.idx = 0; S.item = null; nouvelleQuestion(); }
function choisir(v) {
  if (S.revele || S.enCours) return;
  if (S.act === 'mystere' && !estBon(v)) {
    S.rateV = v; S.msgTemp = 'Pas celui-là. La tour d\'arrivée est-elle plus haute ou plus basse que la ligne ?';
    renderBas(); secoue($(`.choix[data-v="${CSS.escape(v)}"]`)); return;
  }
  S.choix = v; reveler();
}
async function reveler() {
  if (S.revele || S.enCours) return;
  const j = ++S.jeton; S.revele = true; S.enCours = true; S.msgTemp = '';
  if (!S.rejeu) { S.serie[S.idx] = S.choix == null ? 'v' : ((S.act === 'mystere' ? !S.rateV : estBon(S.choix)) ? 'j' : 'f'); majSerie(); }
  renderBas();
  if (REDUIT) { render(); finir(); return; }
  try { if (S.act === 'balance') await animBalance(j, S.D); else await animOp(j, S.D); } catch (e) { console.error(e); }
  if (!vivant(j)) return;
  finir();
}
function finir() { S.enCours = false; S.rejeu = false; renderBas(); }
function suivant() {
  if (!S.revele || S.enCours) return;
  if (S.idx >= SERIE - 1) { S.serie = []; S.idx = 0; } else S.idx++;
  nouvelleQuestion();
}
function rejouer() { if (!S.revele || S.enCours) return; S.revele = false; S.rejeu = true; render(); setTimeout(reveler, 250); }

/* ---------- commandes ---------- */
$('#btnVoir').addEventListener('click', () => reveler());
$('#btnSuivant').addEventListener('click', suivant);
$('#btnRejouer').addEventListener('click', rejouer);
$('#pPieges').addEventListener('change', e => { S.pieges = e.target.checked; nouvelleSerie(); });
/* réglages et aide : panneaux du canevas, sous le bouton qui les ouvre (dans la barre de menus de Glacis, ou dans
   l'en-tête de la page ouverte seule) */
function ouvrirReglages(pos) {
  Canevas.panneau(`<h3>Réglages</h3>
    <div class="cvLig"><span class="cvNom">Niveau</span><span class="cvSeg" id="segNiveau"><button type="button" data-v="CP">CP</button><button type="button" data-v="CE1">CE1</button></span></div>
    <p class="cvNote">CP : on dit et on écrit « fois » (3 fois 2, c'est 2 + 2 + 2). CE1 : le signe × apparaît.</p>`, pos);
  majOptions();
}
function ouvrirAide(pos) {
  Canevas.panneau(`<h3>Le Labo des signes</h3>
    <p><b>Prédis</b> : avant de voir, on devine ce que le signe va faire à la tour de départ (plus grande, plus petite, pareille).</p>
    <p><b>Signe mystère</b> : on voit le départ et l'arrivée ; on retrouve le signe caché (+ ou −).</p>
    <p><b>La balance</b> : le signe = veut dire « pareil des deux côtés » ; la balance le vérifie.</p>
    <p class="cvNote">Touches : 1 à 4 pour choisir · Espace pour voir · Entrée pour la question suivante · R pour revoir l'animation.<br>En classe entière : on répond avec le geste écrit sous chaque choix.</p>`, pos);
}
document.addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('input,textarea')) return;
  if (e.key === ' ') { e.preventDefault(); if (!S.revele) reveler(); return; }
  if (e.key === 'Enter' || e.key === 'ArrowRight') { if (S.revele && !S.enCours) { e.preventDefault(); suivant(); } return; }
  if (e.key === 'r' || e.key === 'R') { rejouer(); return; }
  const n = parseInt(e.key, 10); if (n >= 1) { const d = choixDefs()[n - 1]; if (d) choisir(d.v); }
});
let minuteur = null;
addEventListener('resize', () => { clearTimeout(minuteur); minuteur = setTimeout(() => { const enCours = S.enCours; render(); if (enCours) finir(); }, 160); });

/* ---------- démarrage ---------- */
(async () => {
  await Donnees.demarrer();
  const r = await Donnees.lire();
  for (const k of ['act', 'signe', 'vue', 'niveau']) if (typeof r[k] === 'string') S[k] = r[k];
  if (r.max === 5 || r.max === 10) S.max = r.max;
  if (typeof r.pieges === 'boolean') S.pieges = r.pieges;
  if (!['predis', 'mystere', 'balance'].includes(S.act)) S.act = 'predis';
  await Canevas.monter({
    nom: 'Labo des signes', icone: document.getElementById('iconeLabo')?.innerHTML || '',
    modes: [{ id: 'predis', nom: 'Prédis', icone: 'ampoule' }, { id: 'mystere', nom: 'Signe mystère', icone: 'loupe' }, { id: 'balance', nom: 'La balance', icone: 'balance' }],
    mode: S.act,
    surMode: id => { if (id !== S.act) { S.act = id; nouvelleSerie(); } },
    reglages: { libelle: 'Réglages (niveau CP ou CE1)', ouvrir: ouvrirReglages },
    aide: { libelle: 'Aide', ouvrir: ouvrirAide },
  });
  nouvelleSerie();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { majOptions(); if (!S.enCours) render(); });
})();
window.__signes = S; // pour les essais (tests/essai.py)
})();
