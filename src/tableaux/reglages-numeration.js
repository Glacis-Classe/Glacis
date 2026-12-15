/* Numération, panneau « Réglages » : bande numérique (début, pas), couleurs des colonnes, touches du clavier, forme de la
   sélection de zone et du tracé de « Faire un paquet », retour au déplacement après les outils, couleurs gardées dans
   les paquets.
   Couche : fonctions (tableaux/).
   Données : lit et écrit prefs.tableau.maths et la couleur des colonnes (par Tableau.regler), les réglages de
     numération (ecrireNumeration).
   Accroches : aucune.
   Pourquoi ainsi : sorti de dizaines.js, sans rien changer : il montre les formes de sélection
     de la manipulation, et les boîtes de dix n'ont plus à connaître la manipulation (boucle défaite). */
import { $, esc } from "../coeur/page.js";
import { vue } from "../coeur/vues.js";
import { Panneaux } from "../coeur/panneaux.js";
import { COULEURS_NUM, ecrireNumeration, ORDRE_R, RANGS, reglagesNumeration, Tableau } from "./tableaux.js";
import { AspectBoites } from "./dizaines.js";
import { Manip } from "./manipulation.js";

/* les choix du pas de la bande numérique, parmi ceux qui conviennent (le choisi marqué) */
const optionsDuPas = (pasPossibles, pas) =>
  pasPossibles
    .map(
      candidat =>
        `<option value="${candidat}" ${pas === candidat ? "selected" : ""}>${candidat.toLocaleString("fr-FR")}</option>`
    )
    .join("");
