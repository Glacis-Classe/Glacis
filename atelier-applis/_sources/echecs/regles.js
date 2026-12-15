/* =====================================================================
   ÉCHECS : moteur de règles (coups légaux, échec, mat, pat, roque,
   prise en passant, promotion, nulles) · notation française
   Case : 0 = a8 … 63 = h1 · pièces « FEN » : PNBRQK blancs, pnbrqk noirs
   © 2026 Franck VARAULT — licence GNU GPL version 3 ou ultérieure
   (SPDX : GPL-3.0-or-later).
   ===================================================================== */
function fabriqueMoteur(){
  const coul = p => p ? (p === p.toUpperCase() ? "w" : "b") : null;
  const typ = p => p ? p.toLowerCase() : null;
  const F = i => i & 7, Rg = i => i >> 3;
  const nom = i => "abcdefgh"[F(i)] + (8 - Rg(i));
  const idx = n => (8 - +n[1]) * 8 + "abcdefgh".indexOf(n[0]);
  const DEPART = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  const REGLES = {tour:true, doublePas:true, ep:true, roque:true, promo:"choix"};
  function lireFen(fen){
    const [pos, t = "w", c = "-", ep = "-", h = "0", n = "1"] = fen.trim().split(/\s+/);
    const b = []; for (const ch of pos.replace(/\//g, "")) { if (/\d/.test(ch)) for (let k = 0; k < +ch; k++) b.push(null); else b.push(ch); }
    while (b.length < 64) b.push(null);
    return {b:b.slice(0, 64), t, c:{K:c.includes("K"), Q:c.includes("Q"), k:c.includes("k"), q:c.includes("q")}, ep:ep === "-" ? null : idx(ep), h:+h || 0, n:+n || 1};
  }
  function fen(s, court){
    let o = ""; for (let r = 0; r < 8; r++){ let v = 0; for (let f = 0; f < 8; f++){ const p = s.b[r * 8 + f]; if (!p) v++; else { if (v) o += v; v = 0; o += p; } } if (v) o += v; if (r < 7) o += "/"; }
    const c = (s.c.K ? "K" : "") + (s.c.Q ? "Q" : "") + (s.c.k ? "k" : "") + (s.c.q ? "q" : "") || "-";
    const base = `${o} ${s.t} ${c} ${s.ep == null ? "-" : nom(s.ep)}`;
    return court ? base : `${base} ${s.h} ${s.n}`;
  }
  const cloner = s => ({b:s.b.slice(), t:s.t, c:{...s.c}, ep:s.ep, h:s.h, n:s.n});
  const N_OFF = [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];
  const K_OFF = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  const DIAG = [[1,1],[1,-1],[-1,1],[-1,-1]], DROIT = [[1,0],[-1,0],[0,1],[0,-1]];
  const dans = (f, r) => f >= 0 && f < 8 && r >= 0 && r < 8;
  /* la case i est-elle attaquée par la couleur c ? */
  function attaquee(s, i, c){
    const f = F(i), r = Rg(i), b = s.b, up = c === "w" ? 1 : -1;   // un pion blanc attaque vers le haut (r - 1)
    for (const df of [-1, 1]){ const ff = f + df, rr = r + up; if (dans(ff, rr)){ const p = b[rr * 8 + ff]; if (p && coul(p) === c && typ(p) === "p") return true; } }
    for (const [df, dr] of N_OFF){ const ff = f + df, rr = r + dr; if (dans(ff, rr)){ const p = b[rr * 8 + ff]; if (p && coul(p) === c && typ(p) === "n") return true; } }
    for (const [df, dr] of K_OFF){ const ff = f + df, rr = r + dr; if (dans(ff, rr)){ const p = b[rr * 8 + ff]; if (p && coul(p) === c && typ(p) === "k") return true; } }
    for (const [dirs, t] of [[DIAG, "b"], [DROIT, "r"]]) for (const [df, dr] of dirs){
      let ff = f + df, rr = r + dr;
      while (dans(ff, rr)){ const p = b[rr * 8 + ff]; if (p){ if (coul(p) === c && (typ(p) === t || typ(p) === "q")) return true; break; } ff += df; rr += dr; }
    }
    return false;
  }
  const roi = (s, c) => s.b.indexOf(c === "w" ? "K" : "k");
  const enEchec = (s, c) => { const k = roi(s, c); return k >= 0 && attaquee(s, k, c === "w" ? "b" : "w"); };
  /* coups « possibles » d'une pièce, sans vérifier la mise en échec de son roi */
  function pseudo(s, i, R = REGLES){
    const p = s.b[i]; if (!p) return [];
    const c = coul(p), t = typ(p), f = F(i), r = Rg(i), b = s.b, out = [], adv = c === "w" ? "b" : "w";
    const ajoute = (a, x = {}) => out.push({de:i, a, ...x});
    if (t === "p"){
      const dir = c === "w" ? -1 : 1, depart = c === "w" ? 6 : 1, dern = c === "w" ? 0 : 7;
      const promo = (a, x = {}) => { if (Rg(a) === dern && R.promo !== "victoire") for (const q of ["q","r","b","n"]) ajoute(a, {...x, promo:q}); else ajoute(a, x); };
      const r1 = r + dir;
      if (dans(f, r1) && !b[r1 * 8 + f]){
        promo(r1 * 8 + f);
        const r2 = r + 2 * dir;
        if (R.doublePas && r === depart && !b[r2 * 8 + f]) ajoute(r2 * 8 + f, {double:true});
      }
      for (const df of [-1, 1]){ const ff = f + df; if (!dans(ff, r1)) continue; const a = r1 * 8 + ff;
        if (b[a] && coul(b[a]) === adv) promo(a, {prise:b[a]});
        else if (R.ep && s.ep === a && !b[a]) ajoute(a, {ep:true, prise:b[r * 8 + ff]}); }
      return out;
    }
    if (t === "n" || t === "k"){
      for (const [df, dr] of t === "n" ? N_OFF : K_OFF){ const ff = f + df, rr = r + dr; if (!dans(ff, rr)) continue; const a = rr * 8 + ff;
        if (!b[a]) ajoute(a); else if (coul(b[a]) === adv) ajoute(a, {prise:b[a]}); }
      if (t === "k" && R.roque && i === (c === "w" ? 60 : 4)){
        const K = c === "w" ? "K" : "k", Q = c === "w" ? "Q" : "q", T = c === "w" ? "R" : "r";
        if (s.c[K] && b[i + 3] === T && !b[i + 1] && !b[i + 2] && !attaquee(s, i, adv) && !attaquee(s, i + 1, adv) && !attaquee(s, i + 2, adv)) ajoute(i + 2, {roque:"k"});
        if (s.c[Q] && b[i - 4] === T && !b[i - 1] && !b[i - 2] && !b[i - 3] && !attaquee(s, i, adv) && !attaquee(s, i - 1, adv) && !attaquee(s, i - 2, adv)) ajoute(i - 2, {roque:"q"});
      }
      return out;
    }
    const dirs = t === "b" ? DIAG : t === "r" ? DROIT : [...DIAG, ...DROIT];
    for (const [df, dr] of dirs){ let ff = f + df, rr = r + dr;
      while (dans(ff, rr)){ const a = rr * 8 + ff; if (!b[a]) ajoute(a); else { if (coul(b[a]) === adv) ajoute(a, {prise:b[a]}); break; } ff += df; rr += dr; } }
    return out;
  }
  function jouer(s, m){
    const n = cloner(s), p = n.b[m.de], c = coul(p), t = typ(p);
    n.b[m.a] = m.promo ? (c === "w" ? m.promo.toUpperCase() : m.promo) : p; n.b[m.de] = null;
    if (m.ep) n.b[m.a + (c === "w" ? 8 : -8)] = null;
    if (m.roque === "k"){ n.b[m.de + 1] = n.b[m.de + 3]; n.b[m.de + 3] = null; }
    if (m.roque === "q"){ n.b[m.de - 1] = n.b[m.de - 4]; n.b[m.de - 4] = null; }
    if (t === "k"){ if (c === "w") n.c.K = n.c.Q = false; else n.c.k = n.c.q = false; }
    for (const [sq, k] of [[63,"K"],[56,"Q"],[7,"k"],[0,"q"]]) if (m.de === sq || m.a === sq) n.c[k] = false;
    n.ep = m.double ? (m.de + m.a) / 2 : null;
    n.h = t === "p" || m.prise ? 0 : s.h + 1;
    if (c === "b") n.n = s.n + 1;
    n.t = c === "w" ? "b" : "w";
    return n;
  }
  /* coups légaux : le roi de celui qui joue ne doit pas rester en échec (s'il y a un roi) */
  function legaux(s, R = REGLES, de = null, couleur = null){
    const out = [];
    for (let i = 0; i < 64; i++){
      const p = s.b[i]; if (!p || (de != null && i !== de)) continue;
      const c = coul(p); if (couleur ? c !== couleur : (R.tour && c !== s.t)) continue;
      for (const m of pseudo(s, i, R)){ const n = jouer(s, m); if (!enEchec(n, c)) out.push(m); }
    }
    return out;
  }
  const LETTRE = {k:"R", q:"D", r:"T", b:"F", n:"C", p:""};
  function san(s, m, R = REGLES){
    const p = s.b[m.de], t = typ(p), c = coul(p);
    let o;
    if (m.roque) o = m.roque === "k" ? "O-O" : "O-O-O";
    else {
      o = LETTRE[t];
      if (t === "p"){ if (m.prise) o += "abcdefgh"[F(m.de)] + "x"; }
      else {
        const autres = legaux(s, {...R, tour:false}, null, c).filter(x => x.a === m.a && x.de !== m.de && s.b[x.de] === p);
        if (autres.length){ const memeF = autres.some(x => F(x.de) === F(m.de)), memeR = autres.some(x => Rg(x.de) === Rg(m.de));
          o += !memeF ? "abcdefgh"[F(m.de)] : !memeR ? (8 - Rg(m.de)) : nom(m.de); }
        if (m.prise) o += "x";
      }
      o += nom(m.a);
      if (m.promo) o += "=" + LETTRE[m.promo];
    }
    const n = jouer(s, m), adv = c === "w" ? "b" : "w";
    if (enEchec(n, adv)) o += legaux(n, {...R, tour:true}, null, adv).length ? "+" : "#";
    return o;
  }
  /* matériel insuffisant pour mater (avec les deux rois) */
  function insuffisant(s){
    const p = s.b.filter(Boolean).map(x => x.toLowerCase()).filter(x => x !== "k");
    return p.length === 0 || (p.length === 1 && (p[0] === "b" || p[0] === "n"));
  }
  /* cases contrôlées (attaquées) par la pièce en i */
  function controle(s, i){
    const p = s.b[i]; if (!p) return [];
    const c = coul(p), t = typ(p), f = F(i), r = Rg(i), out = [];
    if (t === "p"){ const rr = r + (c === "w" ? -1 : 1); for (const df of [-1, 1]) if (dans(f + df, rr)) out.push(rr * 8 + f + df); return out; }
    if (t === "n" || t === "k"){ for (const [df, dr] of t === "n" ? N_OFF : K_OFF) if (dans(f + df, r + dr)) out.push((r + dr) * 8 + f + df); return out; }
    for (const [df, dr] of t === "b" ? DIAG : t === "r" ? DROIT : [...DIAG, ...DROIT]){ let ff = f + df, rr = r + dr;
      while (dans(ff, rr)){ out.push(rr * 8 + ff); if (s.b[rr * 8 + ff]) break; ff += df; rr += dr; } }
    return out;
  }
  /* comptage de positions (vérification du moteur) */
  function perft(s, d, R = REGLES){ if (!d) return 1; let n = 0; for (const m of legaux(s, R)) n += perft(jouer(s, m), d - 1, R); return n; }
  return {controle, lireFen, fen, jouer, legaux, pseudo, san, enEchec, attaquee, roi, insuffisant, perft, coul, typ, nom, idx, F, Rg, DEPART, REGLES, LETTRE};
}
const Moteur = fabriqueMoteur();

