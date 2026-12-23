/* =====================================================================
   LES SONS — ce que montre chaque activité (un rendu par activité de la séance)
   Suite de sons.js : les fichiers de Les sons forment UN seul script (construire.py les pose, dans cet
   ordre, dans une même fonction : un nom écrit dans l'un est connu des autres).
   ===================================================================== */

/* =====================================================================
     LES ACTIVITÉS : chacune rend sa consigne et son contenu
     ===================================================================== */
/** La phrase sous le son du jour : ce qu'on chante (le h, lui, ne chante pas). */
function phraseDuChant(etape) {
  if (etape.son === "muet") return "Le h ne chante pas : on ne l'entend pas.";
  const annonce = etape.son ? `Le son ${etape.son} · ` : "";
  return `${annonce}je chante : ${etape.chant}`;
}
const RENDUS = {
  // ouverture : le graphème en script, en capitale et en cursive, avec le son qu'il chante
  son(e) {
    if (e.type === "rev")
      return {
        consigne: "Révision",
        precision: "On revoit les sons de la semaine : on les écoute, on les lit.",
        contenu: html`<div class="ouverture typeRevision" style="--n:${e.graphs.join("  ").length}"><div class="grand">${e.graphs.map(graphe => html`<span>${graphe}</span>`)}</div></div>`,
      };
    const chant = phraseDuChant(e);
    return {
      consigne: "Le son du jour",
      precision: "Je le regarde, je le dis, je le chante.",
      contenu: html`<div class="ouverture" style="--n:${Math.max(3, e.graphs.join("  ").length)}">
          <div class="grand">${e.graphs.map(graphe => html`<span>${graphe}</span>`)}</div>
          <div class="variantes">
            <div><b class="capitale">${e.graphs.map(graphe => graphe.toUpperCase()).join(" ")}</b><small>capitale</small></div>
            <div><b class="cursive">${e.graphs.join("  ")}</b><small>cursive</small></div>
            ${e.repere ? html`<div class="motRepere">${image(e.repere.image)}<b>${riche(e.repere.mot)}</b><small>mot repère</small></div>` : ""}
          </div>
          <div class="phraseChantee">${chant}</div></div>`,
    };
  },
  // phrase à répéter : l'oreille et la phrase, le son du jour en couleur
  phrase(e) {
    return {
      consigne: "J'écoute et je répète",
      precision: "L'adulte dit la phrase ; la classe la répète : lentement, vite, en chuchotant…",
      contenu: html`<div class="phraseModele">${html.brut(OREILLE)}<p>${riche(e.phrase)}</p></div>`,
    };
  },
  // je retiens : la règle encadrée, puis ses exemples (mot, et comment il se lit)
  regle(e) {
    const cartes = e.regle.exemples.map(
      ([mot, lecture]) =>
        html`<div class="exemple"><b>${riche(mot)}</b><svg viewBox="0 0 24 24"><path d="M12 4v15M6 13l6 6 6-6"/></svg><span>${riche(lecture)}</span></div>`
    );
    return {
      consigne: "Je retiens",
      precision: "",
      contenu: html`<div class="regleOrthographe"><p>${e.regle.texte}</p><div class="exemples">${cartes}</div></div>`,
    };
  },
  // la lettre : seize cases à regarder, celles du jour s'allument avec « Voir »
  lettres(e) {
    const total = e.lettres.filter(lettre => lettre.cible).length;
    return {
      consigne: "Je trouve la lettre",
      precision: `Je montre toutes les lettres ${e.graphs.join(", ")}, en script et en capitale.`,
      contenu: html`<div class="lettres">${e.lettres.map(lettre => html`<span class="elementInteractif${lettre.cible ? " cible" : ""}">${lettre.lettre}</span>`)}</div>
          <p class="bilanLettres">Il y en a ${total}.</p>`,
    };
  },
  // j'entends ou pas : une carte par image, ✓ ou ✗ et le mot avec « Voir »
  ecoute(e) {
    const cartes = e.ecoute.map(
      (carte, rang) =>
        html`<button type="button" class="carteImage elementInteractif ${carte.oui ? "oui" : "non"}">${numero(rang)}${marque(carte.oui)}${image(carte.image)}<span class="motDeCarte">${riche(carte.mot)}</span></button>`
    );
    return {
      consigne: "J'entends ou je n'entends pas ?",
      precision: `Je lève le pouce si j'entends ${e.cible} dans le mot.`,
      contenu: grille(cartes),
    };
  },
  // où est le son : l'image, une case par syllabe, la case du son s'allume
  ou(e) {
    const lignes = e.ou.map(
      mot =>
        html`<button type="button" class="ligneOu elementInteractif">${image(mot.image)}<span class="casesLettres">${mot.syl.map(
          (syllabe, position) =>
            html`<span class="caseSyllabe${position === mot.rang ? " cible" : ""}"><span>${riche(syllabe)}</span></span>`
        )}</span><span class="motOu">${mot.mot}</span></button>`
    );
    return {
      consigne: "Où est le son ?",
      precision: `Je frappe les syllabes. Dans quelle case j'entends ${e.cible} ?`,
      contenu: html`<div class="zoneLocalisation">${lignes}</div>`,
    };
  },
  // quel son : une couleur par son proposé, son étiquette sur chaque carte
  tri(e) {
    const { etiquettes, liste } = e.tri;
    const couleur = etiquette => String(etiquettes.indexOf(etiquette) % 4); // quatre couleurs : --t0 à --t3 (sons.css)
    const cartes = liste.map(
      (carte, rang) =>
        html`<button type="button" class="carteImage elementInteractif" data-couleur-tri="${couleur(carte.son)}">${numero(rang)}${image(carte.image)}<span class="motDeCarte">${carte.mot}</span><span class="etiquetteSonore">${carte.son}</span></button>`
    );
    const choix = etiquettes.map(
      etiquette => html`<span class="choix" data-couleur-tri="${couleur(etiquette)}">${etiquette}</span>`
    );
    const question =
      etiquettes.length === 2
        ? etiquettes.join(" ou ")
        : `${etiquettes.slice(0, -1).join(", ")} ou ${etiquettes.at(-1)}`;
    return {
      consigne: "Quel son j'entends ?",
      precision: `Je dis le son que j'entends : ${question} ?`,
      contenu: html`${grille(cartes, "avecChoix")}<div class="choixListe">${choix}</div>`,
    };
  },
  // pareil ou pas : deux images, puis les deux mots avec ce qui change en couleur
  paires(e) {
    const lignes = e.paires.map(
      (
        [gauche, droite],
        rang
      ) => html`<button type="button" class="paireDeMots elementInteractif">${numero(rang)}${image(gauche.image)}<span class="motDeCarte">${riche(gauche.mot)}</span>
          <span class="signeComparaison"><b class="marqueAvant">?</b><b class="marqueApres">≠</b></span><span class="motDeCarte">${riche(droite.mot)}</span>${image(droite.image)}</button>`
    );
    return {
      consigne: "Pareil ou pas pareil ?",
      precision: "L'adulte dit les deux mots : pouce levé si c'est pareil, baissé si c'est différent.",
      contenu: html`<div class="listePaires">${lignes}</div>`,
    };
  },
  // je fusionne : les graphèmes, « + », puis la syllabe obtenue
  fusion(e) {
    const lignes = e.fusion.map(
      ligne =>
        html`<button type="button" class="ligneFusion elementInteractif">${ligne.parts.flatMap(
          ([part, cible], position) => [
            position ? html`<span class="plusEntreParties">+</span>` : "",
            html`<span class="partieDuMot${cible && etat.surligner ? " cible" : ""}">${part}</span>`,
          ]
        )}<svg class="fleche" viewBox="0 0 40 24"><path d="M2 12h32M26 5l8 7-8 7"/></svg><span class="resultat"><span class="question">?</span><span class="resultatFusion">${riche(ligne.resultat)}</span></span></button>`
    );
    return {
      consigne: "Je fusionne",
      precision: "Je chante les sons l'un après l'autre, puis je les colle : ça fait une syllabe.",
      contenu: html`<div class="fusions">${lignes}</div>`,
    };
  },
  // syllabes : trois lignes de plus en plus difficiles (une, deux, trois étoiles)
  syl(e) {
    let index = 0;
    const lignes = e.syl.map(
      (ligne, niveau) =>
        html`<div class="ligneSyllabes"><span class="etoiles">${Array.from({ length: niveau + 1 }, () => html`<i></i>`)}</span><span class="jetonsSyllabes">${ligne.map(
          syllabe => html`<span class="jeton" data-rang="${index++}">${riche(syllabe)}</span>`
        )}</span></div>`
    );
    return {
      consigne: "Je lis des syllabes",
      precision: "Je lis chaque ligne de gauche à droite, avec le doigt.",
      contenu: html`<div class="syllabes">${lignes}</div>`,
    };
  },
  // mots : en deux ou trois colonnes, les lettres muettes en gris
  mots(e) {
    const muets = e.mots.some(mot => mot.some(([, style]) => style === "m"));
    const liste = e.mots.map((mot, rang) => html`<span class="jeton" data-rang="${rang}">${riche(mot)}</span>`);
    return {
      consigne: "Je lis des mots",
      precision: muets ? "Les lettres grises ne chantent pas." : "Je lis chaque mot en entier.",
      contenu: html`<div class="mots" style="--colonnes:${colonnesDeMots(e.mots.length)}">${liste}</div>`,
    };
  },
  // j'écris le mot : l'image et l'ardoise, puis le mot avec « Voir »
  code(e) {
    const cartes = e.code.map(
      (carte, rang) =>
        html`<button type="button" class="carteImage elementInteractif activiteEcrire">${numero(rang)}${image(carte.image)}${html.brut(ARDOISE)}<span class="motDeCarte">${riche(carte.mot)}</span></button>`
    );
    return {
      consigne: "J'écris le mot",
      precision: "Je dis le mot, j'écoute ses sons, je l'écris sur mon ardoise.",
      contenu: grille(cartes),
    };
  },
};
