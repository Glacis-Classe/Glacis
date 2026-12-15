/* =====================================================================
   ÉCHECS : le robot adversaire. Recherche alpha-bêta (négamax) avec
   quiescence, tables de position des pièces, cinq niveaux.
   chercherCoup n'utilise que ses paramètres : il tourne dans un Worker.
   © 2026 Franck VARAULT — licence GNU GPL version 3 ou ultérieure
   (SPDX : GPL-3.0-or-later).
   Tables de position (PST) et valeurs des pièces : « Simplified Evaluation
   Function » de Tomasz Michniewski (Chess Programming Wiki), publiée pour
   être réutilisée.
   ===================================================================== */
function chercherCoup(M, fen, R, niveau){
  const s0 = M.lireFen(fen); R = {...R, tour:true};
  const coups0 = M.legaux(s0, R); if (!coups0.length) return null;
  const hasard = l => l[Math.floor(Math.random() * l.length)];
  const pick = m => ({de:m.de, a:m.a, promo:m.promo || null});
  if (niveau <= 1){                     // débutant : au hasard, avec un faible pour les prises
    const prises = coups0.filter(m => m.prise);
    return pick(prises.length && Math.random() < .45 ? hasard(prises) : hasard(coups0));
  }
  const VAL = {p:100, n:320, b:330, r:500, q:900, k:0};
  const PST = {
    p:[0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
    n:[-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
    b:[-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
    r:[0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
    q:[-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
    k:[-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20],
    kf:[-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50],
  };
  const GAIN = 90000, MAT = 100000;
  const victoire = R.promo === "victoire";
  const sansRois = s0.b.indexOf("K") < 0 && s0.b.indexOf("k") < 0;
  function evaluer(s){
    let sc = 0, lourdes = 0;
    for (const p of s.b) if (p && "qQrR".includes(p)) lourdes++;
    const finale = lourdes <= 2;
    for (let i = 0; i < 64; i++){
      const p = s.b[i]; if (!p) continue;
      const c = M.coul(p), t = M.typ(p), ii = c === "w" ? i : (7 - (i >> 3)) * 8 + (i & 7);
      let v = VAL[t] + ((t === "k" && finale ? PST.kf : PST[t])[ii] || 0);
      if (t === "p" && (victoire || sansRois)){ const av = c === "w" ? 6 - (i >> 3) : (i >> 3) - 1; v += av * av * 14; }
      sc += c === "w" ? v : -v;
    }
    /* finale roi seul : pousser le roi adverse vers le bord */
    if (!sansRois){
      const mat = c => s.b.reduce((t, p) => t + (p && M.coul(p) === c ? VAL[M.typ(p)] : 0), 0), mw = mat("w"), mb = mat("b");
      if (Math.abs(mw - mb) >= 400 && Math.min(mw, mb) === 0){
        const fort = mw > mb ? "w" : "b", faible = fort === "w" ? "b" : "w", kf = M.roi(s, faible), kF = M.roi(s, fort);
        if (kf >= 0 && kF >= 0){ const f = kf & 7, r = kf >> 3, centre = Math.max(3 - f, f - 4) + Math.max(3 - r, r - 4);
          const dist = Math.abs(f - (kF & 7)) + Math.abs(r - (kF >> 3)); const bonus = centre * 30 + (14 - dist) * 12; sc += fort === "w" ? bonus : -bonus; }
      }
    }
    return s.t === "w" ? sc : -sc;
  }
  /* fins de partie propres aux mini-jeux (score pour celui qui a le trait) */
  function terminal(s, ply){
    if (victoire) for (let f = 0; f < 8; f++){
      if (s.b[f] === "P") return (s.t === "w" ? 1 : -1) * (GAIN - ply);
      if (s.b[56 + f] === "p") return (s.t === "b" ? 1 : -1) * (GAIN - ply);
    }
    if (sansRois){
      const n = c => s.b.some(p => p && M.coul(p) === c);
      if (!n(s.t)) return -(GAIN - ply);
      if (!n(s.t === "w" ? "b" : "w")) return GAIN - ply;
    }
    return null;
  }
  const ordre = l => l.sort((x, y) => ((y.prise ? 10 * VAL[M.typ(y.prise)] : 0) + (y.promo ? 800 : 0)) - ((x.prise ? 10 * VAL[M.typ(x.prise)] : 0) + (x.promo ? 800 : 0)));
  let noeuds = 0, limite = Infinity, stop = false;
  function quies(s, a, b, ply, d){
    const t = terminal(s, ply); if (t !== null) return t;
    const pose = evaluer(s); if (pose >= b) return b; if (pose > a) a = pose; if (d <= 0) return a;
    for (const m of ordre(M.legaux(s, R).filter(m => m.prise || m.promo === "q"))){
      const v = -quies(M.jouer(s, m), -b, -a, ply + 1, d - 1);
      if (v >= b) return b; if (v > a) a = v;
    }
    return a;
  }
  function nega(s, d, a, b, ply, qd){
    if ((++noeuds & 255) === 0 && Date.now() > limite) stop = true;
    if (stop) return 0;
    const t = terminal(s, ply); if (t !== null) return t;
    if (d === 0) return quies(s, a, b, ply, qd);
    const l = M.legaux(s, R);
    if (!l.length) return M.enEchec(s, s.t) ? -(MAT - ply) : 0;
    for (const m of ordre(l)){
      const v = -nega(M.jouer(s, m), d - 1, -b, -a, ply + 1, qd);
      if (v >= b) return b; if (v > a) a = v;
    }
    return a;
  }
  const reglage = {2:{d:1, q:0, bruit:90}, 3:{d:2, q:2, bruit:30}, 4:{d:3, q:4, bruit:8}, 5:{d:5, q:6, bruit:0, temps:2500}}[niveau] || {d:2, q:2, bruit:30};
  let meilleur = ordre(coups0.slice());
  limite = reglage.temps ? Date.now() + reglage.temps : Infinity;
  let choix = meilleur[0];
  for (let d = 1; d <= reglage.d; d++){
    const notes = [];
    for (const m of meilleur){
      const v = -nega(M.jouer(s0, m), d - 1, -Infinity, Infinity, 1, reglage.q);
      if (stop) break;
      notes.push({m, v:v + (Math.random() * 2 - 1) * reglage.bruit});
      if (v >= GAIN - 50) break;                                  // gain immédiat trouvé
    }
    if (stop && d > 1) break;
    notes.sort((x, y) => y.v - x.v);
    meilleur = [...notes.map(x => x.m), ...meilleur.filter(m => !notes.some(x => x.m === m))];
    choix = notes[0]?.m || choix;
    if (stop) break;
  }
  return pick(choix);
}

const NIVEAUX_BOT = [[1,"Débutant","joue un peu au hasard"],[2,"Facile","prend ce qui traîne"],[3,"Moyen","réfléchit 2 coups à l'avance"],[4,"Fort","réfléchit 3 coups à l'avance"],[5,"Expert","réfléchit jusqu'à 2 secondes"]];
