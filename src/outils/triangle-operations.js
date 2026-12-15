/* Triangle des opérations : un nombre sur chaque sommet, des symboles qui évoluent quand on le fait rouler.
   Couche : fonctions (outils/).
   Données : ses réglages sont gardés dans la section « manipuler » des préférences, par Manipuler.regler.
   Accroches : s'inscrit à Manipuler (declarerOutil « triangle ») ; mouvements de coeur/animations.js ; apresVider remet
     à zéro la sélection.
   Pourquoi ainsi (demandes et décisions d'origine) :
   avec un terme plaçable sur chaque angle et une évolution des symboles à chaque fois que l'on fait rouler le triangle.
   L'intérêt est de faire visualiser les interactions avec le symbole égal, mais aussi la dimension opposée dans les
   opérations (entre additions et soustractions, entre multiplication et division) »).
   · Trois sommets : le tout (violet, double anneau) et ses deux parties (orange, vert). On y glisse des nombres depuis la
     réserve (0 à 20, « ? », un autre nombre écrit sur la ligne de réglages) ; on déplace un nombre d'un sommet à l'autre
     (échange) ; lâché hors du triangle, il est retiré. Un clic sur un sommet le choisit : les chiffres du clavier
     l'écrivent, Retour arrière efface.
   · On lit toujours dans le même ordre : en bas à gauche, en bas à droite, en haut. Les symboles sont posés sur les côtés
     lus (côté du bas, côté de droite) et répétés en grand sous le triangle :
       tout en haut : a + b = c · tout en bas à droite : b = c − a · tout en bas à gauche : c − a = b
     (× et ÷ de même). Rouler le triangle (↻ vers la droite, ↺ vers la gauche, flèches ← →, ou glisser le triangle d'un
     côté) le fait basculer d'un tiers de tour sur un sommet : le signe = change de place, + devient −. Le retourner
     (flèche ↑ ou ↓) échange les deux parties : b + a = c. Si les trois nombres ne vont pas ensemble, = devient ≠ (rouge).
   · Mouvement : le triangle bascule autour du sommet du bas, pendant que le sol défile (il roule sur place), les nombres
     restent droits ; les anciens symboles s'effacent au départ, les nouveaux apparaissent à l'arrivée.
   État : prefs.manipuler.triangle = {ops:"add"|"mul", v:[tout, a, b] (nombre, "?" ou null), r (0 à 2 : tiers
   de tour), f (0 ou 1 : retourné), autre (nombre de la tuile libre)} ; le nombre caché (« Cacher un nombre ») et le sommet
   choisi vivent en mémoire. */
import { $, esc } from "../coeur/page.js";
import { toast } from "../coeur/messages.js";
import { declarerIcones } from "../coeur/icones.js";
import { Mouv } from "../coeur/animations.js";
import { Physique } from "../coeur/physique.js";
import { Manipuler } from "./manipuler.js";

