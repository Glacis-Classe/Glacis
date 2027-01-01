/* Minuteur, sa fenêtre : la demander à Panneaux, à la bonne taille, avec son bouton « Détacher ».
   Couche : fonctions (outils/). Emploie coeur/panneaux.js et le journal des erreurs ; employé par outils/minuteur.js.
   Données : la place de la fenêtre, retenue par Panneaux sur ce poste (localStorage).
   Accroches : aucune.
   Pourquoi ainsi : deux gestes demandent la même fenêtre. La touche M et le dock la ferment si elle est ouverte ; un geste
     qui lance le minuteur (« jusqu'à la fin de l'activité », une étape de la séance) la laisse à l'écran. */
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { Panneaux } from "../coeur/panneaux.js";

/** Une place retenue à l'ancienne taille d'origine (24 × 40 rem) prend la nouvelle (30 × 44). @param {number} rem */
function agrandirLAnciennePlace(rem) {
  const memoire = Panneaux.memoire(),
    ancienne = memoire.minuteur;
  if (!ancienne || Math.abs(ancienne.w / rem - 24) >= 0.6 || Math.abs(ancienne.h / rem - 40) >= 0.6) return;
  memoire.minuteur = {
    w: 30 * rem,
    h: 44 * rem,
    x: Math.max(0, Math.min(ancienne.x - 6 * rem, innerWidth - 30 * rem - 10)),
    y: Math.max(0, Math.min(ancienne.y, innerHeight - 44 * rem - 10)),
  };
  try {
    localStorage.setItem(Panneaux.CLE, JSON.stringify(memoire));
  } catch (erreur) {
    JournalErreurs.rattrapee(erreur, "Minuteur : taille de la fenêtre");
  }
}

/** Demande la fenêtre du minuteur ; détachée, c'est elle qui passe devant.
 *  @param {typeof import("./minuteur.js").Minuteur} minuteur @param {"ouvrir"|"basculer"} demande basculer : la ferme si elle
 *  est ouverte */
function demanderLaFenetre(minuteur, demande) {
  if (minuteur.pip) return minuteur.pip.focus();
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  if (!document.getElementById("panneau-minuteur")) agrandirLAnciennePlace(rem);
  const fenetre = {
    titre: "Minuteur",
    icone: "minuteur",
    largeur: 30,
    h: 44,
    x: innerWidth - (6.2 + 31.5) * rem,
    y: 5.6 * rem,
    agrandir: true,
  };
  /** @param {HTMLElement} corps @param {HTMLElement} panneau */
  const remplir = (corps, panneau) => {
    if ("documentPictureInPicture" in window) {
      Panneaux.action(panneau, {
        icone: "detacher",
        nom: "Détacher : garder le minuteur au-dessus de toutes les fenêtres (autres logiciels, sites…)",
        clic: () => minuteur.detacher(),
      });
    }
    minuteur.construire(corps, panneau);
  };
  if (demande === "ouvrir") Panneaux.ouvrir("minuteur", fenetre, remplir);
  else Panneaux.basculer("minuteur", fenetre, remplir);
}

export { demanderLaFenetre };
