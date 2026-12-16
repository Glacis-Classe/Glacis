/* =====================================================================
   LES SONS — script de l'appli
   © 2026 Franck VARAULT — licence GNU GPL version 3 ou ultérieure (SPDX : GPL-3.0-or-later).
   Ce que fait l'appli : pour chaque son du CP (dans l'ordre de la progression de la classe), une séance en activités
   courtes à projeter : découvrir le son, l'entendre (phonologie), le lire (fusion, syllabes, mots) et l'écrire.
   Chaque question montre sa réponse avec « Voir » (tout d'un coup) ou par un clic sur l'image ou la case.
   Données : reglages.json (son affiché, surlignage) et seances.json (séances faites et en cours, comme dans Vocabulaire),
   par le pont de Glacis ; ouverte seule, l'appli les garde dans le navigateur.
   Modes (déclarés au canevas commun, posés dans la barre de menus de Glacis) : Découvrir, Écouter, Lire, Écrire.
   Pourquoi ainsi : tout ce que les élèves lisent a été contrôlé décodable à la construction (construire.py) ; le
   script ne fait qu'afficher des morceaux déjà colorés. Aucune voix de synthèse : l'adulte lit.
   ===================================================================== */
(() => {
  "use strict";
  const element = selecteur => document.querySelector(selecteur);
  // échappe un texte avant de le poser dans la page (pas de balise venue des données)
  const esc = texte =>
    String(texte ?? "").replace(
      /[&<>"']/g,
      caractere => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[caractere]
    );
  const DONNEES = DONNEES_SONS; // écrites par construire.py, dans le script qui précède
  // les adresses des images sont écrites en lignes courtes dans la page : on les recolle
  const IMAGES = Object.fromEntries(
    Object.entries(IMAGES_SONS).map(([nom, adresse]) => [nom, adresse.replace(/\s+/g, "")])
  );
  const ETAPES = DONNEES.etapes;
  const CLE_REGLAGES = "applis-classe.les-sons";
  const CLE_SEANCES = "applis-classe.les-sons.seances";

  /* ---------- les activités d'une séance, dans l'ordre où on les fait ---------- */
  const MODES = [
    { id: "decouvrir", nom: "Découvrir", icone: "lettre" },
    { id: "ecouter", nom: "Écouter", icone: "son" },
    { id: "lire", nom: "Lire", icone: "abc" },
    { id: "ecrire", nom: "Écrire", icone: "ardoise" },
  ];
  const ACTIVITES = {
    son: { mode: "decouvrir", nom: "Le son", reponse: false },
    phrase: { mode: "decouvrir", nom: "Je répète", reponse: false },
    regle: { mode: "decouvrir", nom: "Je retiens", reponse: false },
    lettres: { mode: "decouvrir", nom: "La lettre", reponse: true },
    ecoute: { mode: "ecouter", nom: "J'entends ?", reponse: true },
    ou: { mode: "ecouter", nom: "Où ?", reponse: true },
    tri: { mode: "ecouter", nom: "Quel son ?", reponse: true },
    paires: { mode: "ecouter", nom: "Pareil ?", reponse: true },
    fusion: { mode: "lire", nom: "Je fusionne", reponse: true },
    syl: { mode: "lire", nom: "Syllabes", reponse: false, pasAPas: true },
    mots: { mode: "lire", nom: "Mots", reponse: false, pasAPas: true },
    code: { mode: "ecrire", nom: "J'écris", reponse: true },
  };
  const ORDRE = Object.keys(ACTIVITES);
  const etape = id => ETAPES.find(candidate => candidate.id === id) || ETAPES[0];
  const deroule = son => ORDRE.filter(activite => activite === "son" || son[activite]);

  /* ---------- état de l'appli ---------- */
  const etat = {
    id: ETAPES[0].id,
    rang: 0,
    vue: "activite",
    periode: 1,
    surligner: true,
    pasAPas: false,
    curseur: 0,
    seances: { faites: {}, encours: {} },
  };
  const son = () => etape(etat.id);
  const activite = () => deroule(son())[etat.rang];
  const aujourdhui = () => new Date().toISOString().slice(0, 10);
  const dateCourte = iso =>
    new Date(iso + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short" }).replace(".", "");

  /* ---------- données : par le pont dans Glacis, sinon dans le navigateur ---------- */
  const Donnees = {
    pont: false,
    async demarrer() {
      this.pont = !!(window.MaClasse && (await MaClasse.pret.catch(() => false)));
    },
    // lit un fichier de données (réglages ou séances) ; rend `defaut` s'il n'existe pas encore
    async lire(fichier, cle, defaut) {
      if (this.pont) return (await MaClasse.lireJSON(fichier, defaut).catch(() => defaut)) || defaut;
      try {
        return JSON.parse(localStorage.getItem(cle) || "null") || defaut;
      } catch (e) {
        return defaut;
      }
    },
    // écrit un fichier de données ; dans un cadre protégé sans pont, il n'y a rien à garder
    ecrire(fichier, cle, valeur) {
      if (this.pont) return MaClasse.ecrireJSON(fichier, valeur).catch(e => console.warn(fichier, e));
      try {
        localStorage.setItem(cle, JSON.stringify(valeur));
      } catch (e) {
        /* cadre protégé : rien à garder */
      }
    },
  };
  const sauverReglages = () =>
    Donnees.ecrire("reglages.json", CLE_REGLAGES, { id: etat.id, surligner: etat.surligner });
  const sauverSeances = () => Donnees.ecrire("seances.json", CLE_SEANCES, etat.seances);

  /* ---------- séances faites et en cours (comme Vocabulaire : on reprend là où on s'était arrêté) ---------- */
  // note où en est la séance du son affiché : finie à la dernière activité, en cours entre les deux
  function noterProgression() {
    const liste = deroule(son());
    const { faites, encours } = etat.seances;
    if (etat.rang >= liste.length - 1) {
      faites[etat.id] = faites[etat.id] || aujourdhui();
      delete encours[etat.id];
    } else if (etat.rang > 0) {
      encours[etat.id] = { rang: etat.rang, total: liste.length, date: aujourdhui() };
    }
    sauverSeances();
  }
  const prochainSon = () => ETAPES.find(candidate => !etat.seances.faites[candidate.id]);

  /* ---------- morceaux colorés : [texte, « h » graphème étudié | « m » muet | « n »] ---------- */
  /** La classe CSS d'un morceau de mot : « m » (lettre muette), « h » (graphème surligné si l'option est active) ou aucune. */
  const classeDuMorceau = style => {
    if (style === "m") return "m";
    return style === "h" && etat.surligner ? "h" : "";
  };
  /** Le nombre de colonnes pour afficher des mots : 2 jusqu'à 6 mots, 3 jusqu'à 12, 4 au-delà. */
  const colonnesDeMots = nombre => {
    if (nombre <= 6) return 2;
    return nombre <= 12 ? 3 : 4;
  };
  /** Un mot découpé en morceaux : les lettres muettes (et les graphèmes surlignés si l'option est active) sont mises en forme. */
  const riche = morceaux =>
    morceaux
      .map(([texte, style]) => {
        const classe = classeDuMorceau(style);
        return classe ? `<span class="${classe}">${esc(texte)}</span>` : esc(texte);
      })
      .join("");
  // Balise d'une illustration. Le navigateur la fabrique à partir des données intégrées (IMAGES) : la page ne contient
  // ainsi aucune adresse d'image écrite en dur, ce que Glacis exige d'une appli d'un seul tenant.
  const image = nom => {
    const balise = document.createElement("img");
    balise.src = IMAGES[nom];
    balise.alt = "";
    balise.draggable = false;
    return balise.outerHTML;
  };
  const numero = rang => `<span class="num">${rang + 1}</span>`;
  const marque = juste =>
    `<span class="marque ${juste ? "oui" : "non"}"><svg viewBox="0 0 24 24">${juste ? '<path d="M6 12.5l4 4 8-9"/>' : '<path d="M7 7l10 10M17 7L7 17"/>'}</svg></span>`;
  const oreille =
    '<svg class="oreille" viewBox="0 0 24 24"><path d="M7 9a5 5 0 0 1 10 0c0 3-3 4-3.5 6.5S11 20 9 19"/><path d="M10 9.5a2 2 0 0 1 4 0c0 1.2-1 1.6-1.4 2.4"/></svg>';
  const maison =
    '<svg class="maison" viewBox="0 0 24 24"><path d="M4 11.2 12 4.5l8 6.7"/><path d="M6.2 9.6V19a1 1 0 0 0 1 1h3.3v-5h3v5h3.3a1 1 0 0 0 1-1V9.6"/></svg>';
  const ardoise =
    '<svg class="ardoise" viewBox="0 0 48 34"><rect x="2" y="2" width="44" height="30" rx="4"/><path d="M12 20c4-8 7 4 11-3s6 2 13-2"/></svg>';

  /* ---------- grilles de cartes : 1 rangée jusqu'à 4, puis 2 rangées ---------- */
  function grille(cartes, classe = "") {
    const n = cartes.length,
      colonnes = n <= 4 ? n : Math.ceil(n / 2),
      rangees = n <= 4 ? 1 : 2;
    return `<div class="grille ${classe}" style="--colonnes:${colonnes};--rangees:${rangees}">${cartes.join("")}</div>`;
  }

  /* =====================================================================
     LES ACTIVITÉS : chacune rend sa consigne et son contenu
     ===================================================================== */
  const RENDUS = {
    // ouverture : le graphème en script, en capitale et en cursive, avec le son qu'il chante
    son(e) {
      if (e.type === "rev")
        return {
          consigne: "Révision",
          precision: "On revoit les sons de la semaine : on les écoute, on les lit.",
          html: `<div class="ouverture rev" style="--n:${e.graphs.join("  ").length}"><div class="grand">${e.graphs.map(graphe => `<span>${esc(graphe)}</span>`).join("")}</div></div>`,
        };
      const chant =
        e.son === "muet"
          ? "Le h ne chante pas : on ne l'entend pas."
          : `${e.son ? `Le son ${esc(e.son)} · ` : ""}je chante : ${esc(e.chant)}`;
      return {
        consigne: "Le son du jour",
        precision: "Je le regarde, je le dis, je le chante.",
        html: `<div class="ouverture" style="--n:${Math.max(3, e.graphs.join("  ").length)}">
          <div class="grand">${e.graphs.map(graphe => `<span>${esc(graphe)}</span>`).join("")}</div>
          <div class="variantes">
            <div><b class="capitale">${e.graphs.map(graphe => esc(graphe.toUpperCase())).join(" ")}</b><small>capitale</small></div>
            <div><b class="cursive">${e.graphs.map(esc).join("  ")}</b><small>cursive</small></div>
            ${e.repere ? `<div class="repere">${image(e.repere.image)}<b>${riche(e.repere.mot)}</b><small>mot repère</small></div>` : ""}
          </div>
          <div class="chant">${chant}</div></div>`,
      };
    },
    // phrase à répéter : l'oreille et la phrase, le son du jour en couleur
    phrase(e) {
      return {
        consigne: "J'écoute et je répète",
        precision: "L'adulte dit la phrase ; la classe la répète : lentement, vite, en chuchotant…",
        html: `<div class="phrase">${oreille}<p>${riche(e.phrase)}</p></div>`,
      };
    },
    // je retiens : la règle encadrée, puis ses exemples (mot, et comment il se lit)
    regle(e) {
      const cartes = e.regle.exemples.map(
        ([mot, lecture]) =>
          `<div class="exemple"><b>${riche(mot)}</b><svg viewBox="0 0 24 24"><path d="M12 4v15M6 13l6 6 6-6"/></svg><span>${riche(lecture)}</span></div>`
      );
      return {
        consigne: "Je retiens",
        precision: "",
        html: `<div class="regle"><p>${esc(e.regle.texte)}</p><div class="exemples">${cartes.join("")}</div></div>`,
      };
    },
    // la lettre : seize cases à regarder, celles du jour s'allument avec « Voir »
    lettres(e) {
      const total = e.lettres.filter(lettre => lettre.cible).length;
      return {
        consigne: "Je trouve la lettre",
        precision: `Je montre toutes les lettres ${e.graphs.join(", ")}, en script et en capitale.`,
        html: `<div class="lettres">${e.lettres.map(lettre => `<span class="it${lettre.cible ? " cible" : ""}">${esc(lettre.lettre)}</span>`).join("")}</div>
          <p class="bilan">Il y en a ${total}.</p>`,
      };
    },
    // j'entends ou pas : une carte par image, ✓ ou ✗ et le mot avec « Voir »
    ecoute(e) {
      const cartes = e.ecoute.map(
        (carte, rang) =>
          `<button type="button" class="carte it ${carte.oui ? "oui" : "non"}">${numero(rang)}${marque(carte.oui)}${image(carte.image)}<span class="mot">${riche(carte.mot)}</span></button>`
      );
      return {
        consigne: "J'entends ou je n'entends pas ?",
        precision: `Je lève le pouce si j'entends ${e.cible} dans le mot.`,
        html: grille(cartes),
      };
    },
    // où est le son : l'image, une case par syllabe, la case du son s'allume
    ou(e) {
      const lignes = e.ou.map(
        mot =>
          `<button type="button" class="ligneOu it">${image(mot.image)}<span class="cases">${mot.syl
            .map(
              (syllabe, position) =>
                `<span class="case${position === mot.rang ? " cible" : ""}"><span>${riche(syllabe)}</span></span>`
            )
            .join("")}</span><span class="motOu">${esc(mot.mot)}</span></button>`
      );
      return {
        consigne: "Où est le son ?",
        precision: `Je frappe les syllabes. Dans quelle case j'entends ${e.cible} ?`,
        html: `<div class="ou">${lignes.join("")}</div>`,
      };
    },
    // quel son : une couleur par son proposé, son étiquette sur chaque carte
    tri(e) {
      const { etiquettes, liste } = e.tri;
      const couleur = etiquette => `t${etiquettes.indexOf(etiquette) % 4}`;
      const cartes = liste.map(
        (carte, rang) =>
          `<button type="button" class="carte it ${couleur(carte.son)}">${numero(rang)}${image(carte.image)}<span class="mot">${esc(carte.mot)}</span><span class="etiq">${esc(carte.son)}</span></button>`
      );
      const choix = etiquettes
        .map(etiquette => `<span class="choix ${couleur(etiquette)}">${esc(etiquette)}</span>`)
        .join("");
      const question =
        etiquettes.length === 2
          ? etiquettes.join(" ou ")
          : `${etiquettes.slice(0, -1).join(", ")} ou ${etiquettes.at(-1)}`;
      return {
        consigne: "Quel son j'entends ?",
        precision: `Je dis le son que j'entends : ${question} ?`,
        html: `${grille(cartes, "avecChoix")}<div class="choixListe">${choix}</div>`,
      };
    },
    // pareil ou pas : deux images, puis les deux mots avec ce qui change en couleur
    paires(e) {
      const lignes = e.paires.map(
        (
          [gauche, droite],
          rang
        ) => `<button type="button" class="paire it">${numero(rang)}${image(gauche.image)}<span class="mot">${riche(gauche.mot)}</span>
          <span class="signe"><b class="avant">?</b><b class="apres">≠</b></span><span class="mot">${riche(droite.mot)}</span>${image(droite.image)}</button>`
      );
      return {
        consigne: "Pareil ou pas pareil ?",
        precision: "L'adulte dit les deux mots : pouce levé si c'est pareil, baissé si c'est différent.",
        html: `<div class="paires">${lignes.join("")}</div>`,
      };
    },
    // je fusionne : les graphèmes, « + », puis la syllabe obtenue
    fusion(e) {
      const lignes = e.fusion.map(
        ligne =>
          `<button type="button" class="fusion it">${ligne.parts
            .map(([part, cible]) => `<span class="part${cible && etat.surligner ? " cible" : ""}">${esc(part)}</span>`)
            .join(
              '<span class="plus">+</span>'
            )}<svg class="fleche" viewBox="0 0 40 24"><path d="M2 12h32M26 5l8 7-8 7"/></svg><span class="resultat"><span class="q">?</span><span class="r">${riche(ligne.resultat)}</span></span></button>`
      );
      return {
        consigne: "Je fusionne",
        precision: "Je chante les sons l'un après l'autre, puis je les colle : ça fait une syllabe.",
        html: `<div class="fusions">${lignes.join("")}</div>`,
      };
    },
    // syllabes : trois lignes de plus en plus difficiles (une, deux, trois étoiles)
    syl(e) {
      let index = 0;
      const lignes = e.syl.map(
        (ligne, niveau) =>
          `<div class="ligneSyl"><span class="etoiles">${"<i></i>".repeat(niveau + 1)}</span><span class="jetons">${ligne
            .map(syllabe => `<span class="jeton" data-rang="${index++}">${riche(syllabe)}</span>`)
            .join("")}</span></div>`
      );
      return {
        consigne: "Je lis des syllabes",
        precision: "Je lis chaque ligne de gauche à droite, avec le doigt.",
        html: `<div class="syllabes">${lignes.join("")}</div>`,
      };
    },
    // mots : en deux ou trois colonnes, les lettres muettes en gris
    mots(e) {
      const muets = e.mots.some(mot => mot.some(([, style]) => style === "m"));
      const liste = e.mots.map((mot, rang) => `<span class="jeton" data-rang="${rang}">${riche(mot)}</span>`);
      return {
        consigne: "Je lis des mots",
        precision: muets ? "Les lettres grises ne chantent pas." : "Je lis chaque mot en entier.",
        html: `<div class="mots" style="--colonnes:${colonnesDeMots(e.mots.length)}">${liste.join("")}</div>`,
      };
    },
    // j'écris le mot : l'image et l'ardoise, puis le mot avec « Voir »
    code(e) {
      const cartes = e.code.map(
        (carte, rang) =>
          `<button type="button" class="carte it ecrire">${numero(rang)}${image(carte.image)}${ardoise}<span class="mot">${riche(carte.mot)}</span></button>`
      );
      return {
        consigne: "J'écris le mot",
        precision: "Je dis le mot, j'écoute ses sons, je l'écris sur mon ardoise.",
        html: grille(cartes),
      };
    },
  };

  /* =====================================================================
     AFFICHAGE
     ===================================================================== */
  // une activité de la séance : consigne, contenu, ligne d'options et points de progression
  function afficherActivite() {
    etat.vue = "activite";
    colorier(son());
    const e = son(),
      nomActivite = activite(),
      rendu = RENDUS[nomActivite](e);
    element("#q").textContent = rendu.consigne;
    element("#sq").textContent = rendu.precision;
    const scene = element("#scene");
    scene.className = `scene act-${nomActivite}`;
    scene.innerHTML = rendu.html;
    scene
      .querySelectorAll(".it")
      .forEach(reponse => reponse.addEventListener("click", () => reponse.classList.toggle("vu")));
    etat.curseur = 0;
    majPasAPas();
    majPastille();
    majOptions();
    majSerie();
    majBoutons();
  }

  // le son que l'accueil propose : la séance en cours du son affiché, sinon le premier son pas encore fait
  function sonPropose() {
    if (etat.seances.encours[etat.id]) return son();
    return prochainSon() || son();
  }

  // la couleur du son affiché (pastille, graphème en couleur, cases) ; l'accueil reprend le bleu de Glacis
  function colorier(etapeAffichee) {
    const racine = document.documentElement.style;
    if (etapeAffichee) racine.setProperty("--son", etapeAffichee.couleur);
    else racine.removeProperty("--son");
  }

  // ACCUEIL : les tuiles de tous les sons d'une période, avec l'état de leur séance (faite, en cours, à faire),
  // et l'action principale « Reprendre » ou « Commencer »
  function afficherSons() {
    etat.vue = "sons";
    colorier(null);
    element("#q").textContent = "Choisir un son";
    element("#sq").textContent =
      "Les séances finies ont leur date ; une séance en cours reprend là où elle s'était arrêtée.";
    // Une tuile par son de la période, avec son badge d'état (fait, en cours, à faire)
    const prochain = prochainSon();
    /** Le badge d'une tuile : date si fait, « En cours · 2 sur 5 », « À faire » pour le prochain, rien sinon. */
    const badgeDeLaTuile = (candidate, fait, encours, prochainPropose) => {
      if (fait) return `<span class="etat fait">✓ ${esc(dateCourte(fait))}</span>`;
      if (encours) return `<span class="etat encours">En cours · ${encours.rang + 1} sur ${encours.total}</span>`;
      return candidate === prochainPropose ? '<span class="etat afaire">À faire</span>' : "";
    };
    const tuiles = ETAPES.filter(candidate => candidate.per === etat.periode).map(candidate => {
      const fait = etat.seances.faites[candidate.id],
        encours = etat.seances.encours[candidate.id];
      const badge = badgeDeLaTuile(candidate, fait, encours, prochain);
      const titre =
        candidate.type === "rev"
          ? `<b class="rev">Révision</b><small>${candidate.graphs.map(esc).join(" ")}</small>`
          : `<b>${esc(candidate.titre)}</b><small>${esc(candidate.son === "muet" ? "muet" : candidate.son)}</small>`;
      const recommencer = encours
        ? `<span class="recommencer" data-recommencer="${candidate.id}" title="Reprendre la séance depuis le début">Recommencer</span>`
        : "";
      const vignette = candidate.repere ? image(candidate.repere.image) : "";
      return `<button type="button" class="tuile${candidate.type === "rev" ? " revision" : ""}${candidate.id === etat.id ? " affiche" : ""}${fait ? " faite" : ""}" data-son="${candidate.id}" style="--son:${candidate.couleur}">${vignette}${titre}${badge}${recommencer}</button>`;
    });
    // L'action principale propose de reprendre la séance en cours ou de commencer le son suivant
    const periodes = Object.keys(DONNEES.periodes).map(periode => [Number(periode), `Période ${periode}`]);
    element("#scene").className = "scene sons";
    const propose = sonPropose(),
      encoursPropose = etat.seances.encours[propose.id];
    const nomPropose = propose.type === "rev" ? `la révision ${propose.graphs.join(" ")}` : `« ${propose.titre} »`;
    const action = encoursPropose
      ? `Reprendre ${esc(nomPropose)} · ${encoursPropose.rang + 1} sur ${encoursPropose.total}`
      : `Commencer ${esc(nomPropose)}`;
    element("#scene").innerHTML = `<div class="hautAccueil">${segment("segPeriode", etat.periode, periodes)}
      <button type="button" class="cvBtn principal reprendre" data-son="${propose.id}"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l10-6.5z"/></svg>${action}</button></div>
      <div class="tuiles">${tuiles.join("")}</div>`;
    // Les commandes de la page se mettent à jour pour la vue « Choisir un son »
    brancherSons();
    majPastille();
    majOptions();
    majSerie();
    majBoutons();
  }

  // clics de la vue « Choisir un son » : période, son (on reprend la séance en cours), « Recommencer »
  function brancherSons() {
    const scene = element("#scene");
    scene.querySelectorAll("#segPeriode button").forEach(
      bouton =>
        (bouton.onclick = () => {
          etat.periode = Number(bouton.dataset.v);
          afficherSons();
        })
    );
    scene.querySelectorAll("[data-son]").forEach(
      tuile =>
        (tuile.onclick = evenement => {
          const recommencer = evenement.target.closest("[data-recommencer]");
          if (recommencer) delete etat.seances.encours[tuile.dataset.son];
          choisirSon(tuile.dataset.son);
        })
    );
    Canevas.glisser(scene);
  }

  // un sélecteur segmenté du canevas (piste grise, choix blanc qui glisse)
  const segment = (id, valeur, choix) =>
    `<span class="cvSeg" id="${id}">${choix
      .map(
        ([cle, texte]) =>
          `<button type="button" data-v="${cle}" aria-pressed="${String(cle) === String(valeur)}"${String(cle) === String(valeur) ? ' class="on"' : ""}>${esc(texte)}</button>`
      )
      .join("")}</span>`;

  // la pastille à gauche de la consigne : la maison sur l'accueil, le son pendant une séance (un clic revient à l'accueil)
  function majPastille() {
    const e = son(),
      pastille = element("#pastille"),
      accueil = etat.vue === "sons";
    pastille.innerHTML = accueil
      ? `<button type="button" class="accueil" title="Accueil" aria-label="Accueil" tabindex="-1">${maison}</button>`
      : `<button type="button" title="Revenir à l'accueil (Échap)">${esc(e.type === "rev" ? "Révision" : e.titre)}</button>`;
    pastille.classList.toggle("revision", !accueil && e.type === "rev");
    pastille.querySelector("button").onclick = afficherSons;
  }

  // ligne d'options : son précédent / suivant, activités du mode, « Pas à pas » pour les lectures
  function majOptions() {
    const options = element("#opts"),
      e = son(),
      liste = deroule(e),
      modeAffiche = etat.vue === "activite" ? ACTIVITES[activite()].mode : null;
    const rangSon = ETAPES.indexOf(e);
    const fleche = (sens, titre, actif) =>
      `<button type="button" class="cvRond" data-son-voisin="${sens}" title="${titre}" ${actif ? "" : "disabled"}><svg viewBox="0 0 24 24"><path d="${sens < 0 ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"}"/></svg></button>`;
    const boutonAccueil = `<button type="button" class="cvRond accueil${etat.vue === "sons" ? " on" : ""}" id="btnAccueil" title="Accueil : choisir un son (Échap)" aria-label="Accueil" aria-pressed="${etat.vue === "sons"}">${maison}</button>`;
    // Sur l'accueil, la ligne ne garde que le bouton « Accueil »
    if (etat.vue === "sons") {
      options.innerHTML = `<span class="cvG">${boutonAccueil}<span class="cvNom">Accueil</span></span>`;
      return;
    }
    // Dans une séance : le son précédent et suivant, puis les activités du mode affiché
    let html = `${boutonAccueil}<span class="cvG"><span class="cvNom">Son</span>${fleche(-1, "Son précédent (Page précédente)", rangSon > 0)}<b class="nomSon">${esc(e.type === "rev" ? "Révision" : e.titre)}</b>${fleche(1, "Son suivant (Page suivante)", rangSon < ETAPES.length - 1)}</span>`;
    if (modeAffiche) {
      const duMode = liste.map((nom, rang) => [rang, nom]).filter(([, nom]) => ACTIVITES[nom].mode === modeAffiche);
      html += `<span class="cvG"><span class="cvNom">Activité</span>${segment(
        "segActivite",
        etat.rang,
        duMode.map(([rang, nom]) => [rang, ACTIVITES[nom].nom])
      )}</span>`;
      if (ACTIVITES[activite()].pasAPas)
        html += `<label class="cvPast" title="Une syllabe ou un mot à la fois (Espace pour avancer)"><input type="checkbox" id="pasAPas"${etat.pasAPas ? " checked" : ""}>Pas à pas</label>`;
    }
    // Les clics se branchent une fois la ligne écrite
    options.innerHTML = html;
    options
      .querySelectorAll("[data-son-voisin]")
      .forEach(bouton => (bouton.onclick = () => sonVoisin(Number(bouton.dataset.sonVoisin))));
    options
      .querySelectorAll("#segActivite button")
      .forEach(bouton => (bouton.onclick = () => allerA(Number(bouton.dataset.v))));
    const pas = options.querySelector("#pasAPas");
    if (pas)
      pas.onchange = () => {
        etat.pasAPas = pas.checked;
        etat.curseur = 0;
        majPasAPas();
      };
    options.querySelector("#btnAccueil").onclick = afficherSons;
    Canevas.glisser(options);
  }

  // points de progression : une pastille par activité de la séance (faite, affichée, à venir) ; un clic y va
  function majSerie() {
    const serie = element("#serie");
    if (etat.vue !== "activite") {
      serie.innerHTML = "";
      return;
    }
    serie.innerHTML = deroule(son())
      .map(
        (nom, rang) =>
          `<i class="${rang < etat.rang ? "f" : ""}${rang === etat.rang ? " cur" : ""}" data-rang="${rang}" title="${esc(ACTIVITES[nom].nom)}"></i>`
      )
      .join("");
    serie.querySelectorAll("i").forEach(point => (point.onclick = () => allerA(Number(point.dataset.rang))));
  }

  // « Voir » n'existe que là où il y a une réponse ; « Suivant » propose le son suivant à la fin de la séance
  function majBoutons() {
    const enActivite = etat.vue === "activite";
    element("#btnVoir").hidden = !enActivite || !ACTIVITES[activite()].reponse;
    element("#btnSuivant").hidden = !enActivite;
    const derniere = enActivite && etat.rang === deroule(son()).length - 1;
    element("#texteSuivant").textContent = derniere ? "Son suivant" : "Suivant";
  }

  // pas à pas : seule la syllabe (ou le mot) du curseur est nette, les autres s'effacent
  function majPasAPas() {
    const jetons = [...element("#scene").querySelectorAll(".jeton")];
    element("#scene").classList.toggle("pas", etat.pasAPas && jetons.length > 0);
    jetons.forEach((jeton, rang) => jeton.classList.toggle("courant", etat.pasAPas && rang === etat.curseur));
  }

  /* =====================================================================
     NAVIGATION
     ===================================================================== */
  // va à une activité de la séance du son affiché, et note la progression
  function allerA(rang) {
    const liste = deroule(son());
    etat.rang = Math.max(0, Math.min(liste.length - 1, rang));
    Canevas.mode(ACTIVITES[liste[etat.rang]].mode);
    noterProgression();
    afficherActivite();
  }
  // activité suivante ; après la dernière, le son suivant
  function suivant() {
    if (etat.vue !== "activite") return;
    if (etat.rang < deroule(son()).length - 1) allerA(etat.rang + 1);
    else sonVoisin(1);
  }
  const precedent = () => etat.vue === "activite" && etat.rang > 0 && allerA(etat.rang - 1);
  // ouvre la séance d'un son : reprend à l'activité où elle s'était arrêtée, sinon au début
  function choisirSon(id) {
    etat.id = etape(id).id;
    etat.periode = son().per;
    const encours = etat.seances.encours[etat.id];
    etat.rang = encours ? Math.min(encours.rang, deroule(son()).length - 1) : 0;
    sauverReglages();
    Canevas.mode(ACTIVITES[activite()].mode);
    afficherActivite();
  }
  function sonVoisin(sens) {
    const rang = ETAPES.indexOf(son()) + sens;
    if (rang >= 0 && rang < ETAPES.length) choisirSon(ETAPES[rang].id);
  }
  // un mode choisi dans la barre : première activité de ce mode (ou un mot si le son n'en a pas)
  function surMode(mode) {
    const liste = deroule(son()),
      rang = liste.findIndex(nom => ACTIVITES[nom].mode === mode);
    if (rang >= 0) return allerA(rang);
    etat.vue = "activite";
    element("#q").textContent = MODES.find(candidat => candidat.id === mode).nom;
    element("#sq").textContent = "";
    element("#scene").className = "scene vide";
    element("#scene").innerHTML =
      `<p class="rien">Pas d'activité « ${esc(MODES.find(candidat => candidat.id === mode).nom)} » pour ce son.<br>Passez à la suite avec « Suivant ».</p>`;
    element("#serie").innerHTML = "";
    element("#btnVoir").hidden = true;
  }
  // « Voir » : montre toutes les réponses de l'activité affichée
  function voir() {
    if (etat.vue === "activite" && ACTIVITES[activite()].reponse)
      element("#scene")
        .querySelectorAll(".it")
        .forEach(reponse => reponse.classList.add("vu"));
  }

  /* ---------- réglages et aide (panneaux du canevas) ---------- */
  // réglages : surligner le son étudié, marquer d'un coup les sons déjà faits en classe, effacer le suivi
  function ouvrirReglages(position) {
    const options = ETAPES.map(
      candidate =>
        `<option value="${candidate.id}"${candidate.id === etat.id ? " selected" : ""}>P${candidate.per} · ${esc(candidate.type === "rev" ? "Révision " + candidate.graphs.join(" ") : candidate.titre)}</option>`
    ).join("");
    const panneau = Canevas.panneau(
      `<h3>Réglages</h3>
      <div class="cvLig"><span class="cvNom">Son étudié en couleur</span><label class="cvPast"><input type="checkbox" id="regSurligner"${etat.surligner ? " checked" : ""}>Surligner</label></div>
      <div class="cvLig"><span class="cvNom">Déjà faits en classe jusqu'à</span><select class="cvSel" id="regJusqua">${options}</select></div>
      <div class="cvLig"><span></span><button type="button" class="cvBtn" id="regMarquer">Marquer comme faits</button></div>
      <div class="cvLig"><span class="cvNom">Suivi des séances</span><button type="button" class="cvBtn" id="regEffacer">Tout effacer</button></div>
      <p class="cvNote">${Donnees.pont ? "Les séances sont gardées dans le dossier de la classe (Applis › Les sons)." : "Les séances sont gardées dans ce navigateur."}</p>`,
      position
    ).element;
    panneau.querySelector("#regSurligner").onchange = evenement => {
      etat.surligner = evenement.target.checked;
      sauverReglages();
      rafraichir();
    };
    panneau.querySelector("#regMarquer").onclick = () => marquerJusqua(panneau.querySelector("#regJusqua").value);
    panneau.querySelector("#regEffacer").onclick = () => {
      if (!confirm("Effacer le suivi de toutes les séances (faites et en cours) ?")) return;
      etat.seances = { faites: {}, encours: {} };
      sauverSeances();
      rafraichir();
    };
  }
  // marque faites toutes les séances jusqu'au son choisi (sons étudiés avant d'avoir l'appli)
  function marquerJusqua(id) {
    const limite = ETAPES.indexOf(etape(id));
    ETAPES.slice(0, limite + 1).forEach(candidate => {
      etat.seances.faites[candidate.id] = etat.seances.faites[candidate.id] || aujourdhui();
      delete etat.seances.encours[candidate.id];
    });
    sauverSeances();
    Canevas.fermerPanneau();
    afficherSons();
  }
  const rafraichir = () => (etat.vue === "sons" ? afficherSons() : afficherActivite());
  // aide : les modes, l'accueil, les réponses et les touches
  function ouvrirAide(position) {
    Canevas.panneau(
      `<h3>Les sons</h3>
      <p>Une séance par son, dans l'ordre de la progression de la classe. Tout ce que les élèves lisent ne contient que des
      sons déjà étudiés.</p>
      <p><b>Accueil</b> : on choisit le son du jour (onglets des périodes), ou on reprend la séance en cours. La maison, en haut
      à gauche, ramène toujours à l'accueil.</p>
      <p><b>Découvrir</b> : le son en script, en capitale et en cursive, une phrase à répéter, la règle s'il y en a une.</p>
      <p><b>Écouter</b> : j'entends ou pas (pouce), où est le son (on frappe les syllabes), quel son (sons proches), pareil ou pas pareil.</p>
      <p><b>Lire</b> : je fusionne, puis les syllabes et les mots (« Pas à pas » : une à la fois). <b>Écrire</b> : le mot de l'image, sur l'ardoise.</p>
      <p>« Voir » montre toutes les réponses ; un clic sur une image ou une case ne montre que la sienne. Sur l'accueil :
      ✓ et la date pour une séance finie, « En cours » pour une séance arrêtée en route.</p>
      <p class="cvNote">Touches : Espace (voir, ou avancer en pas à pas) · Entrée ou → (suivant) · ← (précédent) · Page suivante / précédente (son voisin) · Échap ou S (accueil).</p>`,
      position
    );
  }

  /* ---------- clavier et boutons ---------- */
  element("#btnVoir").addEventListener("click", voir);
  element("#btnSuivant").addEventListener("click", suivant);
  /** La touche Espace : avancer en pas à pas, sinon montrer les réponses, sinon passer à la suite. */
  function toucheEspace(evenement) {
    evenement.preventDefault();
    const jetons = element("#scene").querySelectorAll(".jeton");
    if (etat.pasAPas && jetons.length) {
      etat.curseur = (etat.curseur + 1) % jetons.length;
      majPasAPas();
      return;
    }
    const cachees = element("#scene").querySelectorAll(".it:not(.vu)");
    if (etat.vue === "activite" && ACTIVITES[activite()].reponse && cachees.length) voir();
    else suivant();
  }
  /** Les autres touches : Entrée et → (suite), ← (retour), Page suivante et précédente (son voisin), Échap ou S (liste des sons). */
  function toucheDeNavigation(evenement) {
    const touche = evenement.key;
    if (touche === "Enter" || touche === "ArrowRight") {
      evenement.preventDefault();
      suivant();
    } else if (touche === "ArrowLeft") precedent();
    else if (touche === "PageDown") sonVoisin(1);
    else if (touche === "PageUp") sonVoisin(-1);
    else if (touche === "Escape" || touche === "s" || touche === "S") afficherSons();
  }
  document.addEventListener("keydown", evenement => {
    if (evenement.target.closest && evenement.target.closest('input:not([type="checkbox"]),textarea,select')) return;
    if (evenement.key === " ") toucheEspace(evenement);
    else toucheDeNavigation(evenement);
  });

  /* ---------- démarrage ---------- */
  (async () => {
    await Donnees.demarrer();
    const reglages = await Donnees.lire("reglages.json", CLE_REGLAGES, {});
    const seances = await Donnees.lire("seances.json", CLE_SEANCES, {});
    etat.seances = { faites: seances.faites || {}, encours: seances.encours || {} };
    if (typeof reglages.surligner === "boolean") etat.surligner = reglages.surligner;
    etat.id = etape(reglages.id || (prochainSon() || ETAPES[0]).id).id;
    etat.periode = son().per;
    const encours = etat.seances.encours[etat.id];
    etat.rang = encours ? Math.min(encours.rang, deroule(son()).length - 1) : 0;
    await Canevas.monter({
      nom: "Les sons",
      icone: document.getElementById("iconeSons")?.innerHTML || "",
      modes: MODES,
      mode: ACTIVITES[activite()].mode,
      surMode,
      reglages: { libelle: "Réglages", ouvrir: ouvrirReglages },
      aide: { libelle: "Aide", ouvrir: ouvrirAide },
    });
    etat.periode = sonPropose().per;
    afficherSons();
  })();
  window.__sons = etat; // pour les essais (tests/essai.py) : état de l'appli
})();
