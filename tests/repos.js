/* Pauses élastiques (tests/commun.py, durcissement du 21 novembre 2026).
   Injecté dans chaque page de test avant le chargement de Glacis. Il ne change rien à ce que fait la page : il note
   seulement ce qui est en cours, pour répondre à une question : « la page a-t-elle fini ce qu'une pause de N ms, qui
   vient de s'écouler, lui laissait le temps de faire ? ».

   Pourquoi. Un scénario écrit « clic, pause de 500 ms, vérification ». Sur une machine libre, 500 ms suffisent
   largement. Quand la machine est chargée (suite complète, plusieurs navigateurs), la page prend du retard : le
   minuteur part tard, l'animation d'ouverture n'est pas finie, la mesure est faite sur une fenêtre encore en train de
   grandir. Le scénario échoue « au hasard », puis réussit relancé seul. La pause de tests/commun.py dure donc toujours
   ses N ms, PUIS se prolonge tant que la page est en retard (au plus quelques secondes) :
   - un minuteur (setTimeout) qui devait partir avant la fin de la pause n'est pas encore parti ;
   - un minuteur très court (100 ms au plus) attend : c'est presque toujours la suite immédiate d'un travail en retard
     (« donner le curseur au titre dans 30 ms » après avoir redessiné un panneau), sauf dans une boucle de minuteurs
     qui se relancent l'un l'autre, qu'on n'attend pas ;
   - une répétition (setInterval) n'a pas fait tous les tours que la pause lui garantissait (une pause de 1 200 ms
     voit passer le top de l'horloge commune, coeur/cadence.js, toutes les 1 000 ms : c'est lui qui redessine
     « En ce moment »), ou elle est en retard d'un tour ;
   - une image d'animation demandée (requestAnimationFrame) attend encore, hors des boucles continues (une simulation
     qui redemande une image à chaque image n'est pas un retard : on ne l'attend pas) ;
   - une animation ou une transition courte est en cours (pas celle qui recommence sans cesse sur le même élément,
     comme la barre d'un minuteur relancée chaque seconde : seule la première compte) ;
   - une tâche de l'horloge commune de Glacis (coeur/cadence.js : la boucle de la journée, chaque seconde) devait
     passer avant la fin de la pause et n'est pas passée. Compter les tours de l'horloge ne suffit pas : quand un tour
     arrive en retard, Cadence saute le suivant (moins d'une seconde depuis le précédent) et la boucle ne repasse que
     deux secondes plus tard ;
   - la page n'a pas encore affiché une image depuis la fin de la pause : c'est en affichant une image que le
     navigateur distribue les événements de fin d'animation, qui retirent souvent un élément (une fenêtre qui se
     ferme, un widget retiré) ;
   - une lecture ou une écriture est en cours (fichiers du dossier, IndexedDB, fetch, Blob) ;
   - une image (depuis moins de 2 s) ou une police charge encore ; la page défile, ou un défilement doux demandé n'a pas encore commencé ;
     la page charge ou s'en va.
   Ce qui n'est PAS un retard, exprès : une simulation en mouvement (coeur/physique.js redemande une image à chaque
   image) et, plus généralement, une page qui change. Un scénario qui a besoin qu'une simulation soit posée l'attend
   lui-même (jusqua de tests/commun.py) ; d'autres vérifient justement ce qui se passe pendant le mouvement.
   Une pause ne raccourcit jamais. Les promesses rendues à Glacis sont des copies fidèles (même valeur, même refus). */
