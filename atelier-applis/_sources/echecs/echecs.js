/* =====================================================================
   ÉCHECS — l'appli : jouer dans les règles, ou composer des situations
   (pièces, étoiles à ramasser, règles activées une à une), robot à cinq
   niveaux, flèches et cases colorées au clic droit, notation française.
   D'après l'ancien tableau « Échecs » de l'application (devenue Glacis) :
   le moteur (regles.js) et le robot (robot.js) en viennent ; ici, le cadre
   du tableau (barre d'options, dialogues, enregistrement) est remplacé par
   celui de l'appli.
   © 2026 Franck VARAULT — licence GNU GPL version 3 ou ultérieure
   (SPDX : GPL-3.0-or-later).
   ===================================================================== */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"}[c]));

/* pictogrammes au trait (grille 24, comme ceux de Glacis) : jamais d'émoji dans l'interface */
const ICO = {
  deux: '<circle cx="9" cy="8" r="3"/><path d="M3.5 19c0-3 2.5-5 5.5-5s5.5 2 5.5 5"/><circle cx="17" cy="9" r="2.4"/><path d="M16 14.2c3 0 5 1.8 5 4.8"/>',
  robot: '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 4.5V8"/><circle cx="12" cy="3.6" r="1"/><circle cx="9.3" cy="13" r="1.2"/><circle cx="14.7" cy="13" r="1.2"/><path d="M9.5 16.3h5"/>',
  jouer: '<path d="M8 5.5v13l11-6.5z"/>',
  garder: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4"/><path d="M8 20v-6h8v6"/>',
  gomme: '<path d="M4.5 14.5l8-8 6 6-6.5 6.5H8z"/><path d="M9 10l6 6M13.5 20H20"/>',
  main: '<path d="M8 12V6.5a1.5 1.5 0 0 1 3 0V11M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11V6.5a1.5 1.5 0 0 1 3 0V14c0 4-2.5 6-6 6-2.7 0-4.2-1.2-5.6-3.4L3.5 13.5A1.5 1.5 0 0 1 6 12l2 2.5"/>',
  annuler: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-4"/>',
  recommencer: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v5h5"/>',
  retourner: '<path d="M8 20V4M5 7l3-3 3 3"/><path d="M16 4v16M13 17l3 3 3-3"/>',
  fermer: '<path d="M6 6l12 12M18 6L6 18"/>',
  composer: '<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>',
  coupe: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v4M8.5 20h7"/>',
  egal: '<circle cx="12" cy="12" r="9"/><path d="M8 10h8M8 14h8"/>',
};
const ico = n => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICO[n]}</svg>`;

/* ---------- son ---------- */
let audioCtx = null;
function son(notes){
  try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); const t0 = audioCtx.currentTime;
    notes.forEach(([f, debut, duree, vol = .25]) => { const o = audioCtx.createOscillator(), g = audioCtx.createGain(); o.type = "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0, t0 + debut); g.gain.linearRampToValueAtTime(vol, t0 + debut + .02); g.gain.exponentialRampToValueAtTime(.001, t0 + debut + duree);
      o.connect(g).connect(audioCtx.destination); o.start(t0 + debut); o.stop(t0 + debut + duree + .05); });
  } catch {}
}

/* ---------- message en bas de l'écran ---------- */
function toast(texte, genre){
  document.querySelector(".toast")?.remove();
  const t = document.createElement("div"); t.className = "toast" + (genre === "warn" ? " warn" : ""); t.setAttribute("role", "status"); t.innerHTML = texte;
  document.body.append(t); setTimeout(() => t.remove(), genre === "warn" ? 4500 : 2600);
}

/* ---------- dialogues ---------- */
const Dialogue = {
  ouvrir(html, brancher){
    return new Promise(res => {
      const d = document.createElement("dialog"); d.className = "dlg"; d.innerHTML = `<div class="dlgIn">${html}</div>`; document.body.append(d);
      let fini = false;
      const fermer = v => { if (fini) return; fini = true; d.close(); d.remove(); res(v); };
      d.addEventListener("cancel", ev => { ev.preventDefault(); fermer(null); });
      d.addEventListener("pointerdown", ev => { if (ev.target === d) fermer(null); });      // clic à côté
      brancher(d, fermer); d.showModal();
    });
  },
  saisir({titre, aide, placeholder, ok}){
    return this.ouvrir(`<h3>${esc(titre)}</h3>${aide ? `<p class="small">${esc(aide)}</p>` : ""}<input type="text" id="dlgTxt" maxlength="60" placeholder="${esc(placeholder || "")}">
      <div class="dlgB"><button class="btn" data-x>Annuler</button><button class="btn prim" data-ok>${esc(ok || "Valider")}</button></div>`, (d, fermer) => {
      const i = $("#dlgTxt", d); setTimeout(() => i.focus(), 40);
      $("[data-x]", d).onclick = () => fermer(null); $("[data-ok]", d).onclick = () => fermer(i.value);
      i.addEventListener("keydown", ev => { if (ev.key === "Enter"){ ev.preventDefault(); fermer(i.value); } });
    });
  },
  confirmer({titre, texte, ok}){
    return this.ouvrir(`<h3>${esc(titre)}</h3><p>${texte}</p><div class="dlgB"><button class="btn" data-x>Annuler</button><button class="btn danger" data-ok>${esc(ok)}</button></div>`, (d, fermer) => {
      $("[data-x]", d).onclick = () => fermer(false); $("[data-ok]", d).onclick = () => fermer(true);
    });
  },
};

/* ---------- enregistrement : dossier de la classe (pont de Glacis), sinon ce navigateur ---------- */
const Donnees = {
  pont:false, CLE:"applis-classe.echecs", FICHIER:"echecs.json", attente:null, minuterie:null, alerte:false,
  async demarrer(){ try { this.pont = !!(window.MaClasse && await window.MaClasse.pret); } catch { this.pont = false; } },
  async lire(){
    try { return this.pont ? await MaClasse.lireJSON(this.FICHIER, null) : JSON.parse(localStorage.getItem(this.CLE)); }
    catch { return null; }
  },
  /* écriture regroupée : une seule écriture pour plusieurs changements rapprochés */
  ecrire(valeur){ this.attente = valeur; clearTimeout(this.minuterie); this.minuterie = setTimeout(() => this.vider(), 350); },
  vider(){
    clearTimeout(this.minuterie); const v = this.attente; if (!v) return; this.attente = null;
    if (this.pont){
      Promise.resolve().then(() => MaClasse.ecrireJSON(this.FICHIER, v)).then(() => { this.alerte = false; }).catch(e => {
        if (!this.alerte) toast("Enregistrement impossible dans le dossier de la classe : " + esc(e?.message || e), "warn"); this.alerte = true; });
    } else { try { localStorage.setItem(this.CLE, JSON.stringify(v)); } catch {} }
  },
};
addEventListener("pagehide", () => Donnees.vider());
document.addEventListener("visibilitychange", () => { if (document.hidden) Donnees.vider(); });

/* ---------- pièces et situations ---------- */
const PIECES_SVG = {
  p:`<circle cx="50" cy="27" r="11"/><path d="M40 40c3-2 17-2 20 0l3 6c-4 1-7 3-7 6 0 8 4 17 13 26H31c9-9 13-18 13-26 0-3-3-5-7-6z"/><rect x="24" y="78" width="52" height="10" rx="4"/>`,
  r:`<path d="M27 16h11v8h6v-8h12v8h6v-8h11v20l-7 6v26l7 6v4H27v-4l7-6V42l-7-6z"/><path d="M34 42h32" class="tr"/><rect x="22" y="78" width="56" height="10" rx="4"/>`,
  b:`<circle cx="50" cy="12" r="5"/><path d="M50 18c-13 9-19 20-15 31h30c4-11-2-22-15-31z"/><path d="M56 28l-9 11" class="tr"/><path d="M35 49h30l2 6H33z"/><path d="M38 55c0 9-3 16-9 23h42c-6-7-9-14-9-23z"/><rect x="22" y="78" width="56" height="10" rx="4"/>`,
  n:`<path d="M71 78H30c-1-12 5-20 14-28-6 1-11 4-15 7-4 3-9 1-10-3-1-3 1-6 4-9 6-6 11-12 14-19l1-9 6 6c3-1 6-1 9 0 14 4 22 17 22 32 0 9-2 16-4 23z"/><circle cx="41" cy="33" r="2.6" class="oe"/><path d="M58 30c5 6 8 14 8 24" class="tr"/><rect x="22" y="78" width="56" height="10" rx="4"/>`,
  q:`<circle cx="18" cy="28" r="5"/><circle cx="35" cy="20" r="5"/><circle cx="50" cy="16" r="5"/><circle cx="65" cy="20" r="5"/><circle cx="82" cy="28" r="5"/><path d="M19 33l10 31h42l10-31-15 14-1-22-8 20-7-24-7 24-8-20-1 22z"/><path d="M29 64c2 6 0 10-4 14h50c-4-4-6-8-4-14z"/><path d="M30 66h40" class="tr"/><rect x="22" y="78" width="56" height="10" rx="4"/>`,
  k:`<path d="M46 6h8v7h7v8h-7v8h-8v-8h-7v-8h7z"/><path d="M50 30c-17 0-27 9-24 21l6 15h36l6-15c3-12-7-21-24-21z"/><path d="M50 30v36" class="tr"/><path d="M32 66c2 5 0 9-4 12h44c-4-3-6-7-4-12z"/><path d="M32 68h36" class="tr"/><rect x="22" y="78" width="56" height="10" rx="4"/>`,
};
const NOM_PIECE = {p:"pion", n:"cavalier", b:"fou", r:"tour", q:"dame", k:"roi"};
const pieceSvg = p => `<svg class="pc ${Moteur.coul(p)}" viewBox="0 0 100 100">${PIECES_SVG[Moteur.typ(p)]}</svg>`;
const ECH_SITUATIONS = {
  depart:{nom:"Partie complète", fen:Moteur.DEPART, regles:{tour:true}},
  pions:{nom:"La bataille des pions", fen:"8/pppppppp/8/8/8/8/PPPPPPPP/8 w - - 0 1", regles:{tour:true, promo:"victoire"}, aide:"Chacun son tour. Le premier pion qui arrive au bout de l'échiquier gagne."},
  pion:{nom:"Le pion : arriver au bout", fen:"8/8/8/8/8/8/2P5/8 w - - 0 1", etoiles:["c4","c6","c8"], regles:{tour:false, promo:"victoire"}, aide:"Le pion avance tout droit, une case à la fois, jusqu'au bout."},
  tour:{nom:"La tour ramasse les étoiles", fen:"8/8/8/8/8/8/8/R7 w - - 0 1", etoiles:["a6","d6","d2","h2","h8"], regles:{tour:false}, aide:"Ramasser toutes les étoiles avec le moins de coups possible."},
  fou:{nom:"Le fou ramasse les étoiles", fen:"8/8/8/8/8/8/8/2B5 w - - 0 1", etoiles:["a3","d6","f8","h6","e1"], regles:{tour:false}, aide:"Le fou reste toujours sur les cases de sa couleur."},
  cavalier:{nom:"Le cavalier ramasse les étoiles", fen:"8/8/8/8/8/8/8/1N6 w - - 0 1", etoiles:["c3","e4","d6","f7","g5"], regles:{tour:false}, aide:"Le cavalier saute en L : deux cases tout droit, puis une sur le côté."},
  dame:{nom:"La dame ramasse les étoiles", fen:"8/8/8/8/8/8/8/3Q4 w - - 0 1", etoiles:["d5","a8","h5","b3","g7"], regles:{tour:false}, aide:"La dame va comme la tour et comme le fou."},
  roi:{nom:"Le roi ramasse les étoiles", fen:"8/8/8/8/8/8/8/4K3 w - - 0 1", etoiles:["e3","c4","f5","d7"], regles:{tour:false}, aide:"Le roi avance d'une seule case, dans tous les sens."},
  tourPions:{nom:"La tour contre les pions", fen:"8/2p1p1p1/8/8/8/8/8/R7 w - - 0 1", regles:{tour:true, promo:"victoire"}, aide:"La tour gagne si elle prend tous les pions ; les pions gagnent si l'un d'eux arrive au bout."},
  fouPions:{nom:"Le fou contre les pions", fen:"8/1p3p2/8/8/8/8/8/2B5 w - - 0 1", regles:{tour:true, promo:"victoire"}, aide:"Le fou gagne s'il prend tous les pions ; les pions gagnent si l'un d'eux arrive au bout."},
  matDame:{nom:"Mater avec la dame", fen:"8/8/8/4k3/8/8/8/3QK3 w - - 0 1", regles:{tour:true}, aide:"Roi et dame contre roi : repousser le roi noir sur le bord, puis le mater."},
  matTours:{nom:"Mater avec deux tours", fen:"8/8/8/4k3/8/8/8/R3K2R w - - 0 1", regles:{tour:true}, aide:"L'escalier : les deux tours poussent le roi noir rangée après rangée."},
  vide:{nom:"Échiquier vide (à composer)", fen:"8/8/8/8/8/8/8/8 w - - 0 1", regles:{tour:false}, mode:"placer"},
};
const ECH_DEFAUT = {mode:"jouer", situation:"depart", regles:{...Moteur.REGLES}, coups:true, controle:false, coord:true, sens:"w", perso:[], partie:null};

const Echecs = {
  P:null, s:null, init:null, hist:[], etoiles:new Set(), sel:null, dernier:null, cases:new Map(), fleches:[], fin:null, outil:"P", glisse:null, droit:null, attentePromo:null,
  /* réglages et partie en cours, gardés dans echecs.json */
  normaliser(p){
    p = p && typeof p === "object" ? p : {};
    const x = {...ECH_DEFAUT, ...p, regles:{...ECH_DEFAUT.regles, ...(p.regles || {})}};
    if (!Array.isArray(x.perso)) x.perso = [];
    x.perso = x.perso.filter(v => v && typeof v.id === "string" && typeof v.fen === "string");
    if (x.mode !== "placer") x.mode = "jouer";
    if (x.sens !== "b") x.sens = "w";
    return x;
  },
  prefs(){ return this.P || (this.P = this.normaliser(null)); },
  regler(fn){ fn(this.prefs()); Donnees.ecrire(this.P); },
  R(){ return this.prefs().regles; },
  /* ----- situation ----- */
  situation(k){ return ECH_SITUATIONS[k] || this.prefs().perso.find(x => x.id === k) || ECH_SITUATIONS.depart; },
  charger(k){
    const st = this.situation(k);
    this.regler(x => { x.situation = k; x.regles = {...Moteur.REGLES, ...(st.regles || {})}; x.mode = st.mode || "jouer"; });
    this.demarrer({fen:st.fen, etoiles:st.etoiles || []});
  },
  demarrer(init){
    this.arreterBot();
    this.init = init; this.s = Moteur.lireFen(init.fen); this.etoiles = new Set((init.etoiles || []).map(Moteur.idx));
    this.hist = []; this.sel = null; this.dernier = null; this.fin = null; this.attentePromo = null; this.effacerAnnot(); this.sauver(); this.rendre();
    this.botJouer();
  },
  sauver(){ this.regler(x => x.partie = {init:this.init, fen:Moteur.fen(this.s), etoiles:[...this.etoiles].map(Moteur.nom), sans:this.hist.map(h => h.san), dernier:this.dernier}); },
  assurer(){
    if (this.s) return;
    const pa = this.prefs().partie;
    if (pa?.fen){ try { this.init = pa.init; this.s = Moteur.lireFen(pa.fen); this.etoiles = new Set((pa.etoiles || []).map(Moteur.idx)); this.dernier = pa.dernier || null;
      this.hist = (pa.sans || []).map(san => ({san, ancien:true})); this.verifierFin(); return; } catch {} }
    const st = this.situation(this.prefs().situation); this.init = {fen:st.fen, etoiles:st.etoiles || []}; this.s = Moteur.lireFen(st.fen); this.etoiles = new Set((st.etoiles || []).map(Moteur.idx));
  },
  effacerAnnot(){ this.cases = new Map(); this.fleches = []; },
  /* ----- mise en place de la page ----- */
  monter(){
    const z = $("#zone");
    z.innerHTML = `<div class="ech"><div class="echPlat"><div class="echCap" id="echCapH"></div><div class="echB" id="echB" aria-label="Échiquier"></div><div class="echCap" id="echCapB"></div></div><div class="echSide" id="echSide"></div></div>`;
    this.assurer();
    this.brancherPlateau($("#echB"));
    new ResizeObserver(() => this.dimensionner()).observe(z);
    document.addEventListener("keydown", ev => { if (this.touche(ev)) ev.preventDefault(); });
    this.rendreBarre(); this.dimensionner(); this.rendre();
    setTimeout(() => this.botJouer(), 300);
  },
  dimensionner(){
    const f = $("#zone"), e = $(".ech"); if (!f || !e) return;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize), l = f.clientWidth;
    const etroit = l < 52 * rem; document.body.classList.toggle("etroit", etroit); e.classList.toggle("col", etroit);
    const brut = etroit ? Math.min(l - 2 * rem, 40 * rem) : Math.min(f.clientHeight - 5.6 * rem, l - 27.5 * rem);
    e.style.setProperty("--plat", Math.floor(Math.max(200, brut) / 8) * 8 + "px");
  },
  vers(k){ return this.prefs().sens === "w" ? k : 63 - k; },
  coupsSel(){
    if (this.sel == null || this.fin) return [];
    const p = this.s.b[this.sel]; if (!p) return [];
    const R = this.R();
    return Moteur.legaux(this.s, R, this.sel, R.tour ? null : Moteur.coul(p));
  },
  rendre(){
    const b = $("#echB"); if (!b) return; const P = this.prefs(), s = this.s, placer = P.mode === "placer";
    const coups = placer ? [] : this.coupsSel(), cibles = new Map(coups.map(m => [m.a, m]));
    const ctrl = !placer && P.controle && this.sel != null ? new Set(Moteur.controle(s, this.sel)) : new Set();
    const roiEchec = !placer && s.b.some(Boolean) ? ["w","b"].filter(c => Moteur.enEchec(s, c)).map(c => Moteur.roi(s, c)) : [];
    let h = "";
    for (let k = 0; k < 64; k++){
      const i = this.vers(k), f = Moteur.F(i), r = Moteur.Rg(i), clair = (f + r) % 2 === 0, p = s.b[i];
      const cls = ["sq", clair ? "l" : "d", !placer && this.dernier && (this.dernier.de === i || this.dernier.a === i) ? "der" : "", this.sel === i ? "sel" : "", roiEchec.includes(i) ? "echec" : "", ctrl.has(i) ? "ctrl" : "", this.cases.has(i) ? "an-" + this.cases.get(i) : ""].filter(Boolean).join(" ");
      const kx = k % 8, ky = Math.floor(k / 8);
      h += `<div class="${cls}" data-i="${i}">${P.coord && kx === 0 ? `<i class="crd r">${8 - r}</i>` : ""}${P.coord && ky === 7 ? `<i class="crd f">${"abcdefgh"[f]}</i>` : ""}
        ${this.etoiles.has(i) ? `<span class="etl">★</span>` : ""}${p ? pieceSvg(p) : ""}${P.coups && cibles.has(i) ? `<b class="${p || cibles.get(i).ep ? "pr" : "pt"}"></b>` : ""}</div>`;
    }
    h += `<svg class="echFl" viewBox="0 0 800 800">${this.fleches.map(({de, a}) => this.fleche(de, a)).join("")}</svg>`;
    if (this.attentePromo) h += this.htmlPromo();
    b.innerHTML = h;
    b.querySelectorAll("[data-pr]").forEach(x => x.onpointerdown = ev => { ev.stopPropagation(); const m = this.attentePromo; this.attentePromo = null; this.executer({...m, promo:x.dataset.pr}); });
    const eff = $("#echEff"); if (eff) eff.hidden = !this.fleches.length && !this.cases.size;
    this.rendreCaptures(); this.rendreCote();
  },
  centre(i){ const k = this.vers(i); return [(k % 8) * 100 + 50, Math.floor(k / 8) * 100 + 50]; },
  fleche(de, a){
    const [x1, y1] = this.centre(de), [x2, y2] = this.centre(a), dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
    const ex = x2 - ux * 30, ey = y2 - uy * 30, sx = x1 + ux * 22, sy = y1 + uy * 22;
    return `<line x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" class="flL"/><path d="M${x2 - ux * 8} ${y2 - uy * 8}L${ex - uy * 24} ${ey + ux * 24}L${ex + uy * 24} ${ey - ux * 24}Z" class="flT"/>`;
  },
  htmlPromo(){
    const m = this.attentePromo, c = Moteur.coul(this.s.b[m.de]), k = this.vers(m.a), x = k % 8, haut = Math.floor(k / 8) < 4;
    return `<div class="echPromo" style="left:${x * 12.5}%;${haut ? "top:0" : "bottom:0"}">${["q","r","b","n"].map(t => `<button data-pr="${t}" title="${NOM_PIECE[t]}">${pieceSvg(c === "w" ? t.toUpperCase() : t)}</button>`).join("")}</div>`;
  },
  rendreCaptures(){
    const H = $("#echCapH"), B = $("#echCapB"); if (!H || !B) return;
    if (this.prefs().mode === "placer"){ H.innerHTML = B.innerHTML = ""; return; }
    const val = {p:1, n:3, b:3, r:5, q:9, k:0}, pris = {w:[], b:[]};
    const ini = Moteur.lireFen(this.init?.fen || Moteur.DEPART).b.filter(Boolean), cur = this.s.b.filter(Boolean);
    for (const c of ["w","b"]){        // pièces de la couleur c qui ont disparu (promotions comptées à part)
      const compte = l => { const o = {}; l.filter(p => Moteur.coul(p) === c).forEach(p => o[Moteur.typ(p)] = (o[Moteur.typ(p)] || 0) + 1); return o; };
      const a = compte(ini), n = compte(cur);
      for (const t of ["q","r","b","n","p"]){ let d = (a[t] || 0) - (n[t] || 0); if (t === "p"){ const promus = ["q","r","b","n"].reduce((x, u) => x + Math.max(0, (n[u] || 0) - (a[u] || 0)), 0); d -= promus; } for (let k = 0; k < d; k++) pris[c].push(t); }
    }
    const mat = c => this.s.b.filter(p => p && Moteur.coul(p) === c).reduce((t, p) => t + val[Moteur.typ(p)], 0), diff = mat("w") - mat("b");
    const ligne = (c, avance) => `${pris[c].map(t => `<span class="cp">${pieceSvg(c === "w" ? t.toUpperCase() : t)}</span>`).join("")}${avance > 0 ? `<b class="cpN">+${avance}</b>` : ""}`;
    const bas = this.prefs().sens === "w" ? "w" : "b", haut = bas === "w" ? "b" : "w";
    B.innerHTML = ligne(haut, bas === "w" ? diff : -diff);      // sous l'échiquier : ce que le joueur du bas a pris
    H.innerHTML = ligne(bas, bas === "w" ? -diff : diff);
  },
  /* le panneau de côté, avec la partie « robot » quand on joue */
  rendreCote(){
    this.dessinerCote();
    const z = $("#echSide"); if (!z || this.prefs().mode === "placer") return;
    const ref = $(".echCoups", z); if (!ref) return;
    ref.insertAdjacentHTML("beforebegin", this.htmlBot()); this.brancherBot(z);
  },
  /* le rappel des règles de la partie (affiché par « ? ») */
  resumeRegles(){
    const R = this.R();
    return [R.tour ? "chacun son tour" : "sans tour", R.doublePas ? "pion : 1 ou 2 cases au départ" : "pion : 1 case", R.roque ? "roque" : "", R.ep ? "prise en passant" : "",
      R.promo === "victoire" ? "pion au bout : victoire" : R.promo === "dame" ? "promotion en dame" : "promotion au choix"].filter(Boolean).join(" · ");
  },
  dessinerCote(){
    const z = $("#echSide"); if (!z) return; const P = this.prefs(), R = P.regles, st = this.situation(P.situation), s = this.s;
    if (P.mode === "placer"){
      const outils = ["K","Q","R","B","N","P","k","q","r","b","n","p"];
      z.innerHTML = `<div class="echT">${ico("composer")} Composer une situation</div>
        <div class="echPal">${outils.map(o => `<button class="${this.outil === o ? "on" : ""}" data-o="${o}" title="${NOM_PIECE[o.toLowerCase()]} ${o === o.toUpperCase() ? "blanc" : "noir"}">${pieceSvg(o)}</button>`).join("")}
          <button class="${this.outil === "*" ? "on" : ""}" data-o="*" title="Étoile à ramasser"><span class="etl">★</span></button>
          <button class="${this.outil === "x" ? "on" : ""}" data-o="x" title="Gomme : retirer une pièce ou une étoile" aria-label="Gomme">${ico("gomme")}</button>
          <button class="${this.outil === "m" ? "on" : ""}" data-o="m" title="Main : déplacer les pièces librement (les sortir de l'échiquier pour les enlever)" aria-label="Main">${ico("main")}</button></div>
        <p class="small">Choisissez une pièce, puis cliquez sur les cases. Re-clic : la pièce est retirée.</p>
        <div class="echL"><span>Trait aux</span><span class="seg"><button class="btn${s.t === "w" ? " on" : ""}" data-t="w">Blancs</button><button class="btn${s.t === "b" ? " on" : ""}" data-t="b">Noirs</button></span></div>
        <div class="echBt"><button class="btn" id="echDep">Position de départ</button><button class="btn" id="echVid">Vider</button></div>
        <button class="btn prim echGo" id="echJouer">${ico("jouer")} Jouer cette situation</button>
        <button class="btn" id="echGarde">${ico("garder")} Garder cette situation…</button>`;
      z.querySelectorAll("[data-o]").forEach(x => x.onclick = () => { this.outil = x.dataset.o; this.rendreCote(); });
      z.querySelectorAll("[data-t]").forEach(x => x.onclick = () => { this.s.t = x.dataset.t; this.rendreCote(); });
      $("#echDep", z).onclick = () => { this.s = Moteur.lireFen(Moteur.DEPART); this.etoiles.clear(); this.rendre(); };
      $("#echVid", z).onclick = () => { this.s = Moteur.lireFen("8/8/8/8/8/8/8/8 w - - 0 1"); this.etoiles.clear(); this.rendre(); };
      $("#echJouer", z).onclick = () => this.versJouer();
      $("#echGarde", z).onclick = () => this.garder();
      return;
    }
    const nomC = c => c === "w" ? "Blancs" : "Noirs";
    const echec = R.tour && s.b.some(Boolean) && Moteur.enEchec(s, s.t);
    const nbEt = (this.init?.etoiles || []).length, nbCoups = this.hist.length;
    const sans = this.hist.map(h => h.san); let liste = "";
    if (R.tour){ const debut = this.init && Moteur.lireFen(this.init.fen).t === "b" ? 1 : 0, l = debut ? ["…", ...sans] : sans;
      for (let k = 0; k < l.length; k += 2) liste += `<span class="mn">${k / 2 + 1}.</span><span>${esc(l[k])}</span><span>${esc(l[k + 1] || "")}</span>`; }
    else liste = sans.map((x, k) => `<span class="mn">${k + 1}.</span><span class="l2">${esc(x)}</span>`).join("");
    z.innerHTML = `<div class="echT">${esc(this.init?.nom || st.nom)}</div>
      ${this.fin ? `<div class="echFin">${this.fin}</div>`
        : R.tour ? `<div class="echTrait"><i class="${s.t}"></i>Aux <b>${nomC(s.t)}</b> de jouer${echec ? ` · <b class="rouge">Échec !</b>` : ""}</div>`
        : `<div class="echTrait"><i class="libre"></i>Déplacements libres (sans tour)</div>`}
      ${nbEt ? `<div class="echEt">★ ${nbEt - this.etoiles.size} / ${nbEt} étoiles · ${nbCoups} coup${nbCoups > 1 ? "s" : ""}</div>` : ""}
      ${st.aide && !this.init?.nom ? `<p class="echAide">${esc(st.aide)}</p>` : ""}
      <div class="echCoups" id="echCoups">${liste || '<span class="small">Les coups joués s\'écrivent ici.</span>'}</div>
      <div class="echBt"><button class="btn echIc" id="echAnn" title="Annuler le dernier coup (flèche ←)" aria-label="Annuler le dernier coup"${this.hist.some(h => !h.ancien) ? "" : " disabled"}>${ico("annuler")}</button><button class="btn" id="echRec" title="Revenir au début de la situation">${ico("recommencer")} Recommencer</button></div>
`;
    $("#echAnn", z).onclick = () => this.annuler();
    $("#echRec", z).onclick = () => this.demarrer(this.init);
    const c = $("#echCoups", z); c.scrollTop = c.scrollHeight;
  },
  /* ----- souris : clic, glisser, clic droit (annotations) ----- */
  caseSous(x, y){ const e = document.elementFromPoint(x, y)?.closest?.(".sq"); return e && $("#echB")?.contains(e) ? +e.dataset.i : null; },
  brancherPlateau(b){
    b.addEventListener("contextmenu", ev => ev.preventDefault());
    b.addEventListener("pointerdown", ev => {
      if (ev.target.closest(".echPromo")) return;
      const i = this.caseSous(ev.clientX, ev.clientY); if (i == null) return;
      if (ev.button === 2){ this.droit = i; return; }
      if (ev.button !== 0) return;
      if (this.attentePromo){ this.attentePromo = null; this.rendre(); return; }
      this.prefs().mode === "placer" ? this.clicPlacer(i, ev) : this.clicJouer(i, ev);
    });
    b.addEventListener("pointerup", ev => {
      if (ev.button === 2 && this.droit != null){
        const a = this.caseSous(ev.clientX, ev.clientY), de = this.droit; this.droit = null; if (a == null) return;
        const coul = ev.shiftKey ? "b" : ev.ctrlKey ? "j" : ev.altKey ? "v" : "r";
        if (a === de){ this.cases.get(de) === coul ? this.cases.delete(de) : this.cases.set(de, coul); }
        else { const k = this.fleches.findIndex(f => f.de === de && f.a === a); k >= 0 ? this.fleches.splice(k, 1) : this.fleches.push({de, a}); }
        this.rendre();
      }
    });
  },
  peutBouger(i){
    if (this.reflexion || this.botTour()) return false;   // le robot réfléchit ou c'est à lui
    const p = this.s.b[i]; if (!p || this.fin) return false;
    return !this.R().tour || Moteur.coul(p) === this.s.t;
  },
  clicJouer(i, ev){
    const m = this.coupsSel().find(x => x.a === i);
    if (m){ this.coup(m); return; }
    if (this.peutBouger(i)){
      this.effacerAnnot(); this.sel = i; this.rendre(); this.glisser(i, ev, a => { const mm = this.coupsSel().find(x => x.a === a); if (mm) this.coup(mm); });
    } else { this.sel = null; this.effacerAnnot(); this.rendre(); }
  },
  /* pièce qui suit la souris */
  glisser(i, ev, lacher){
    const sqEl = $(`#echB .sq[data-i="${i}"]`), svgP = sqEl?.querySelector(".pc"); if (!svgP) return;
    const r = sqEl.getBoundingClientRect(), fant = svgP.cloneNode(true); fant.classList.add("echGl"); fant.style.width = fant.style.height = r.width + "px";
    document.body.append(fant); svgP.style.opacity = ".35";
    let bouge = false; const x0 = ev.clientX, y0 = ev.clientY;
    const place = e => { fant.style.left = e.clientX - r.width / 2 + "px"; fant.style.top = e.clientY - r.height / 2 + "px"; };
    place(ev); fant.style.display = "none";
    const mv = e => { if (!bouge && Math.hypot(e.clientX - x0, e.clientY - y0) > 6){ bouge = true; fant.style.display = ""; } if (bouge) place(e); };
    const up = e => { document.removeEventListener("pointermove", mv); document.removeEventListener("pointerup", up); document.removeEventListener("pointercancel", up); fant.remove(); svgP.style.opacity = "";
      if (bouge && e.type === "pointerup"){ const a = this.caseSous(e.clientX, e.clientY); if (a !== i) lacher(a); } };
    document.addEventListener("pointermove", mv); document.addEventListener("pointerup", up); document.addEventListener("pointercancel", up);
  },
  coup(m){
    const R = this.R(), autres = this.coupsSel().filter(x => x.a === m.a && x.promo);
    if (autres.length){ if (R.promo === "dame") return this.executer({...m, promo:"q"}); this.attentePromo = {...m}; return this.rendre(); }
    this.executer(m);
  },
  executer(m){
    const R = this.R(), s = this.s, p = s.b[m.de], san = Moteur.san(s, m, {...R, tour:true});
    this.hist.push({s, etoiles:new Set(this.etoiles), dernier:this.dernier, san, fin:this.fin});
    this.s = Moteur.jouer(s, m); this.dernier = {de:m.de, a:m.a}; this.sel = null; this.effacerAnnot();
    if (!R.tour) this.s.t = s.t;          // sans tour : le trait ne change pas
    let gain = false;
    if (this.etoiles.has(m.a)){ this.etoiles.delete(m.a); gain = true; }
    son(gain ? [[988,0,.1,.22],[1319,.1,.18,.22]] : m.prise ? [[300,0,.08,.25],[200,.05,.1,.2]] : [[520,0,.06,.18]]);
    this.verifierFin(m, p);
    this.sauver(); this.rendre();
    this.botJouer();   // le robot répond
  },
  verifierFin(m, p){
    const R = this.R(), s = this.s, nbEt = (this.init?.etoiles || []).length; this.fin = null;
    if (m && R.promo === "victoire" && Moteur.typ(p) === "p" && (Moteur.Rg(m.a) === 0 || Moteur.Rg(m.a) === 7)){ this.fin = `${ico("coupe")} Les <b>${Moteur.coul(p) === "w" ? "Blancs" : "Noirs"}</b> gagnent : un pion est arrivé au bout !`; return this.fete(); }
    if (nbEt && !this.etoiles.size){ this.fin = `<span class="etl">★</span> Toutes les étoiles sont ramassées en <b>${this.hist.length} coup${this.hist.length > 1 ? "s" : ""}</b> !`; return this.fete(); }
    const rois = ["w","b"].map(c => Moteur.roi(s, c) >= 0), cnt = c => s.b.filter(x => x && Moteur.coul(x) === c).length;
    const ini = Moteur.lireFen(this.init?.fen || Moteur.DEPART).b, avait = c => ini.some(x => x && Moteur.coul(x) === c);
    if (!rois[0] && !rois[1] && avait("w") && avait("b")){
      for (const c of ["w","b"]) if (!cnt(c)){ this.fin = `${ico("coupe")} Les <b>${c === "w" ? "Noirs" : "Blancs"}</b> gagnent : il n'y a plus de pièce adverse !`; return this.fete(); }
    }
    if (!R.tour) return;
    const coups = Moteur.legaux(s, R);
    if (!coups.length && cnt(s.t)){
      if (Moteur.enEchec(s, s.t)){ this.fin = `${ico("coupe")} <b>Échec et mat !</b> Les ${s.t === "w" ? "Noirs" : "Blancs"} gagnent.`; return this.fete(); }
      if (rois[s.t === "w" ? 0 : 1]){ this.fin = `${ico("egal")} <b>Pat</b> : le roi n'est pas en échec mais aucun coup n'est possible. Partie nulle.`; return; }
      this.fin = `Les ${s.t === "w" ? "Blancs" : "Noirs"} ne peuvent plus bouger.`; return;
    }
    if (rois[0] && rois[1] && Moteur.insuffisant(s)){ this.fin = `${ico("egal")} Partie nulle : il ne reste pas assez de pièces pour mater.`; return; }
    if (s.h >= 100){ this.fin = `${ico("egal")} Partie nulle : 50 coups sans prise ni mouvement de pion.`; return; }
    const cle = Moteur.fen(s, true), n = this.hist.filter(h => h.s && Moteur.fen(h.s, true) === cle).length + 1;
    if (n >= 3){ this.fin = `${ico("egal")} Partie nulle : la même position est revenue trois fois.`; }
  },
  fete(){ son([[784,0,.15,.25],[988,.15,.15,.25],[1175,.3,.3,.25]]); },
  /* annuler : contre le robot, on annule aussi sa réponse (deux coups) */
  annuler(){
    this.arreterBot(); this.annulerCoup();
    const B = this.bot(); if (B.actif && this.R().tour && this.s.t === B.couleur && this.hist.length && !this.hist.at(-1).ancien) this.annulerCoup();
    this.rendre(); this.botJouer();
  },
  annulerCoup(){
    const h = this.hist.at(-1); if (!h || h.ancien) return;
    this.hist.pop(); this.s = h.s; this.etoiles = h.etoiles; this.dernier = h.dernier; this.fin = null; this.sel = null; this.attentePromo = null; this.effacerAnnot();
    this.verifierFin(); this.sauver(); this.rendre();
  },
  /* ----- composer ----- */
  clicPlacer(i, ev){
    const o = this.outil, b = this.s.b;
    if (o === "m"){ if (!b[i]) return; this.glisser(i, ev, a => { const p = b[i]; b[i] = null; if (a != null){ b[a] = p; this.etoiles.delete(a); } this.rendre(); }); return; }
    if (o === "x"){ b[i] = null; this.etoiles.delete(i); }
    else if (o === "*"){ this.etoiles.has(i) ? this.etoiles.delete(i) : (this.etoiles.add(i), b[i] = null); }
    else {
      if (b[i] === o) b[i] = null;
      else { if ((o === "K" || o === "k") && b.includes(o)) b[b.indexOf(o)] = null;           // un seul roi par couleur
        if ((o === "P" || o === "p") && (Moteur.Rg(i) === 0 || Moteur.Rg(i) === 7)) return toast("Un pion ne peut pas être sur la première ou la dernière rangée.", "warn");
        b[i] = o; this.etoiles.delete(i); }
    }
    this.rendre();
  },
  droitsRoque(){ const b = this.s.b; this.s.c = {K:b[60] === "K" && b[63] === "R", Q:b[60] === "K" && b[56] === "R", k:b[4] === "k" && b[7] === "r", q:b[4] === "k" && b[0] === "r"}; this.s.ep = null; },
  versJouer(){
    this.droitsRoque();
    const adv = this.s.t === "w" ? "b" : "w";
    if (this.R().tour && Moteur.enEchec(this.s, adv)) return toast("Position impossible : le roi qui ne joue pas est déjà en échec.", "warn");
    this.regler(x => x.mode = "jouer");
    this.demarrer({fen:Moteur.fen(this.s), etoiles:[...this.etoiles].map(Moteur.nom), nom:"Situation composée"});
    this.rendreBarre();
  },
  async garder(){
    const nom = await Dialogue.saisir({titre:"Garder cette situation", aide:"Elle apparaîtra dans la liste « Situation », avec les règles actuelles.", placeholder:"Ex. : La tour et les 3 étoiles", ok:"Garder"});
    if (!nom?.trim()) return;
    this.droitsRoque();
    const id = "p" + Date.now().toString(36), R = this.R();
    this.regler(x => { x.perso = [...x.perso, {id, nom:nom.trim(), fen:Moteur.fen(this.s), etoiles:[...this.etoiles].map(Moteur.nom), regles:{...R}}]; x.situation = id; });
    toast(`Situation « ${esc(nom.trim())} » gardée.`); this.rendreBarre(); this.rendreCote();
  },
  async supprimerPerso(){
    const P = this.prefs(), v = P.perso.find(x => x.id === P.situation); if (!v) return;
    const ok = await Dialogue.confirmer({titre:"Supprimer cette situation ?", texte:`« ${esc(v.nom)} » sera retirée de la liste « Vos situations ».`, ok:"Supprimer"});
    if (!ok) return;
    this.regler(x => x.perso = x.perso.filter(y => y.id !== v.id));
    this.charger("depart"); this.rendreBarre();
  },
  /* ----- canevas commun des applis de Glacis (20 novembre 2026) : les modes, les règles (réglages) sont dans
     l'en-tête, c'est-à-dire la barre de menus de Glacis (ou l'en-tête de la page ouverte seule) ; la ligne d'options
     porte la situation et l'affichage à gauche, les actions à droite ----- */
  choisirMode(id){
    if (id === this.prefs().mode) return;
    if (id === "jouer") return this.versJouer();
    this.arreterBot(); this.regler(y => y.mode = "placer"); this.sel = null; this.attentePromo = null; this.rendreBarre(); this.rendre();
  },
  rendreBarre(){
    const o = $("#options"), d = $("#droite"); if (!o) return;
    const P = this.prefs(), sel = P.situation, perso = P.perso.some(v => v.id === sel);
    Canevas.mode(P.mode);
    o.innerHTML = `<label class="cvG"><span class="cvNom">Situation</span><select class="cvSel" id="echSit"><optgroup label="Situations">${Object.entries(ECH_SITUATIONS).map(([k, v]) => `<option value="${k}"${k === sel ? " selected" : ""}>${esc(v.nom)}</option>`).join("")}</optgroup>
        ${P.perso.length ? `<optgroup label="Vos situations">${P.perso.map(v => `<option value="${esc(v.id)}"${v.id === sel ? " selected" : ""}>${esc(v.nom)}</option>`).join("")}</optgroup>` : ""}</select></label>
      ${perso ? `<button type="button" class="cvBtn" id="echSup" title="Retirer cette situation de « Vos situations »">Retirer</button>` : ""}
      <span class="cvG"><span class="cvNom">Afficher</span>
        <label class="cvPast"><input type="checkbox" id="echCp"${P.coups ? " checked" : ""}>coups possibles</label>
        <label class="cvPast" title="Les cases que la pièce choisie attaque"><input type="checkbox" id="echCt"${P.controle ? " checked" : ""}>cases contrôlées</label>
        <label class="cvPast"><input type="checkbox" id="echCo"${P.coord ? " checked" : ""}>coordonnées</label></span>`;
    d.innerHTML = `<button type="button" class="cvBtn" id="echEff" title="Effacer les flèches et les cases colorées (clic droit sur l'échiquier pour en tracer)"${this.fleches.length || this.cases.size ? "" : " hidden"}>${ico("fermer")} Flèches</button>
      <button type="button" class="cvBtn" id="echRet" title="Tourner l'échiquier (voir du côté des Noirs)">${ico("retourner")} Retourner l'échiquier</button>`;
    $("#echSit", o).onchange = ev => { this.charger(ev.target.value); this.rendreBarre(); };
    $("#echSup", o)?.addEventListener("click", () => this.supprimerPerso());
    const ck = (id, k) => $(id, o).onchange = ev => { this.regler(x => x[k] = ev.target.checked); this.rendre(); };
    ck("#echCp", "coups"); ck("#echCt", "controle"); ck("#echCo", "coord");
    $("#echRet", d).onclick = () => { this.regler(x => x.sens = x.sens === "w" ? "b" : "w"); this.rendre(); };
    $("#echEff", d).onclick = () => { this.effacerAnnot(); this.rendre(); };
  },
  async dialogueRegles(){
    const R = this.R();
    const r = await Dialogue.ouvrir(`<h3>Règles du jeu</h3><p class="small">Activez les règles au fur et à mesure qu'elles sont apprises. L'échec, le mat et le pat s'appliquent dès que les deux rois sont sur l'échiquier.</p>
      <div class="echRg">
        <label><input type="checkbox" id="rgT"${R.tour ? " checked" : ""}><span><b>Chacun son tour</b> <span class="small">(décoché : on déplace les pièces librement, pour les exercices)</span></span></label>
        <label><input type="checkbox" id="rgD"${R.doublePas ? " checked" : ""}><span><b>Le pion peut avancer de 2 cases</b> à son premier coup</span></label>
        <label><input type="checkbox" id="rgE"${R.ep ? " checked" : ""}><span><b>Prise en passant</b></span></label>
        <label><input type="checkbox" id="rgR"${R.roque ? " checked" : ""}><span><b>Roque</b></span></label>
        <label class="ligne"><b>Pion arrivé au bout</b> <select id="rgP"><option value="choix"${R.promo === "choix" ? " selected" : ""}>il se transforme : on choisit la pièce</option><option value="dame"${R.promo === "dame" ? " selected" : ""}>il devient une dame</option><option value="victoire"${R.promo === "victoire" ? " selected" : ""}>il fait gagner la partie (mini-jeu)</option></select></label>
      </div>
      <p class="astuce">Clic droit sur l'échiquier : une case colorée (clic sur place) ou une flèche (en glissant). Avec Maj : bleu, Ctrl : jaune, Alt : vert. Flèche ← : annuler le dernier coup.</p>
      <div class="dlgB"><button class="btn" data-x>Annuler</button><button class="btn prim" data-ok>Appliquer</button></div>`, (d, fermer) => {
      $("[data-x]", d).onclick = () => fermer(null);
      $("[data-ok]", d).onclick = () => fermer({tour:$("#rgT", d).checked, doublePas:$("#rgD", d).checked, ep:$("#rgE", d).checked, roque:$("#rgR", d).checked, promo:$("#rgP", d).value});
    });
    if (!r) return;
    this.arreterBot(); this.regler(x => x.regles = r); this.sel = null; this.verifierFin(); this.sauver(); this.rendre(); this.botJouer();
  },
  touche(ev){
    if (document.querySelector("dialog[open]") || ev.target.closest?.("input, select, textarea")) return false;
    if (this.prefs().mode === "jouer" && (ev.key === "ArrowLeft" || ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "z"))){ this.annuler(); return true; }
    if (ev.key === "Escape" && (this.sel != null || this.attentePromo)){ this.sel = null; this.attentePromo = null; this.rendre(); return true; }
    return false;
  },
  /* ----- le robot adversaire (moteur : robot.js) ----- */
  reflexion:false, botId:0, _w:null,
  bot(){ return {actif:false, niveau:1, couleur:"b", ...(this.prefs().bot || {})}; },
  reglerBot(fn){ this.regler(x => { x.bot = {...this.bot()}; fn(x.bot); }); },
  botTour(){ const B = this.bot(); return B.actif && this.R().tour && !this.fin && this.s && this.s.t === B.couleur && this.prefs().mode === "jouer"; },
  travailleur(){
    if (this._w !== null) return this._w;
    try { const src = `const Moteur = (${fabriqueMoteur.toString()})();\n${chercherCoup.toString()}\nonmessage = e => postMessage({id:e.data.id, m:chercherCoup(Moteur, e.data.fen, e.data.R, e.data.niveau)});`;
      this._w = new Worker(URL.createObjectURL(new Blob([src], {type:"text/javascript"}))); }
    catch (e) { console.warn("robot : pas de Worker", e); this._w = false; }
    return this._w;
  },
  botJouer(){
    if (!this.botTour() || this.reflexion) return;
    this.reflexion = true; this.sel = null; this.rendreCote();
    const id = ++this.botId, t0 = Date.now(), fen = Moteur.fen(this.s), R = this.R(), niveau = this.bot().niveau;
    const fini = m => {
      if (id !== this.botId) return;
      setTimeout(() => {
        if (id !== this.botId) return; this.reflexion = false;
        const mm = m && Moteur.legaux(this.s, this.R()).find(x => x.de === m.de && x.a === m.a && (x.promo || null) === (m.promo || null));
        if (mm) this.executer(mm); else this.rendreCote();
      }, Math.max(0, 650 - (Date.now() - t0)));
    };
    const w = this.travailleur();
    if (w){ w.onmessage = e => { if (e.data.id === id) fini(e.data.m); }; w.onerror = e => { console.warn(e); this._w = false; fini(chercherCoup(Moteur, fen, R, niveau)); };
      w.postMessage({id, fen, R, niveau}); }
    else setTimeout(() => fini(chercherCoup(Moteur, fen, R, niveau)), 30);
  },
  arreterBot(){ this.botId++; this.reflexion = false; },
  htmlBot(){
    const B = this.bot();
    if (!this.R().tour) return `<p class="small echBotOff">${ico("robot")} Le robot joue seulement quand « chacun son tour » est activé (Règles du jeu).</p>`;
    return `<div class="echBot"><div class="echL"><span>Adversaire</span><span class="seg"><button class="btn${B.actif ? "" : " on"}" data-bot="0">${ico("deux")} Deux joueurs</button><button class="btn${B.actif ? " on" : ""}" data-bot="1">${ico("robot")} Le robot</button></span></div>
      ${B.actif ? `<div class="echL"><select id="echNiv">${NIVEAUX_BOT.map(([n, nom, d]) => `<option value="${n}"${B.niveau === n ? " selected" : ""}>${nom} : ${d}</option>`).join("")}</select></div>
        <div class="echL"><span>Il joue les</span><span class="seg"><button class="btn${B.couleur === "b" ? " on" : ""}" data-bc2="b">Noirs</button><button class="btn${B.couleur === "w" ? " on" : ""}" data-bc2="w">Blancs</button></span></div>
        ${this.reflexion ? `<div class="echRefl">${ico("robot")} Le robot réfléchit<span class="pts"><i>.</i><i>.</i><i>.</i></span></div>` : ""}` : ""}</div>`;
  },
  brancherBot(z){
    z.querySelectorAll("[data-bot]").forEach(x => x.onclick = () => { this.reglerBot(b => b.actif = x.dataset.bot === "1"); this.arreterBot(); this.rendreCote(); this.botJouer(); });
    $("#echNiv", z)?.addEventListener("change", ev => { this.reglerBot(b => b.niveau = +ev.target.value); this.arreterBot(); this.rendreCote(); this.botJouer(); });
    z.querySelectorAll("[data-bc2]").forEach(x => x.onclick = () => { this.reglerBot(b => b.couleur = x.dataset.bc2);
      if ((x.dataset.bc2 === "w") !== (this.prefs().sens === "b")) this.regler(y => y.sens = x.dataset.bc2 === "w" ? "b" : "w");     // le joueur humain en bas
      this.arreterBot(); this.rendre(); this.botJouer(); });
  },
};

