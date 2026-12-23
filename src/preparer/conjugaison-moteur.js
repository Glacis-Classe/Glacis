/* PRÉPARER › CONJUGAISON, le moteur : la forme d'un verbe à chaque temps et à chaque personne.
   Couche : fonctions (preparer/). Sorti de conjugaison.js sans rien changer ; emploie les listes de conjugaison-donnees.js.
   Données : ne lit ni n'écrit rien : rend des formes de verbes.
   Accroches : aucune. */
import { CJ_2E, CJ_DOUBLE, CJ_ETRE, CJ_IRR } from "./conjugaison-donnees.js";

/* l'accord du participe passé avec « être » : féminin, pluriel, ou « (e)s » quand le genre n'est pas connu */
function accordDuParticipe(/** @type {string} */ genre, /** @type {boolean} */ pluriel) {
  if (genre === "f") return pluriel ? "es" : "e";
  if (genre === "?") return pluriel ? "(e)s" : "(e)";
  return pluriel ? "s" : "";
}
/* une forme et sa variante permise (je paie ou je paye), gardée seulement si elle est différente */
function avecVariante(/** @type {string} */ principale, /** @type {?string} */ variante) {
  return { mot: principale, alt: variante && variante !== principale ? variante : null };
}
/** La conjugaison des verbes des fiches de Préparer (formes de chaque personne et de chaque temps). */
const Conjug = {
  E_IMP: ["ais", "ais", "ait", "ions", "iez", "aient"],
  E_FUT: ["ai", "as", "a", "ons", "ez", "ont"],
  /* le groupe du verbe : 3 pour un verbe irrégulier, 2 pour un verbe en -ir de la liste, 1 pour un verbe en -er */
  groupe(/** @type {string} */ verbe) {
    if (CJ_IRR[verbe]) return 3;
    if (CJ_2E.has(verbe)) return 2;
    return verbe.endsWith("er") ? 1 : 3;
  },
  /* radical d'un verbe en -er devant une terminaison donnée */
  rad1(/** @type {string} */ verbe, /** @type {string} */ fin) {
    let radical = verbe.slice(0, -2);
    const dur = /^[aoâ]/.test(fin); // devant a, o : ç et ge
    if (dur && radical.endsWith("c")) radical = radical.slice(0, -1) + "ç";
    if (dur && radical.endsWith("g")) radical += "e";
    return radical;
  },
  /* formes « e muet » : je, tu, il, ils (présent), tu (impératif), futur et conditionnel */
  muet(/** @type {string} */ verbe, /** @type {string} */ radical, /** @type {boolean} */ futur) {
    let alt = null;
    if (CJ_DOUBLE.has(verbe)) radical = radical + radical.slice(-1);
    else if (/[^é]e[bcdfghjklmnpqrstvwxz]$/.test(radical) || /^e[bcdfghjklmnpqrstvwxz]$/.test(radical))
      radical = radical.replace(/e([bcdfghjklmnpqrstvwxz])$/, "è$1");
    else if (!futur && /é[bcdfghjklmnpqrstvwxz]+$/.test(radical))
      radical = radical.replace(/é([bcdfghjklmnpqrstvwxz]+)$/, "è$1");
    else if (futur && /é[bcdfghjklmnpqrstvwxz]+$/.test(radical))
      alt = radical.replace(/é([bcdfghjklmnpqrstvwxz]+)$/, "è$1");
    else if (/[ou]y$/.test(radical)) radical = radical.slice(0, -1) + "i";
    else if (/ay$/.test(radical)) {
      alt = radical;
      radical = radical.slice(0, -1) + "i";
    }
    return { radical: radical, alt };
  },
  /* forme simple : {f, alt} */
  simple(/** @type {string} */ verbe, /** @type {string} */ temps, /** @type {number} */ personne) {
    const irr = CJ_IRR[verbe];
    if (irr) {
      const forme = this.simpleIrregulier(irr, temps, personne);
      if (forme !== undefined) return forme;
    }
    if (this.groupe(verbe) === 2) {
      const forme = this.simpleDeuxiemeGroupe(verbe, temps, personne);
      if (forme !== undefined) return forme;
    }
    return this.simplePremierGroupe(verbe, temps, personne);
  },
  /* un verbe irrégulier, d'après sa ligne de CJ_IRR (undefined : un temps qu'elle ne donne pas) */
  simpleIrregulier(
    /** @type {(typeof CJ_IRR)[string]} */ irr,
    /** @type {string} */ temps,
    /** @type {number} */ personne
  ) {
    const [formesPresent, radicalImparfait, radicalFutur, passeSimple, , imperatif] = irr;
    if (temps === "present") return { mot: formesPresent.split(" ")[personne] };
    if (temps === "imparfait") return { mot: radicalImparfait + this.E_IMP[personne] };
    if (temps === "futur") return { mot: radicalFutur + this.E_FUT[personne] };
    if (temps === "cond") return { mot: radicalFutur + this.E_IMP[personne] };
    if (temps === "ps") return { mot: passeSimple.split(" ")[personne] };
    if (temps === "imperatif") {
      const k = { 1: 0, 3: 1, 4: 2 }[personne];
      return imperatif && k != null ? { mot: imperatif.split(" ")[k] } : null;
    }
    return undefined;
  },
  /* un verbe du 2e groupe (finir : je finis, nous finissons) ; undefined : un autre temps */
  simpleDeuxiemeGroupe(/** @type {string} */ verbe, /** @type {string} */ temps, /** @type {number} */ personne) {
    const radical = verbe.slice(0, -2);
    if (temps === "present") return { mot: radical + ["is", "is", "it", "issons", "issez", "issent"][personne] };
    if (temps === "imparfait") return { mot: radical + "iss" + this.E_IMP[personne] };
    if (temps === "futur") return { mot: verbe + this.E_FUT[personne] };
    if (temps === "cond") return { mot: verbe + this.E_IMP[personne] };
    if (temps === "ps") return { mot: radical + ["is", "is", "it", "îmes", "îtes", "irent"][personne] };
    if (temps === "imperatif") {
      const k = { 1: 0, 3: 1, 4: 2 }[personne];
      return k != null ? { mot: radical + ["is", "issons", "issez"][k] } : null;
    }
    return undefined;
  },
  /* présent et impératif du 1er groupe (l'impératif n'a que tu, nous, vous) */
  presentPremierGroupe(/** @type {string} */ verbe, /** @type {string} */ temps, /** @type {number} */ personne) {
    const radicalBase = verbe.slice(0, -2);
    if (temps === "imperatif" && ![1, 3, 4].includes(personne)) return null;
    if (personne === 3) return { mot: this.rad1(verbe, "ons") + "ons" };
    if (personne === 4) return { mot: radicalBase + "ez" };
    const modele = this.muet(verbe, radicalBase, false),
      fin = temps === "imperatif" ? "e" : ["e", "es", "e", , , "ent"][personne];
    return avecVariante(modele.radical + fin, modele.alt && modele.alt + fin);
  },
  /* un verbe du 1er groupe (et ce qui reste) : radical modifié devant un e muet (j'appelle, il achète, je paie) */
  simplePremierGroupe(/** @type {string} */ verbe, /** @type {string} */ temps, /** @type {number} */ personne) {
    const radicalBase = verbe.slice(0, -2);
    if (temps === "present" || temps === "imperatif") return this.presentPremierGroupe(verbe, temps, personne);
    if (temps === "imparfait") {
      const fin = this.E_IMP[personne];
      return { mot: this.rad1(verbe, fin) + fin };
    }
    if (temps === "futur" || temps === "cond") {
      const modele = this.muet(verbe, radicalBase, true),
        fin = temps === "futur" ? this.E_FUT[personne] : this.E_IMP[personne];
      return avecVariante(modele.radical + "er" + fin, modele.alt && modele.alt + "er" + fin);
    }
    if (temps === "ps") {
      const fin = ["ai", "as", "a", "âmes", "âtes", "èrent"][personne];
      return { mot: this.rad1(verbe, fin) + fin };
    }
    return null;
  },
  participe(/** @type {string} */ verbe) {
    return CJ_IRR[verbe]?.[4] || (this.groupe(verbe) === 2 ? verbe.slice(0, -2) + "i" : verbe.slice(0, -2) + "é");
  },
  auxEtre(/** @type {string} */ verbe) {
    return CJ_ETRE.has(verbe);
  },
  /* forme conjuguée (avec auxiliaire pour les temps composés) ; s = sujet {p, g:"m"|"f"|"?"} */
  forme(
    /** @type {string} */ verbe,
    /** @type {string} */ temps,
    /** @type {import("./conjugaison.js").SujetDePhrase} */ sujet
  ) {
    const personne = sujet.personne;
    if (temps === "pc" || temps === "pqp") {
      const e = this.auxEtre(verbe),
        aux = /** @type {{ mot: string }} */ (
          this.simple(e ? "être" : "avoir", temps === "pc" ? "present" : "imparfait", personne)
        ).mot;
      let participe = this.participe(verbe);
      if (e) {
        const pluriel = personne >= 3;
        participe += accordDuParticipe(sujet.genre, pluriel);
      }
      return { mot: aux + " " + participe };
    }
    return this.simple(verbe, temps, personne);
  },
  /* « je » + voyelle → « j' » */
  avec(/** @type {string} */ sujet, /** @type {string} */ forme) {
    return /^je$/i.test(sujet) && /^[aeéèêiîoôuûh]/i.test(forme)
      ? sujet.slice(0, 1) + "'" + forme
      : sujet + " " + forme;
  },
};

export { Conjug };
