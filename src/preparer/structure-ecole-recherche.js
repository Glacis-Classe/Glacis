/* STRUCTURE DE L'ÉCOLE, RECHERCHE DES COMBINAISONS : pour une tolérance autour de la moyenne, les bornes de l'effectif
   d'une classe et de la part de chaque niveau, puis l'énumération des combinaisons de classes possibles (combien de
   classes de chaque sorte), niveau par niveau, en écartant tôt celles qui ne peuvent pas aboutir.
   Couche : fonctions (preparer/). Partie de Structure (structure-ecole.js), ajoutée par Structure.declarerPartie ;
     n'emploie rien d'autre.
   Données : aucune ; calcule à partir du problème préparé par Structure.proposer0.
   Accroches : aucune.
   Pourquoi ainsi : la recherche, faite de calculs purs, forme un tout ; à part, elle garde structure-ecole.js sous les
     1 000 lignes de code. La note et la répartition de chaque combinaison (evaluer, repartition) restent dans
     structure-ecole.js. */

import { Structure } from "./structure-ecole.js";

/** @typedef {import("./structure-ecole.js").MembresDeLaRecherche} MembresDeLaRecherche */
/** @typedef {import("./structure-ecole.js").TypeDeClasse} TypeDeClasse */

Structure.declarerPartie(
  /** @type {MembresDeLaRecherche & ThisType<MembresDeLaRecherche>} */ ({
    /* pour une tolérance : l'effectif d'une classe va de mn à mx ; lbT, ubT : la part d'un niveau dans une classe de ce
     type ; null si aucune répartition n'est possible */
    bornes(parametres, tol) {
      const { N: nombreClasses, T: total, mini, seuil } = parametres;
      const minimum = Math.max(1, Math.floor(total / nombreClasses) - tol),
        maximum = Math.min(
          Math.ceil(total / nombreClasses) + tol,
          Math.max(Math.ceil(total / nombreClasses) + 3, seuil + 4)
        ); // jamais de classe très au-delà du seuil
      if (nombreClasses * minimum > total || nombreClasses * maximum < total) return null;
      const lbT = (/** @type {TypeDeClasse} */ type) => (type.multiniveau ? mini : minimum),
        ubT = (/** @type {TypeDeClasse} */ type) =>
          type.multiniveau ? maximum - mini * (type.fin - type.debut) : maximum; // part d'un niveau dans une classe de ce type
      return { minimum, maximum, lbT, ubT };
    },
    /* les combinaisons de classes (combien de classes de chaque type) qui peuvent accueillir tous les élèves ;
     R : l'état de la recherche (c : la combinaison en cours, lim : nombre maximal de cours identiques à plusieurs
     niveaux pour cette passe, forcer : imposer les cours doubles souhaités) */
    combinaisons(parametres, bornes) {
      const { N: nombreClasses, E: effectifs, comptesVoulus, TYPES } = parametres;
      const recherche = {
        combis: [],
        dejaVu: new Set(),
        compteurs: new Array(TYPES.length).fill(0),
        lim: 1,
        forcer: false,
        /* après le niveau a : les élèves des niveaux 0..a doivent tenir dans les classes déjà décidées,
         et ceux des niveaux suivants dans les classes ouvertes + celles qui restent à décider */
        avant: effectifs.map((_, i) => effectifs.slice(0, i + 1).reduce((somme, effectif) => somme + effectif, 0)),
      };
      /* passes successives : d'abord les structures simples (au plus 1 cours de chaque sorte),
       puis 2, 3… ; avec des cours doubles souhaités, on commence par les imposer */
      /** @type {Array<[number, boolean]>} */
      const passes = [
        ...(Object.keys(comptesVoulus).length
          ? /** @type {Array<[number, boolean]>} */ ([
              [1, true],
              [2, true],
              [nombreClasses, true],
            ])
          : []),
        [1, false],
        [2, false],
        [3, false],
        [nombreClasses, false],
      ];
      for (const [nom, fonction] of passes) {
        if (recherche.combis.length >= 6000) break;
        recherche.lim = nom;
        recherche.forcer = fonction;
        this.explorer(parametres, bornes, recherche, 0, nombreClasses);
      }
      return recherche.combis;
    },
    /* les élèves du niveau i tiennent-ils dans les classes déjà décidées qui le couvrent ? */
    niveauOk(parametres, bornes, recherche, i) {
      const { E: effectifs, TYPES } = parametres,
        { lbT, ubT } = bornes,
        compteurs = recherche.compteurs;
      let bas = 0,
        haut = 0;
      TYPES.forEach((type, rangType) => {
        if (compteurs[rangType] && type.debut <= i && i <= type.fin) {
          bas += compteurs[rangType] * lbT(type);
          haut += compteurs[rangType] * ubT(type);
        }
      });
      return bas <= effectifs[i] && effectifs[i] <= haut;
    },
    /* après le niveau a (reste : classes encore à décider), les comptes tiennent-ils de part et d'autre ? */
    bilanOk(parametres, bornes, recherche, niveau, reste) {
      const { T: total, mini, TYPES } = parametres,
        { minimum, maximum } = bornes,
        { compteurs, avant } = recherche;
      let pLo = 0,
        pHi = 0,
        sLo = reste * minimum,
        sHi = reste * maximum;
      TYPES.forEach((type, rangType) => {
        if (!compteurs[rangType] || type.debut > niveau) return;
        const dedans = Math.min(type.fin, niveau) - type.debut + 1,
          dehors = type.fin - Math.min(type.fin, niveau);
        if (!dehors) {
          pLo += compteurs[rangType] * (type.multiniveau ? Math.max(minimum, mini * dedans) : minimum);
          pHi += compteurs[rangType] * maximum;
        } else {
          pLo += compteurs[rangType] * mini * dedans;
          pHi += compteurs[rangType] * (maximum - mini * dehors);
          sLo += compteurs[rangType] * mini * dehors;
          sHi += compteurs[rangType] * (maximum - mini * dedans);
        }
      });
      const restant = total - avant[niveau];
      return pLo <= avant[niveau] && avant[niveau] <= pHi && sLo <= restant && restant <= sHi;
    },
    /* recherche en profondeur : le nombre de classes du type k, puis des suivants (reste : classes encore à décider) */
    explorer(parametres, bornes, recherche, k, reste) {
      const { niveaux: niveauxPresents, E: effectifs, mini, comptesVoulus, TYPES } = parametres,
        { minimum, maximum, lbT, ubT } = bornes,
        compteurs = recherche.compteurs;
      if (recherche.combis.length >= 6000) {
        parametres.trop = true;
        return;
      }
      if (k === TYPES.length) {
        const cle = compteurs.join(",");
        if (!reste && !recherche.dejaVu.has(cle)) {
          recherche.dejaVu.add(cle);
          recherche.combis.push([...compteurs]);
        }
        return;
      }
      const type = TYPES[k];
      if (!type.multiniveau) {
        // classe simple : son nombre découle de ce qui reste à placer dans ce niveau
        let bas = 0,
          haut = 0;
        TYPES.forEach((autreType, numero) => {
          if (numero !== k && compteurs[numero] && autreType.debut <= type.debut && type.debut <= autreType.fin) {
            bas += compteurs[numero] * lbT(autreType);
            haut += compteurs[numero] * ubT(autreType);
          }
        });
        const plancher = Math.max(0, Math.ceil((effectifs[type.debut] - haut) / maximum)),
          plafond = Math.min(reste, Math.floor((effectifs[type.debut] - bas) / minimum));
        for (let valeur = plancher; valeur <= plafond; valeur++) {
          compteurs[k] = valeur;
          if (
            this.niveauOk(parametres, bornes, recherche, type.debut) &&
            this.bilanOk(parametres, bornes, recherche, type.debut, reste - valeur)
          )
            this.explorer(parametres, bornes, recherche, k + 1, reste - valeur);
        }
        compteurs[k] = 0;
        return;
      }
      const voulu =
        type.fin - type.debut === 1
          ? comptesVoulus[`${niveauxPresents[type.debut].n}-${niveauxPresents[type.fin].n}`] || 0
          : 0;
      const cmax = Math.min(
        reste,
        Math.max(recherche.lim, voulu),
        ...Array.from({ length: type.fin - type.debut + 1 }, (_, j) => Math.floor(effectifs[type.debut + j] / mini))
      );
      for (let valeur = recherche.forcer ? voulu : 0; valeur <= cmax; valeur++) {
        compteurs[k] = valeur;
        this.explorer(parametres, bornes, recherche, k + 1, reste - valeur);
      }
      compteurs[k] = 0;
    },
  })
);