/* « ? » : le rappel des règles de la partie, et les gestes utiles (panneau du canevas, sous le bouton) */
function ouvrirAide(pos){
  Canevas.panneau(`<h3>Les règles de cette partie</h3>
    <p>${esc(Echecs.resumeRegles())}.</p>
    <p class="cvNote">On change les règles avec l'écrou. Pour jouer : cliquer une pièce puis sa case d'arrivée, ou la glisser.<br>Clic droit sur l'échiquier : une case colorée (clic sur place) ou une flèche (en glissant). Avec Maj : bleu, Ctrl : jaune, Alt : vert. Flèche ← : annuler le dernier coup.</p>`, pos);
}

/* ---------- démarrage ---------- */
(async () => {
  await Donnees.demarrer();
  Echecs.P = Echecs.normaliser(await Donnees.lire());
  document.body.dataset.enregistrement = Donnees.pont ? "classe" : "navigateur";
  await Canevas.monter({
    nom:"Échecs", icone:document.getElementById("iconeEchecs")?.innerHTML || "",
    modes:[{id:"jouer", nom:"Jouer", icone:"lectureMedia"}, {id:"placer", nom:"Composer", icone:"crayonEdit"}], mode:Echecs.prefs().mode,
    surMode:id => Echecs.choisirMode(id),
    reglages:{libelle:"Règles du jeu", ouvrir:() => Echecs.dialogueRegles()},
    aide:{libelle:"Aide", ouvrir:pos => ouvrirAide(pos)},
  });
  const credit = document.querySelector(".cvCredit");
  if (credit) credit.title = Donnees.pont ? "Parties et situations enregistrées dans le dossier de la classe." : "Ouverte hors de Glacis : parties et situations enregistrées dans ce navigateur.";
  Echecs.monter();
})();