(() => {
  if (window.__repos) return;
  const W = window;
  // horloge native, prise avant toute fausse horloge (page.clock de Playwright remplace performance et Date, et
  // programme lui-même des minuteurs : sans garde, il se rappellerait à travers nos enveloppes)
  const perf = W.performance,
    pnow = perf && perf.now;
  const maintenant = () => {
    try {
      return pnow.call(perf);
    } catch (e) {
      return Date.now();
    }
  };
  const ANIM_COURTE = 5000; // au-delà (décompte, décor), une animation n'est pas « un retard »
  const DEFILE = 80; // ms sans défilement
  const minuteurs = new Map(); // id -> {du, court} (setTimeout) ou {periode, cree, tirs : heures des derniers tours} (setInterval)
  const COURT = 100; // ms : un minuteur plus court est « la suite immédiate »
  const TOURS = 6; // tours gardés par répétition
  const images = new Map(); // id -> profondeur (0 : demandée hors d'une image ; 1, 2… : demandée pendant une image)
  let lectures = 0,
    dernierDefil = -1e9,
    defilDemande = 0;
  let dedans = false,
    partant = false,
    profondeur = -1,
    chaine = -1; // profondeur : images ; chaine : minuteurs
  const st = W.setTimeout,
    ct = W.clearTimeout,
    si = W.setInterval,
    ci = W.clearInterval;
  const ra = W.requestAnimationFrame,
    ca = W.cancelAnimationFrame;

  W.setTimeout = function (f, d, ...a) {
    if (typeof f !== "function" || dedans) return st.call(W, f, d, ...a);
    dedans = true;
    try {
      const delai = Math.max(0, +d || 0),
        c = chaine + 1; // c : 0 hors d'un minuteur ; 1, 2… : relancé depuis un minuteur
      let id;
      id = st.call(
        W,
        function () {
          minuteurs.delete(id);
          const avant = chaine;
          chaine = c;
          try {
            return f.apply(this, arguments);
          } finally {
            chaine = avant;
          }
        },
        d,
        ...a
      );
      minuteurs.set(id, { du: maintenant() + delai, court: delai <= COURT && c < 3 });
      return id;
    } finally {
      dedans = false;
    }
  };
  W.setInterval = function (f, d, ...a) {
    if (typeof f !== "function" || dedans) return si.call(W, f, d, ...a);
    dedans = true;
    try {
      const e = { periode: Math.max(4, +d || 0), cree: maintenant(), tirs: [] };
      const id = si.call(
        W,
        function () {
          e.tirs.push(maintenant());
          if (e.tirs.length > TOURS) e.tirs.shift();
          return f.apply(this, arguments);
        },
        d,
        ...a
      );
      minuteurs.set(id, e);
      return id;
    } finally {
      dedans = false;
    }
  };
  W.clearTimeout = function (id) {
    minuteurs.delete(id);
    return ct.call(W, id);
  };
  W.clearInterval = function (id) {
    minuteurs.delete(id);
    return ci.call(W, id);
  };
  W.requestAnimationFrame = function (f) {
    const p = profondeur + 1;
    let id;
    id = ra.call(W, function (t) {
      images.delete(id);
      const avant = profondeur;
      profondeur = p;
      try {
        return f(t);
      } finally {
        profondeur = avant;
      }
    });
    images.set(id, p);
    return id;
  };
  W.cancelAnimationFrame = function (id) {
    images.delete(id);
    return ca.call(W, id);
  };

  // promesses : la page reçoit une copie fidèle ; on compte ce qui n'est pas encore réglé
  const promesses = (proto, noms) => {
    if (!proto) return;
    for (const n of noms) {
      const f = proto[n];
      if (typeof f !== "function") continue;
      proto[n] = function (...a) {
        const r = f.apply(this, a);
        if (!r || typeof r.then !== "function") return r;
        lectures++;
        return r.then(
          v => {
            lectures--;
            return v;
          },
          e => {
            lectures--;
            throw e;
          }
        );
      };
    }
  };
  promesses(W.FileSystemFileHandle?.prototype, ["getFile", "createWritable"]);
  promesses(W.FileSystemWritableFileStream?.prototype, ["write", "close", "truncate", "seek", "abort"]);
  promesses(W.FileSystemDirectoryHandle?.prototype, ["getFileHandle", "getDirectoryHandle", "removeEntry", "resolve"]);
  promesses(W.Blob?.prototype, ["text", "arrayBuffer"]);
  promesses(W, ["fetch", "createImageBitmap"]);
  // IndexedDB : une demande compte jusqu'à sa réussite ou son échec
  const demandes = (proto, noms) => {
    if (!proto) return;
    for (const n of noms) {
      const f = proto[n];
      if (typeof f !== "function") continue;
      proto[n] = function (...a) {
        const r = f.apply(this, a);
        lectures++;
        let fini = false;
        const fin = () => {
          if (!fini) {
            fini = true;
            lectures--;
          }
        };
        r.addEventListener("success", fin);
        r.addEventListener("error", fin);
        r.addEventListener("blocked", fin);
        return r;
      };
    }
  };
  demandes(W.IDBObjectStore?.prototype, [
    "get",
    "getAll",
    "getAllKeys",
    "getKey",
    "put",
    "add",
    "delete",
    "clear",
    "count",
  ]);
  demandes(W.IDBFactory?.prototype, ["open", "deleteDatabase"]);

  // un défilement doux demandé ne commence qu'après quelques images : on l'attend (au plus 500 ms s'il ne vient pas)
  for (const [proto, noms] of [
    [W.Element?.prototype, ["scrollTo", "scrollBy", "scrollIntoView"]],
    [W, ["scrollTo", "scrollBy"]],
  ]) {
    if (!proto) continue;
    for (const n of noms) {
      const f = proto[n];
      if (typeof f !== "function") continue;
      proto[n] = function (...a) {
        if (a[0] && typeof a[0] === "object" && a[0].behavior === "smooth") defilDemande = maintenant();
        return f.apply(this, a);
      };
    }
  }
  W.addEventListener(
    "scroll",
    () => {
      dernierDefil = maintenant();
      defilDemande = 0;
    },
    { capture: true, passive: true }
  );
  W.addEventListener("pagehide", () => {
    partant = true;
  });
  W.addEventListener("beforeunload", () => {
    partant = true;
    st.call(
      W,
      () => {
        partant = false;
      },
      1000
    );
  });

  /* Animations courtes en cours (les décors sans fin et les décomptes n'en sont pas). « vues » retient, pour la pause
     en cours, la première animation de chaque élément et de chaque nom : la même, relancée ensuite (barre d'un
     minuteur chaque seconde), n'est pas un retard, sinon la pause ne finirait jamais. */
  let vues = new WeakMap();
  const imagesVues = new WeakMap(); // image en chargement -> heure où on l'a vue pour la première fois
  const animations = () => {
    const r = [];
    for (const a of document.getAnimations()) {
      const duree = a.effect?.getComputedTiming().endTime,
        el = a.effect?.target;
      if (a.playState !== "running" || !isFinite(duree) || duree > ANIM_COURTE) continue;
      if (el) {
        const nom = a.animationName || a.transitionProperty || "code";
        let m = vues.get(el);
        if (!m) vues.set(el, (m = new Map()));
        if (!m.has(nom) || m.get(nom) === null) m.set(nom, a.startTime);
        else if (a.startTime !== null && a.startTime !== m.get(nom)) continue; // relancée depuis : pas un retard
      }
      r.push(a);
    }
    return r;
  };

  W.__repos = {
    /* Ce qui retient la page, en mots (liste vide : au repos). debut, fin : heures de la page entre lesquelles la
       pause devait se dérouler ; tout ce qui devait arriver entre les deux doit être arrivé. */
    retards(fin, debut = fin, taches = null) {
      const t = maintenant(),
        r = [];
      if (taches) {
        // tâches de Cadence (heures de Date) : dues avant la fin de la pause, pas encore faites
        const dateFin = Date.now() - (t - fin),
          cachee = document.visibilityState === "hidden";
        for (const x of taches)
          if (!(x.visible && cachee) && x.prochain <= dateFin) {
            r.push("tâche de l'horloge commune en retard (toutes les " + x.intervalle / 1000 + " s)");
            break;
          }
      }
      if (partant || document.readyState !== "complete") r.push("page en chargement ou sur le départ");
      if (lectures > 0) r.push("lecture ou écriture en cours : " + lectures);
      for (const e of minuteurs.values()) {
        if (e.periode) {
          const depuis = Math.max(debut, e.cree),
            garantis = Math.min(TOURS, Math.floor((fin - depuis) / e.periode));
          const faits = e.tirs.filter(x => x >= depuis).length,
            dernier = e.tirs.at(-1) ?? e.cree;
          if (faits < garantis) r.push("répétition de " + e.periode + " ms : " + faits + " tour(s) sur " + garantis);
          else if (dernier + e.periode <= fin) r.push("répétition de " + e.periode + " ms en retard");
        } else if (e.du <= fin) r.push("minuteur en retard de " + Math.round(t - e.du) + " ms");
        else if (e.court) r.push("minuteur court en attente");
      }
      let attente = 0;
      for (const p of images.values()) if (p < 3) attente++;
      if (attente) r.push("image d'animation en attente : " + attente);
      const a = animations();
      if (a.length)
        r.push(
          "animation en cours : " +
            a
              .slice(0, 3)
              .map(x => x.animationName || x.transitionProperty || "code")
              .join(", ")
        );
      if (t - dernierDefil < DEFILE) r.push("défilement en cours");
      if (defilDemande && t - defilDemande < 500) r.push("défilement doux pas encore commencé");
      if (document.fonts && document.fonts.status === "loading") r.push("police en chargement");
      // une image qui charge depuis plus de 2 s (adresse injoignable) n'est plus attendue
      for (const i of document.images)
        if (!i.complete) {
          if (!imagesVues.has(i)) imagesVues.set(i, t);
          if (t - imagesVues.get(i) < 2000) {
            r.push("image en chargement");
            break;
          }
        }
      for (const f of document.querySelectorAll("iframe")) {
        try {
          const w = f.contentWindow;
          if (w && w.document.readyState !== "complete") r.push("cadre en chargement");
          else if (w && w.__repos) {
            const d = w.__repos.heure() - t;
            for (const x of w.__repos.retards(fin + d, debut + d)) r.push("cadre : " + x);
          }
        } catch (e) {
          /* cadre d'une autre origine : invisible ici */
        }
      }
      return r;
    },
    heure: maintenant,
    /* La pause {id, ms, ecoule} vient de durer « ecoule » ms au lieu de « ms » : ce qui retient encore la page
       (liste vide : au repos, la pause peut finir). taches : Cadence.taches, si l'horloge commune tourne. */
    retardsDe(pause, taches = null) {
      if (this.pause !== pause.id) {
        this.pause = pause.id;
        this.fin = maintenant() - Math.max(0, pause.ecoule - pause.ms);
        this.debut = this.fin - pause.ms;
        vues = new WeakMap();
        // une image affichée après la fin de la pause, puis une tâche (500 ms au plus : une page cachée n'affiche rien)
        const vue = () => {
          if (this.pause === pause.id) this.image = true;
        };
        this.image = false;
        ra.call(W, () => st.call(W, vue, 0));
        st.call(W, vue, 500);
      }
      const r = this.retards(this.fin, this.debut, taches);
      if (!this.image) r.push("image suivante pas encore affichée");
      return r;
    },
  };
})();