declarerIcones({
  roulerD:
    '<path d="M4 18h16"/><path d="M6.5 15 11 7.5 15.5 15z"/><path d="M15 5.5a6 6 0 0 1 4 4.5"/><path d="m19.6 7.2.4 2.8-2.7-.6"/>',
  roulerG:
    '<path d="M4 18h16"/><path d="M8.5 15 13 7.5 17.5 15z"/><path d="M9 5.5a6 6 0 0 0-4 4.5"/><path d="m4.4 7.2-.4 2.8 2.7-.6"/>',
  retourner: '<path d="M12 3v18"/><path d="M9 7 3.5 17H9zM15 7l5.5 10H15z"/>',
});
const TR = {
  centreX: 400,
  centreY: 290,
  cote: 380,
  rayon: 58,
  couleurs: ["#7048c2", "#e0761e", "#2a8f51"],
  noms: ["le tout", "une partie", "l'autre partie"],
};
TR.h = (TR.cote * Math.sqrt(3)) / 2;
/* places : 0 en haut, 1 en bas à droite, 2 en bas à gauche (sens des aiguilles d'une montre) */
TR.places = [
  [TR.centreX, TR.centreY - (TR.h * 2) / 3],
  [TR.centreX + TR.cote / 2, TR.centreY + TR.h / 3],
  [TR.centreX - TR.cote / 2, TR.centreY + TR.h / 3],
];
TR.sol = TR.centreY + TR.h / 3 + TR.rayon + 10;
/* une tuile de la réserve, à glisser sur un sommet */
const tuileHtml = valeur => {
  const quoi = valeur === "?" ? "un point d'interrogation (nombre à trouver)" : valeur;
  return `<button type="button" class="trTuile" data-v="${valeur}" title="Glisser ${quoi} sur un sommet du triangle">${valeur}</button>`;
};
/* la tuile « autre nombre », vide tant qu'on n'en a pas écrit */
const autreTuileHtml = autre => {
  const bulle = autre ? `Glisser ${autre} sur un sommet` : "Écrivez un nombre dans « Autre nombre », en haut";
  return (
    `<button type="button" class="trTuile autre${autre ? "" : " vide"}" data-v="${autre}" ` +
    `title="${bulle}">${autre || "…"}</button>`
  );
};
/* un sommet du triangle (le premier, le tout, a un anneau en plus) */
const sommetHtml = sommet =>
  `<g class="trSom" data-sommet-numero="${sommet}" role="button" tabindex="0" aria-label="Sommet : ${TR.noms[sommet]}" ` +
  `style="--tc:${TR.couleurs[sommet]}">${sommet === 0 ? `<circle class="trAnneau" r="${TR.rayon + 8}"/>` : ""}` +
  `<circle class="trRond" r="${TR.rayon}"/><text class="triangleNombre" y="0"></text></g>`;