/* réglages du tableau Numération : jusqu'où aller, et quelles touches pour quel rang */
/** Le panneau des réglages de la numération (bande, couleurs des colonnes, touches du clavier). */
const ReglagesNum = {
  /** Le HTML du panneau : niveau, bande, couleurs, touches du clavier. */
  html() {
    // lim : le plus grand nombre du niveau choisi (100, 1 000 ou 10 000)
    const n = reglagesNumeration(),
      maths = Tableau.prefs().maths,
      pas = maths.pas || 1,
      couleurs = Tableau.prefs().couleursNum,
      lim = 10 * RANGS[n.rang].v;
    // liste des rangs (unités, dizaines…) jusqu'au rang du niveau, pour les touches et les flèches
    const option = (selection, lim) =>
      ORDRE_R.slice(0, ORDRE_R.indexOf(lim) + 1)
        .map(rang => `<option value="${rang}" ${selection === rang ? "selected" : ""}>${esc(RANGS[rang].nom)}</option>`)
        .join("");
    // pas de la bande : ceux qui laissent au moins 10 graduations dans le niveau
    const PAS = [1, 2, 5, 10, 20, 50, 100, 1000].filter(candidat => candidat * 10 <= lim);
    // les réglages en cinq blocs : niveau, bande numérique, représentation et couleurs, sélection et outils du dock, clavier
    return (
      `<h4>Niveau</h4>
      <div class="ligne"><span class="reglagesNumerationEtiquette">Nombres</span><select data-niv>${[
        ["d", "CP · jusqu'à 100"],
        ["c", "CE1 · jusqu'à 1 000"],
        ["m", "CE2 et plus · jusqu'à 10 000"],
      ]
        .map(
          ([valeur, texte]) => `<option value="${valeur}" ${n.rang === valeur ? "selected" : ""}>${esc(texte)}</option>`
        )
        .join("")}</select></div>
      <p class="small">Changer de niveau règle tout d'un coup : colonnes du tableau, bande, touches, nombre mystère.</p>
      <h4>Bande numérique</h4>
      <div class="ligne"><span class="reglagesNumerationEtiquette">De</span>` +
      `<input type="number" data-reglage-numeration-borne="debut" value="${maths.debut}" min="0" max="${lim}" step="${pas}" style="width:6rem"> ` +
      `à ` +
      `<input type="number" data-reglage-numeration-borne="fin" value="${maths.fin}" min="1" max="${lim}" step="${pas}" style="width:6rem"></div>
      <div class="ligne"><span class="reglagesNumerationEtiquette">De … en …</span>` +
      `<select data-reglage-numeration-borne="pas">${optionsDuPas(PAS, pas)}</select>` +
      `<span class="small">40 cases au plus ; la bande suit le nombre</span></div>
      <h4>Représentation et couleurs</h4>
      <div class="ligne"><button class="btn" data-asp>Aspect et couleurs des éléments…</button></div>
      <div class="ligne"><span class="reglagesNumerationEtiquette">Couleurs</span><span class="boutonsSegmentes">${[
        ["classique", "U bleu, D rouge"],
        ["montessori", "U vert, D bleu"],
      ]
        .map(
          ([cle, texte]) =>
            `<button class="btn${(couleurs || "classique") === cle ? " on" : ""}" data-reglage-numeration-couleurs="${cle}" title="${esc(COULEURS_NUM[cle].nom)}">${esc(texte)}</button>`
        )
        .join("")}</span></div>
      <label class="caseACocher ligne"><input type="checkbox" data-garder${maths.garderCouleurs === false ? "" : " checked"}> Un paquet garde les couleurs de ses éléments</label>
      <p class="small">Cochée : 8 unités orange et 2 rouges font une dizaine de 8 cases orange et 2 rouges, ` +
      `dans le même ordre ; « Casser » rend à chacune sa couleur. Décochée : le paquet prend la couleur de son rang. ` +
      `Les éléments se colorient avec l'outil « Colorier » du dock.</p>
      <h4>Sélection et outils du dock</h4>
      <div class="ligne"><span class="reglagesNumerationEtiquette">Sélection de zone</span>` +
      `<span class="rnFormes" role="group" aria-label="Forme de la sélection de zone">${Manip.htmlFormes(Manip.formeSel(), "Sélection de zone")}</span></div>
      <p class="small">Sans outil : un clic sélectionne un élément ; un clic maintenu dans le vide trace la ` +
      `zone de sélection ; un clic maintenu sur la sélection la déplace ; Suppr la retire du tableau.</p>
      <label class="caseACocher ligne">` +
      `<input type="checkbox" data-retour-outils="paquet"${maths.retourOutils?.paquet === false ? "" : " checked"}> Après « Faire un paquet », revenir tout de suite au déplacement</label>
      <label class="caseACocher ligne">` +
      `<input type="checkbox" data-retour-outils="casser"${maths.retourOutils?.casser === false ? "" : " checked"}> Après « Casser », revenir tout de suite au déplacement</label>
      <p class="small">Décochée, l'outil reste pris pour faire (ou casser) plusieurs paquets de suite ; un clic sur l'outil, dans le dock, le pose.</p>
      <h4>Clavier</h4>
      <div class="ligne"><span class="reglagesNumerationEtiquette">Touches 0 à 9</span>` +
      `<select data-reglage-numeration-touches="chiffres">${option(n.chiffres, n.rang)}</select>` +
      `<span class="small">nombre de … affichés</span></div>
      <div class="ligne"><span class="reglagesNumerationEtiquette">Flèches ↑ ↓</span>` +
      `<select data-reglage-numeration-touches="flechesHautBas">${option(n.flechesHautBas, n.rang)}</select>` +
      `<span class="small">un·e de plus / de moins</span></div>
      <div class="ligne"><span class="reglagesNumerationEtiquette">Flèches ← →</span>` +
      `<select data-reglage-numeration-touches="flechesGaucheDroite">${option(n.flechesGaucheDroite, n.rang)}</select>` +
      `<span class="small">un·e de plus / de moins</span></div>
      <p class="small">1 puis 0 rapidement : 10 · Suppr : retire les éléments sélectionnés (sans sélection : ` +
      `zéro). Les échanges sont automatiques : 10 unités forment une dizaine, 10 dizaines une ` +
      `centaine… et inversement (50 − 1 = 49).</p>`
    );
  },
  /** Branche les réglages du panneau ; apres redessine le panneau. */
  brancher(conteneur, apres) {
    // après un réglage : on prévient l'appelant, et si le tableau est affiché on le redessine
    const suite = () => {
      apres?.();
      if (vue === "tab") Tableau.rendre();
    };
    // touches et flèches : le rang de chaque geste ; le nombre affiché est reposé avec les nouveaux réglages
    conteneur.querySelectorAll("[data-reglage-numeration-touches]").forEach(
      element =>
        (element.onchange = () => {
          ecrireNumeration({ ...reglagesNumeration(), [element.dataset.reglageNumerationTouches]: element.value });
          Tableau.poserNombre(Tableau.nombre());
          suite();
        })
    );
    // changer de niveau règle tout d'un coup (colonnes, bande, touches, nombre mystère) : Tableau.choisirNiveau s'en charge
    $("[data-niv]", conteneur).onchange = evenement => {
      Tableau.choisirNiveau(evenement.target.value);
      apres?.();
    };
    // bande numérique : début et fin alignés sur le pas ; de 10 à 40 pas (20 après un changement de pas), sans dépasser le niveau
    conteneur.querySelectorAll("[data-reglage-numeration-borne]").forEach(
      element =>
        (element.onchange = () => {
          const lim = 10 * RANGS[reglagesNumeration().rang].v,
            valeurDe = k => +$(`[data-reglage-numeration-borne="${k}"]`, conteneur).value;
          const pas = Math.max(1, valeurDe("pas") || 1);
          let debut = Math.max(0, Math.floor((valeurDe("debut") || 0) / pas) * pas),
            fin = Math.ceil((valeurDe("fin") || 0) / pas) * pas;
          if (element.dataset.reglageNumerationBorne === "pas" || fin <= debut) fin = debut + 20 * pas;
          fin = Math.min(fin, debut + 40 * pas, lim);
          if (fin - debut < 10 * pas) debut = Math.max(0, fin - 10 * pas);
          Tableau.regler(etat => {
            etat.maths.debut = debut;
            etat.maths.fin = fin;
            etat.maths.pas = pas;
          });
          suite();
        })
    );
    $("[data-asp]", conteneur).onclick = () => AspectBoites.ouvrir(() => Tableau.majNombre());
    conteneur.querySelectorAll(".rnFormes [data-forme-paquet]").forEach(
      element =>
        (element.onclick = () => {
          Tableau.regler(etat => {
            etat.maths.selForme = element.dataset.formePaquet;
          });
          apres?.();
        })
    );
    conteneur.querySelectorAll("[data-retour-outils]").forEach(
      element =>
        (element.onchange = () =>
          Tableau.regler(etat => {
            etat.maths.retourOutils = {
              ...(etat.maths.retourOutils || {}),
              [element.dataset.retourOutils]: element.checked,
            };
          }))
    );
    conteneur.querySelectorAll("[data-reglage-numeration-couleurs]").forEach(
      element =>
        (element.onclick = () => {
          Tableau.regler(etat => (etat.couleursNum = element.dataset.reglageNumerationCouleurs));
          suite();
        })
    );
    $("[data-garder]", conteneur)?.addEventListener("change", evenement =>
      Tableau.regler(etat => {
        etat.maths.garderCouleurs = evenement.target.checked;
      })
    );
  },
  /** Ouvre (ou ferme) le panneau des réglages de la numération. */
  ouvrir() {
    Panneaux.basculer("numR", { titre: "Réglages · Numération", icone: "nombres", largeur: 46, h: 44 }, corps => {
      const redessiner = () => {
        corps.innerHTML = `<div class="rg rgNum">${this.html()}</div>`;
        this.brancher(corps, redessiner);
      };
      redessiner();
    });
  },
};

export { ReglagesNum };