/* la taille d'un nombre dans son rond et sa ligne de base : plus petit au-delà de deux, puis trois chiffres */
function tailleDuNombre(longueur) {
  if (longueur > 3) return [34, 12];
  return longueur > 2 ? [44, 15] : [56, 19];
}
/** Le triangle des opérations (outil de manipulation, dans Manipuler) : un tout et ses deux parties. */
const TriangleOps = {
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (règle « chacun chez soi »). @param {object} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  /* après « tout effacer » : la case ouverte et la sélection ne restent pas */
  apresVider() {
    this.retablir({ cache: null });
    this.retablir({ sommetChoisi: null });
  },
  anim: false,
  sommetChoisi: null,
  cache: null,
  lireReglages() {
    return Manipuler.lireReglages().triangle;
  },
  regler(modification) {
    Manipuler.regler(manip => modification(manip.triangle));
  },
  /* place de chaque sommet (0 tout, 1 a, 2 b) : a en bas à gauche et b en bas à droite, ou l'inverse retourné, puis r tiers de tour */
  place(sommet, etat = this.lireReglages()) {
    const base = [0, etat.estRetourne ? 1 : 2, etat.estRetourne ? 2 : 1][sommet];
    return (base + etat.rotation) % 3;
  },
  /** Les deux signes lus sur les côtés (bas, puis droite) selon le tiers de tour : « + = », « = − », « − = » (ou ×
   *  et ÷). */
  signes(etat = this.lireReglages()) {
    const [operateur, inverse] = etat.ops === "mul" ? ["×", "÷"] : ["+", "−"];
    return [
      [operateur, "="],
      ["=", inverse],
      [inverse, "="],
    ][etat.rotation];
  },
  /* les trois nombres vont-ils ensemble ? (null s'il en manque un) */
  juste(etat = this.lireReglages()) {
    const [tout, partieA, partieB] = etat.valeurs;
    if ([tout, partieA, partieB].some(nombre => typeof nombre !== "number")) return null;
    return etat.ops === "mul" ? partieA * partieB === tout : partieA + partieB === tout;
  },
  /* ce qu'affiche un sommet : rien, « ? » s'il est caché, sinon son nombre */
  affiche(sommet, etat = this.lireReglages()) {
    const valeur = etat.valeurs[sommet];
    if (valeur == null) return "";
    return this.cache === sommet ? "?" : String(valeur);
  },
  /** Dessine la fenêtre : réserve de nombres, triangle, signes et égalité lue. */
  rendre(contenant) {
    const etat = this.lireReglages(),
      tuiles = [...Array.from({ length: 21 }, (_, i) => String(i)), "?"];
    contenant.innerHTML = `<div class="trZone" data-tour="manipuler.triangle">
      <div class="trRes" role="group" aria-label="Réserve de nombres">${tuiles.map(tuileHtml).join("")}
        ${autreTuileHtml(etat.autre)}</div>
      <div class="trScene"><svg class="trSvg" viewBox="0 0 800 560" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Triangle des opérations">
        <g class="trSol"><path d="M40 ${TR.sol}H760"/>${Array.from({ length: 20 }, (_, i) => `<path class="trStrie" d="M${40 + i * 40} ${TR.sol + 4}l-14 16"/>`).join("")}</g>
        <g class="trCorps"><path class="trFond"/><path class="trLecture"/>
          <g class="trSig" data-s="0"><g class="trSigIn"><circle r="25"/><text y="10"></text></g></g><g class="trSig" data-s="1"><g class="trSigIn"><circle r="25"/><text y="10"></text></g></g>
          ${[0, 1, 2].map(sommetHtml).join("")}
        </g></svg>
        <div class="triangleEgalite" aria-live="polite"></div></div></div>`;
    this.svg = $(".trSvg", contenant);
    this.dessiner(this.positions());
    this.majSignes();
    this.brancher(contenant);
  },
  quitter() {
    this.sommetChoisi = null;
  },
  /* positions des trois sommets au repos, ou pendant un mouvement (fonction de la place → point) */
  positions(etat = this.lireReglages(), projeter = sommetVisee => TR.places[sommetVisee]) {
    return [0, 1, 2].map(sommet => projeter(this.place(sommet, etat)));
  },
  /** Dessine le triangle : son contour et ses trois sommets aux positions données. */
  dessiner(positionsSommets) {
    if (!this.svg?.isConnected) return;
    const [sommetA, sommetB, sommetC] = positionsSommets,
      trace = `M${sommetA[0]} ${sommetA[1]}L${sommetB[0]} ${sommetB[1]}L${sommetC[0]} ${sommetC[1]}Z`;
    $(".trFond", this.svg).setAttribute("d", trace);
    this.svg.querySelectorAll(".trSom").forEach(sommetEl => {
      const sommet = +sommetEl.dataset.sommetNumero,
        [x, y] = positionsSommets[sommet],
        valeur = this.affiche(sommet);
      sommetEl.setAttribute("transform", `translate(${x} ${y})`);
      const texteNb = $(".triangleNombre", sommetEl);
      texteNb.textContent = valeur;
      const [taille, ligneDeBase] = tailleDuNombre(valeur.length);
      texteNb.setAttribute("font-size", taille);
      texteNb.setAttribute("y", ligneDeBase);
      sommetEl.classList.toggle("vide", !valeur);
      sommetEl.classList.toggle("choisi", this.sommetChoisi === sommet);
      sommetEl.classList.toggle("cachee", this.cache === sommet);
    });
  },
  /* symboles sur les côtés lus (bas : entre bas-gauche et bas-droite ; droite : entre bas-droite et haut), et l'égalité */
  majSignes(montrer = true) {
    if (!this.svg?.isConnected) return;
    const etat = this.lireReglages(),
      [signeBas, signeDroite] = this.signes(etat),
      j = this.juste(etat),
      egalite = signe => (signe === "=" && j === false ? "≠" : signe);
    const [pHaut, pDroite, pGauche] = TR.places,
      mil = (premier, second) => [(premier[0] + second[0]) / 2, (premier[1] + second[1]) / 2],
      milieuBas = mil(pGauche, pDroite),
      milieuDroite = mil(pDroite, pHaut);
    [
      [milieuBas, egalite(signeBas)],
      [milieuDroite, egalite(signeDroite)],
    ].forEach(([[x, y], signe], i) => {
      const signeEl = $(`.trSig[data-s="${i}"]`, this.svg);
      signeEl.setAttribute("transform", `translate(${x} ${y})`);
      $("text", signeEl).textContent = signe;
      signeEl.classList.toggle("signeEgal", signe === "=");
      signeEl.classList.toggle("faux", signe === "≠");
      signeEl.style.opacity = montrer ? 1 : 0;
    });
    /* sens de lecture : une flèche sous le côté du bas, puis le long du côté de droite (à l'extérieur du triangle) */
    $(".trLecture", this.svg).setAttribute("d", this.fleches(pGauche, pDroite, pHaut));
    $(".trLecture", this.svg).style.opacity = montrer ? "" : 0;
    const e = Manipuler.trouver("triangle", ".triangleEgalite");
    if (!e) return;
    const placeDe = sommet => this.place(sommet, etat),
      ordre = [2, 1, 0].map(place => [0, 1, 2].find(sommet => placeDe(sommet) === place)),
      terme = sommet => {
        const valeur = this.affiche(sommet);
        return `<span class="triangleTerme" style="--tc:${TR.couleurs[sommet]}">${valeur || "…"}</span>`;
      };
    e.innerHTML =
      `${terme(ordre[0])}<span class="triangleSigne${egalite(signeBas) === "≠" ? " faux" : ""}">${egalite(signeBas)}</span>${terme(ordre[1])}<span ` +
      `class="triangleSigne${egalite(signeDroite) === "≠" ? " faux" : ""}">${egalite(signeDroite)}</span>${terme(ordre[2])}`;
    e.classList.toggle("bouge", !montrer);
  },
  /** Les deux flèches de sens de lecture : sous le côté du bas, puis le long du côté de droite. */
  fleches(pGauche, pDroite, pHaut) {
    /** Une flèche à l'extérieur du segment « depart » → « arrivee » (le trait et sa pointe). */
    const seg = (depart, arrivee) => {
      const longueur = Math.hypot(arrivee[0] - depart[0], arrivee[1] - depart[1]),
        unite = [(arrivee[0] - depart[0]) / longueur, (arrivee[1] - depart[1]) / longueur],
        n = [unite[1], -unite[0]],
        e = 34,
        marge = TR.rayon + 14;
      const debutFleche = [depart[0] + unite[0] * marge - n[0] * e, depart[1] + unite[1] * marge - n[1] * e],
        finFleche = [arrivee[0] - unite[0] * marge - n[0] * e, arrivee[1] - unite[1] * marge - n[1] * e];
      const pointe1 = [finFleche[0] - unite[0] * 13 + n[0] * 7, finFleche[1] - unite[1] * 13 + n[1] * 7],
        pointe2 = [finFleche[0] - unite[0] * 13 - n[0] * 7, finFleche[1] - unite[1] * 13 - n[1] * 7];
      return `M${debutFleche[0]} ${debutFleche[1]}L${finFleche[0]} ${finFleche[1]}M${pointe1[0]} ${pointe1[1]}L${finFleche[0]} ${finFleche[1]}L${pointe2[0]} ${pointe2[1]}`;
    };
    return seg(pGauche, pDroite) + seg(pDroite, pHaut);
  },
  /* rouler d'un tiers de tour : autour du sommet du bas à droite (sens 1, vers la droite) ou à gauche (sens −1) ;
     le sol défile pour que le triangle reste au milieu ; les nombres restent droits */
  rouler(sens) {
    if (this.anim) return;
    const avant = { ...this.lireReglages() },
      /** Fin du roulement : le tiers de tour est enregistré. */
      fin = () => {
        this.regler(etat => {
          etat.rotation = (etat.rotation + sens + 3) % 3;
        });
        this.apres();
      };
    if (Mouv.reduit() || !this.svg?.isConnected) {
      fin();
      return;
    }
    const piv = TR.places[sens > 0 ? 1 : 2],
      depart = this.positions(avant),
      angleTotal = (sens * 2 * Math.PI) / 3;
    this.anim = true;
    this.majSignes(false);
    const sol = $(".trSol", this.svg);
    /* le tiers de tour suit le ressort commun : il part vite, dépasse à peine, puis se cale */
    Physique.mener({
      /** Une image du roulement : le triangle tourne autour du sommet du bas et le sol défile. */
      dessiner: avancee => {
        const ang = angleTotal * avancee,
          cosinus = Math.cos(ang),
          sinus = Math.sin(ang),
          dx = -sens * TR.cote * avancee;
        this.dessiner(
          depart.map(([pointX, pointY]) => [
            piv[0] + (pointX - piv[0]) * cosinus - (pointY - piv[1]) * sinus + dx,
            piv[1] + (pointX - piv[0]) * sinus + (pointY - piv[1]) * cosinus,
          ])
        );
        sol.setAttribute("transform", `translate(${(((dx % 40) + 40) % 40) - 40} 0)`);
      },
      /** Le triangle est posé : le sol redevient fixe et le tiers de tour est enregistré. */
      fin: () => {
        sol.removeAttribute("transform");
        this.anim = false;
        fin();
        this.atterrir();
      },
    });
  },
  /* retourner : le triangle pivote autour de son axe vertical (les deux parties échangent leurs places) */
  retourner() {
    if (this.anim) return;
    const avant = { ...this.lireReglages() },
      /** Fin du retournement : les deux parties ont échangé leurs places. */
      fin = () => {
        this.regler(etat => {
          etat.estRetourne = 1 - etat.estRetourne;
          etat.rotation = (3 - etat.rotation) % 3;
        });
        this.apres();
      };
    if (Mouv.reduit() || !this.svg?.isConnected) {
      fin();
      return;
    }
    const depart = this.positions(avant);
    this.anim = true;
    this.majSignes(false);
    Physique.mener({
      /** Une image du retournement : le triangle se resserre sur son axe vertical puis se rouvre. */
      dessiner: avancee => {
        const resserrement = Math.cos(Math.PI * avancee),
          soulevement = Math.sin(Math.PI * avancee) * 26;
        this.dessiner(
          depart.map(([pointX, pointY]) => [TR.centreX + (pointX - TR.centreX) * resserrement, pointY - soulevement])
        );
      },
      /** Le triangle est retourné : les deux parties ont échangé leurs places. */
      fin: () => {
        this.anim = false;
        fin();
        this.atterrir();
      },
    });
  },
  /* à l'arrivée : le triangle se tasse un peu, les nouveaux symboles apparaissent */
  atterrir() {
    if (Mouv.reduit() || !this.svg?.isConnected) return;
    Physique.souder($(".trCorps", this.svg), { largeur: 0.03, hauteur: -0.05, duree: 360 });
    this.svg.querySelectorAll(".trSigIn").forEach((signeEl, i) =>
      signeEl.animate(
        [
          { opacity: 0, scale: ".3" },
          { opacity: 1, scale: "1.18", offset: 0.7 },
          { opacity: 1, scale: "1" },
        ],
        { duration: 340, delay: 60 + i * 90, easing: "ease-out", fill: "backwards" }
      )
    );
    Manipuler.trouver("triangle", ".triangleEgalite")?.animate(
      [
        { opacity: 0.2, transform: "translateY(6px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 260 }
    );
  },
  /** Après un changement : le triangle, les signes et la capsule sont redessinés. */
  apres() {
    this.dessiner(this.positions());
    this.majSignes();
    Manipuler.acts("triangle");
  },
  /* nombre posé sur un sommet : il arrive en grossissant un peu */
  poser(valeur, x, y, depuis = null) {
    let cible = null,
      dmin = Infinity;
    this.svg?.querySelectorAll(".trSom").forEach(sommetEl => {
      const cadre = $(".trRond", sommetEl).getBoundingClientRect(),
        distance = Math.hypot(cadre.left + cadre.width / 2 - x, cadre.top + cadre.height / 2 - y);
      if (distance < cadre.width * 0.9 && distance < dmin) {
        dmin = distance;
        cible = +sommetEl.dataset.sommetNumero;
      }
    });
    if (cible == null) {
      if (depuis != null) {
        this.regler(etat => {
          etat.valeurs[depuis] = null;
        });
        if (this.cache === depuis) this.cache = null;
        this.apres();
      }
      return false;
    }
    if (cible === depuis) return false;
    this.regler(etat => {
      const ancien = etat.valeurs[cible];
      etat.valeurs[cible] = valeur;
      if (depuis != null) etat.valeurs[depuis] = ancien;
    });
    if (this.cache === cible || this.cache === depuis) this.cache = null;
    this.sommetChoisi = null;
    this.apres();
    const nombreEl = this.svg.querySelector(`.trSom[data-sommet-numero="${cible}"] .triangleNombre`);
    Physique.souder(nombreEl, { largeur: 0.5, hauteur: 0.5, duree: 360, opacite: 0.3 });
    return true;
  },
  /** Branche la réserve de nombres, les sommets (glisser, clic, clavier) et le glissement du triangle. */
  brancher(contenant) {
    contenant.querySelectorAll(".trTuile").forEach(
      tuile =>
        (tuile.onpointerdown = evenement => {
          const texte = tuile.dataset.v;
          if (!texte) return;
          const valeur = texte === "?" ? "?" : +texte,
            w = Math.max(54, tuile.offsetWidth * 1.1);
          Manipuler.glisser(evenement, {
            html: `<span class="trVol">${esc(texte)}</span>`,
            w,
            h: w,
            poser: (x, y) => this.poser(valeur, x, y),
          });
        })
    );
    this.svg.querySelectorAll(".trSom").forEach(sommetEl => {
      const sommet = +sommetEl.dataset.sommetNumero;
      sommetEl.onpointerdown = evenement => {
        if (this.anim) return;
        const valeur = this.lireReglages().valeurs[sommet];
        if (valeur == null) {
          evenement.preventDefault();
          this.choisir(sommet);
          return;
        }
        const cadre = $(".trRond", sommetEl).getBoundingClientRect();
        Manipuler.glisser(evenement, {
          html: `<span class="trVol">${esc(this.affiche(sommet))}</span>`,
          w: cadre.width * 0.9,
          h: cadre.width * 0.9,
          depart: () => sommetEl.classList.add("pris"),
          annule: () => sommetEl.classList.remove("pris"),
          poser: (x, y) => {
            sommetEl.classList.remove("pris");
            return this.poser(valeur, x, y, sommet);
          },
          /** Un clic sur un sommet : le nombre « ? » se montre, sinon le sommet est choisi. */
          clic: () => {
            if (this.cache === sommet) {
              this.cache = null;
              this.apres();
            } else this.choisir(sommet);
          },
        });
      };
      sommetEl.onkeydown = evenement => {
        if (evenement.key === "Enter" || evenement.key === " ") {
          evenement.preventDefault();
          this.choisir(sommet);
        }
      };
    });
    /* glisser le triangle d'un côté le fait rouler de ce côté */
    $(".trFond", this.svg).onpointerdown = evenement => {
      if (this.anim) return;
      const departX = evenement.clientX;
      /** Fin du glissement du triangle : un geste assez long le fait rouler de ce côté. */
      const fin = e => {
        removeEventListener("pointerup", fin);
        const dx = e.clientX - departX;
        if (Math.abs(dx) > 40) this.rouler(dx > 0 ? 1 : -1);
      };
      addEventListener("pointerup", fin);
    };
  },
  choisir(sommet) {
    this.sommetChoisi = this.sommetChoisi === sommet ? null : sommet;
    this.dessiner(this.positions());
  },
  /* clavier : ← → roulent, ↑ ↓ retournent ; un sommet choisi : chiffres, ?, Retour arrière, Échap */
  touche(evenement) {
    // avec un sommet choisi, le clavier saisit son nombre
    if (this.sommetChoisi != null) {
      const sommet = this.sommetChoisi,
        valeur = this.lireReglages().valeurs[sommet];
      // un chiffre s'ajoute à droite (les quatre derniers sont gardés) ; un nombre caché sur ce sommet est dévoilé
      if (/^\d$/.test(evenement.key)) {
        const saisie = (typeof valeur === "number" ? String(valeur) : "") + evenement.key;
        this.regler(etat => {
          etat.valeurs[sommet] = Math.min(9999, +saisie.slice(-4));
        });
        if (this.cache === sommet) this.cache = null;
        this.apres();
        return true;
      }
      // « ? » met le sommet à trouver
      if (evenement.key === "?") {
        this.regler(etat => {
          etat.valeurs[sommet] = "?";
        });
        this.apres();
        return true;
      }
      // Retour arrière (ou Suppr) efface le dernier chiffre ; sans chiffre, le sommet redevient vide
      if (evenement.key === "Backspace" || evenement.key === "Delete") {
        const saisie = typeof valeur === "number" ? String(valeur).slice(0, -1) : "";
        this.regler(etat => {
          etat.valeurs[sommet] = saisie ? +saisie : null;
        });
        this.apres();
        return true;
      }
      // Échap lâche le sommet choisi
      if (evenement.key === "Escape") {
        this.sommetChoisi = null;
        this.apres();
        return true;
      }
    }
    // les flèches ← → roulent le triangle et ↑ ↓ le retournent, qu'un sommet soit choisi ou non
    if (evenement.key === "ArrowRight") {
      this.rouler(1);
      return true;
    }
    if (evenement.key === "ArrowLeft") {
      this.rouler(-1);
      return true;
    }
    if (evenement.key === "ArrowUp" || evenement.key === "ArrowDown") {
      this.retourner();
      return true;
    }
    return false;
  },
  /* trois nombres qui vont ensemble : addition jusqu'à 20, ou multiplication des tables de 2 à 9 */
  hasard() {
    const entre = (mini, maxi) => mini + Math.floor(Math.random() * (maxi - mini + 1)),
      mul = this.lireReglages().ops === "mul";
    const termeA = mul ? entre(2, 9) : entre(1, 10),
      termeB = mul ? entre(2, 9) : entre(1, 10);
    this.cache = null;
    this.sommetChoisi = null;
    this.regler(etat => {
      etat.valeurs = [mul ? termeA * termeB : termeA + termeB, termeA, termeB];
    });
    this.apres();
  },
  /** Les réglages du tiroir : addition ou multiplication, et un nombre de plus à glisser. */
  options(tiroir) {
    const etat = this.lireReglages();
    tiroir.insertAdjacentHTML(
      "beforeend",
      `<span class="numerationGroupeReglage"><span class="libelleReglage">Opérations</span>` +
        `<span class="boutonsSegmentes">` +
        `<button class="btn${etat.ops === "add" ? " on" : ""}" data-tro="add" title="Addition et soustraction">+ et −</button>` +
        `<button class="btn${etat.ops === "mul" ? " on" : ""}" data-tro="mul" title="Multiplication et division">× et ÷</button></span></span>
      <label class="trAutre" title="Un nombre à glisser depuis la réserve (dernière tuile)">Autre nombre ` +
        `<input id="trAutre" inputmode="numeric" maxlength="4" value="${esc(etat.autre)}" autocomplete="off"></label>`
    );
    tiroir.querySelectorAll("[data-tro]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.regler(x => (x.ops = bouton.dataset.tro));
          Manipuler.barre("triangle");
          this.apres();
        })
    );
    const i = $("#trAutre", tiroir);
    i.onkeydown = evenement => evenement.stopPropagation();
    i.oninput = () => {
      i.value = i.value.replace(/\D/g, "").slice(0, 4);
      this.regler(x => (x.autre = i.value));
      const tuileAutre = Manipuler.trouver("triangle", ".trTuile.autre");
      if (tuileAutre) {
        tuileAutre.dataset.v = i.value;
        tuileAutre.textContent = i.value || "…";
        tuileAutre.classList.toggle("vide", !i.value);
      }
    };
  },
  /** Les boutons de la capsule : au hasard, rouler, retourner, cacher un nombre. */
  actions() {
    const action = (id, icone, nom, title, faire, prim) => ({ id, icone, nom, title, faire, prim });
    return [
      action("trH", "de", "Au hasard", "Trois nombres qui vont ensemble", () => this.hasard(), true),
      action("trG", "roulerG", "Rouler à gauche", "Faire rouler le triangle vers la gauche (flèche ←)", () =>
        this.rouler(-1)
      ),
      action("trD", "roulerD", "Rouler à droite", "Faire rouler le triangle vers la droite (flèche →)", () =>
        this.rouler(1)
      ),
      action(
        "trF",
        "retourner",
        "Retourner",
        "Retourner le triangle : les deux parties échangent leurs places (flèche ↑)",
        () => this.retourner()
      ),
      action(
        "trC",
        "cache",
        "Cacher un nombre",
        "Un des trois nombres devient « ? » : un clic sur le sommet le montre",
        () => {
          const posees = [0, 1, 2].filter(sommet => this.lireReglages().valeurs[sommet] != null);
          if (!posees.length) return toast("Posez d'abord des nombres sur le triangle.", "warn");
          this.cache = posees[Math.floor(Math.random() * posees.length)];
          this.sommetChoisi = null;
          this.apres();
        }
      ),
    ];
  },
};

Manipuler.declarerOutil("triangle", TriangleOps);

export { TriangleOps };
