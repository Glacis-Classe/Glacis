/* PRÉPARER › STRUCTURE D'ÉCOLE
   Effectifs par niveau, classes (simples ou à plusieurs niveaux), reste à
   répartir, plusieurs scénarios à comparer. Enregistré automatiquement
   dans preparer/structure-ecole.json. Impression de la structure.
   Couche : fonctions (preparer/) ; outil de Préparer (Preparer.declarerOutil), impression par A4.
   Données : propriétaire de preparer/structure-ecole.json (Store « structure », declarerDonnee).
   Accroches : aucune.
   Pourquoi ainsi : proposer0 énumère les combinaisons de classes en profondeur (au plus 6 000 par tolérance), puis
     répartit et note chacune ; ses étapes se passent l'énoncé (P), les bornes (B) et l'état de la recherche (R) au lieu
     de variables partagées . */
import { $, esc } from "../coeur/page.js";
import { dateTexte, maintenant } from "../coeur/temps.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { declarerDonnee, Store } from "../coeur/stockage.js";
import { Dialogue } from "../coeur/dialogues.js";
import { BarreSortie } from "../documents/barre-sortie.js";
import { A4 } from "../documents/fiche-a4.js";
import { Preparer } from "./preparer.js";

declarerDonnee("structure", "preparer/structure-ecole.json", { scenarios: [], courant: null });
const SE_NIVEAUX = ["TPS", "PS", "MS", "GS", "CP", "CE1", "CE2", "CM1", "CM2", "ULIS", "UPE2A"];
const SE_HORS = ["ULIS", "UPE2A"]; // dispositifs : leurs élèves sont comptés dans leur classe de référence
/* l'état d'un reste à répartir : 0 = juste, positif = il reste des élèves, négatif = trop */
function etatDuReste(reste) {
  if (reste === 0) return "ok";
  if (reste > 0) return "reste";
  return "structureTrop";
}

/* le reste d'un niveau, écrit : « ✓ 0 », le nombre d'élèves qui restent, ou « … (trop) » */
function resteAffiche(reste) {
  if (reste === 0) return "✓ 0";
  if (reste > 0) return reste;
  return `${reste} (trop)`;
}

/* une ligne du tableau des niveaux : nom, effectif, réparti, reste, Monter, Descendre, Retirer */
function ligneDuNiveauHtml(niveau, i) {
  return (
    `<tr data-niveau-indice="${i}"><td><b>${esc(niveau.n)}</b></td>` +
    `<td><input type="number" aria-label="Effectif : ${esc(niveau.n)}" min="0" max="400" value="${niveau.effectif || 0}" data-eff data-champ-structure="e${i}"></td><td>${niveau.rep}</td>
            <td><span class="structureReste ${etatDuReste(niveau.reste)}">${resteAffiche(niveau.reste)}</span></td>
            <td class="structureNiveauActions"><button class="btn mini" data-deplacer-niveau="-1" title="Monter">${svg("haut")}</button>` +
    `<button class="btn mini" data-deplacer-niveau="1" title="Descendre">${svg("bas")}</button>` +
    `<button class="btn mini" data-x title="Retirer ce niveau">${svg("fermer")}</button></td></tr>`
  );
}

/* l'effectif d'un niveau dans une classe */
function repartitionDuNiveauHtml(classe, niveau, i) {
  return (
    `<label class="${classe.repartition?.[niveau.n] !== undefined ? "on" : ""}"><span>${esc(niveau.n)}</span>` +
    `<input type="number" aria-label="${esc(niveau.n)} dans cette classe" min="0" max="40" ` +
    `data-niveau-repartition="${esc(niveau.n)}" data-champ-structure="r${i}-${esc(niveau.n)}" ` +
    `value="${classe.repartition?.[niveau.n] ?? ""}" placeholder="–"></label>`
  );
}

/* l'effectif d'un niveau sur la page imprimée, et ce qui reste à répartir (ou est en trop) */
function effectifImprimeHtml(niveau) {
  let reste = "";
  if (niveau.reste)
    reste = `<br><small>${niveau.reste > 0 ? `reste ${niveau.reste}` : `${-niveau.reste} en trop`}</small>`;
  return `<td class="n">${niveau.effectif || 0}${reste}</td>`;
}

/* les sortes de classes possibles, rangées par premier niveau : d'abord les cours à plusieurs niveaux (pas plus de
   max niveaux, sans niveau « jamais en double »), puis la classe simple (dont le nombre se déduit) */
function typesDeClasses(nombreNiveaux, max, seul) {
  const types = [];
  for (let debut = 0; debut < nombreNiveaux; debut++) {
    for (let fin = debut + 1; fin < nombreNiveaux && fin - debut < max; fin++) {
      if (seul.slice(debut, fin + 1).some(Boolean)) break;
      types.push({ debut: debut, fin: fin, multiniveau: true });
    }
    types.push({ debut: debut, fin: debut, multiniveau: false });
  }
  return types;
}

/* range les propositions : d'abord celles qui ont tous les cours doubles souhaités, puis selon le tri choisi
   (« Privilégier les cours doubles » : un cours double devient un atout au lieu d'un défaut) */
function rangerLesPropositions(liste, tri) {
  const score =
    tri === "plus"
      ? proposition => proposition.equ - 10 * proposition.doubles + 45 * proposition.triples
      : proposition => proposition.equ + 12 * proposition.doubles + 45 * proposition.triples;
  const comparer =
    tri === "doubles"
      ? (premiere, seconde) =>
          premiere.triples - seconde.triples || premiere.doubles - seconde.doubles || premiere.equ - seconde.equ
      : (premiere, seconde) => score(premiere) - score(seconde);
  liste.sort((premiere, seconde) => premiere.manque - seconde.manque || comparer(premiere, seconde));
}

/* une rangée de boutons exclusifs pour un réglage de la recherche de structures */
function segmentDeGenerationHtml(cle, valeurChoisie, options) {
  const bouton = ([valeur, texte]) =>
    `<button class="btn${String(valeurChoisie) === String(valeur) ? " on" : ""}" ` +
    `data-generation-cle="${cle}" data-generation-valeur="${valeur}">${esc(texte)}</button>`;
  return `<span class="boutonsSegmentes">${options.map(bouton).join("")}</span>`;
}

/* le « s » du pluriel */
function pluriel(nombre) {
  return nombre > 1 ? "s" : "";
}

/* « 2 cours doubles · 1 cours triple » */
function coursMultiplesTexte(proposition) {
  const doubles = proposition.doubles ? `${proposition.doubles} cours double${pluriel(proposition.doubles)}` : "";
  const triples = proposition.triples ? `${proposition.triples} cours triple${pluriel(proposition.triples)}` : "";
  return `${doubles}${proposition.doubles && proposition.triples ? " · " : ""}${triples}`;
}

/* l'étiquette d'un cours double souhaité : obtenu, ou combien il en manque */
function etiquetteDuVouluHtml(voulu, nombreVoulu, proposition) {
  const nombre = proposition.avec[voulu] || 0;
  if (nombre >= nombreVoulu) return `<span class="seTag ok">✓ ${nombre > 1 ? nombre + " " : ""}${esc(voulu)}</span>`;
  const manque = nombre ? `${nombre} ${esc(voulu)} sur ${nombreVoulu}` : `sans ${esc(voulu)}`;
  return `<span class="seTag structureTrop">${manque}</span>`;
}

/* les étiquettes d'une proposition : cours doubles ou triples, cours souhaités, écart des effectifs, classes lourdes */
function etiquettesDeLaPropositionHtml(proposition, comptesVoulus, seuil) {
  return [
    proposition.doubles + proposition.triples === 0
      ? `<span class="seTag ok">aucun cours double</span>`
      : `<span class="seTag">${coursMultiplesTexte(proposition)}</span>`,
    ...Object.entries(comptesVoulus).map(([voulu, nombreVoulu]) =>
      etiquetteDuVouluHtml(voulu, nombreVoulu, proposition)
    ),
    `<span class="seTag${proposition.max - proposition.min <= 2 ? " ok" : ""}">de ${proposition.min} à ${proposition.max} élèves</span>`,
    proposition.lourdes ? `<span class="seTag structureTrop">${proposition.lourdes} au-delà de ${seuil}</span>` : "",
  ].join("");
}

/* une classe d'une proposition : son nom, ses niveaux (cours à plusieurs niveaux) et son effectif */
function ligneDeClasseHtml(repartition, total, nom, seuil) {
  const cles = Object.keys(repartition);
  const niveaux = cles.length > 1 ? cles.map(niveau => `${repartition[niveau]} ${esc(niveau)}`).join(" + ") : "";
  return (
    `<tr class="${cles.length > 1 ? "dbl" : ""}${total > seuil ? " lourd" : ""}"><td>${esc(nom)}</td>` +
    `<td>${niveaux}</td><td class="n">${total}</td></tr>`
  );
}

/* au-delà du seuil en moyenne : combien de classes essayer */
function alerteDeMoyenneHtml(moy, seuil, total) {
  if (!(moy > seuil)) return "";
  return ` — <span class="seAlerte">au-delà de ${seuil} : essayez ${Math.ceil(total / seuil)} classes</span>`;
}

/* les niveaux qu'on peut interdire en cours double */
function boutonsSeulsHtml(niveauxPresents, generation) {
  const bouton = niveau =>
    `<button class="btn mini${generation.seuls.includes(niveau.n) ? " on" : ""}" data-seul="${esc(niveau.n)}">` +
    `${esc(niveau.n)}</button>`;
  return niveauxPresents.map(bouton).join("") || "—";
}

/* un cours double qu'on peut souhaiter : demandé (avec son nombre, un de moins, un de plus) ou non */
function boutonDuVouluHtml(voulu, comptesVoulus) {
  if (!comptesVoulus[voulu]) return `<button class="btn mini" data-voulu="${esc(voulu)}">${esc(voulu)}</button>`;
  return (
    `<span class="structureVoulu"><button class="btn mini on" data-voulu="${esc(voulu)}" title="Ne plus le demander">${esc(voulu)}</button>` +
    `<button class="btn mini" data-effectif-voulu="${esc(voulu)}" data-ecart-voulu="-1" title="Un de moins">${svg("moins")}</button>` +
    `<b>×${comptesVoulus[voulu]}</b>` +
    `<button class="btn mini" data-effectif-voulu="${esc(voulu)}" data-ecart-voulu="1" title="Un de plus">${svg("ajouter")}</button></span>`
  );
}

/* sur la page imprimée : le nombre de cours à plusieurs niveaux d'une proposition */
function coursAPlusieursNiveauxTexte(proposition) {
  const nombre = proposition.doubles + proposition.triples;
  return nombre ? `${nombre} cours à plusieurs niveaux` : "aucun cours double";
}

/** Préparer › Structure de l'école : répartir les élèves des niveaux en classes. */
const Structure = {
  /** Une partie de l'objet écrite dans un autre fichier (structure-ecole-recherche.js : l'énumération des
   *  combinaisons de classes) ajoute ses membres ; elle ne remplace rien. @param {object} partie */
  declarerPartie(partie) {
    for (const k of Object.keys(partie)) {
      if (Object.hasOwn(this, k))
        throw new Error(`Structure.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
      this[k] = partie[k];
    }
  },
  data() {
    return Store.get("structure");
  },
  id() {
    return Math.random().toString(36).slice(2, 9);
  },
  courant() {
    const donnees = this.data();
    return donnees.scenarios.find(scenario => scenario.id === donnees.courant) || donnees.scenarios[0] || null;
  },
  /** Modifie une copie des données, puis la range et redessine. */
  modifier(modifier, redessiner = true) {
    const donnees = structuredClone(this.data()),
      scenario = donnees.scenarios.find(scenario => scenario.id === (donnees.courant || donnees.scenarios[0]?.id));
    if (!scenario) return;
    modifier(scenario, donnees);
    scenario.maj = new Date().toISOString();
    Store.set("structure", donnees);
    if (redessiner) this.plusTard();
  },
  /* redessiner après que le curseur a changé de case, puis le remettre dans la même case */
  /* on redessine sans perdre le champ (ou le bouton) où se trouve le curseur */
  plusTard() {
    setTimeout(() => {
      const actif = document.activeElement,
        k = actif?.dataset?.champStructure,
        champs = () => [...(this.zone?.querySelectorAll("input,select,button,textarea") || [])],
        n = champs().indexOf(actif);
      this.rendreTout();
      let e = null;
      if (k) e = this.zone?.querySelector(`[data-champ-structure="${CSS.escape(k)}"]`);
      else if (n >= 0) e = champs()[n];
      if (e) {
        e.focus();
        e.select?.();
      }
    }, 0);
  },
  /** Fabrique un scénario de départ à partir d'un autre ou d'un modèle vide. */
  nouveau(nom, base) {
    const donnees = structuredClone(this.data());
    const scenario = base
      ? { ...structuredClone(base), id: this.id(), nom }
      : {
          id: this.id(),
          nom: nom || "Rentrée",
          seuil: 26,
          niveaux: ["CP", "CE1", "CE2", "CM1", "CM2"].map(niveau => ({ n: niveau, effectif: 0 })),
          classes: [],
        };
    donnees.scenarios.push(scenario);
    donnees.courant = scenario.id;
    Store.set("structure", donnees);
    return scenario;
  },
  /* calculs : réparti et reste par niveau, total par classe */
  bilan(scenario) {
    const repartition = {};
    scenario.classes.forEach(classe =>
      Object.entries(classe.repartition || {}).forEach(([niveau, effectif]) => {
        repartition[niveau] = (repartition[niveau] || 0) + (+effectif || 0);
      })
    );
    const niveauxRepartis = scenario.niveaux.map(niveau => ({
      ...niveau,
      rep: repartition[niveau.n] || 0,
      reste: (+niveau.effectif || 0) - (repartition[niveau.n] || 0),
    }));
    const cls = scenario.classes.map(classe => ({
      ...classe,
      total: Object.values(classe.repartition || {}).reduce((somme, effectif) => somme + (+effectif || 0), 0),
    }));
    return {
      niv: niveauxRepartis,
      cls,
      total: niveauxRepartis.reduce((somme, niveau) => somme + (+niveau.effectif || 0), 0),
      totalRep: cls.reduce((somme, classe) => somme + classe.total, 0),
    };
  },
  nomAuto(classe) {
    const noms = Object.keys(classe.repartition || {}).filter(niveau => classe.repartition[niveau] !== undefined);
    return noms.length ? noms.join("-") : "Classe";
  },
  /** Dessine l'écran dans la zone donnée. */
  rendre(zone) {
    this.zone = zone;
    if (!this.data().scenarios.length)
      this.nouveau(
        "Rentrée " + (maintenant().getMonth() >= 6 ? maintenant().getFullYear() + 1 : maintenant().getFullYear())
      );
    this.rendreTout();
  },
  /** Dessine le bilan, les classes et les propositions. */
  rendreTout() {
    const zone = this.zone;
    if (!zone?.isConnected) return;
    const donnees = this.data(),
      scenario = this.courant(),
      bornes = this.bilan(scenario),
      moy = bornes.cls.length ? bornes.totalRep / bornes.cls.length : 0;
    zone.innerHTML = this.htmlTout(donnees, scenario, bornes, moy);
    this.brancherScenarios(zone, scenario, donnees);
    this.brancherNiveaux(zone, scenario);
    if (this.vue === "propos") {
      this.lierPropos(zone, scenario);
      return;
    }
    this.brancherClasses(zone, scenario);
  },
  /* l'écran : scénarios, effectifs par niveau, classes ou structures proposées */
  htmlTout(donnees, scenario, bornes, moy) {
    // deux cartes : à gauche le scénario, les effectifs par niveau et les réglages ; à droite les classes (ou les propositions automatiques)
    return (
      `<div class="structureGrille">
      <div class="card structureFormulaire">
        <div class="editeurLigne"><select id="structureScenario" aria-label="Scénario" style="flex:1">` +
      `${donnees.scenarios.map(autreScenario => `<option value="${autreScenario.id}"${autreScenario.id === scenario.id ? " selected" : ""}>${esc(autreScenario.nom)}</option>`).join("")}</select>
          <button type="button" class="btnIc" id="structureNouveau" title="Nouveau scénario ` +
      `vide" aria-label="Nouveau scénario vide">${svg("ajouter")}</button>` +
      `<button type="button" class="btnIc" id="structureDupliquer" title="Copier ce scénario (pour comparer, par ex. ` +
      `8 ou 9 classes)" aria-label="Copier ce scénario (pour comparer, par ex. 8 ou 9 ` +
      `classes)">${svg("dupliquer")}</button>` +
      `<button type="button" class="btnIc" id="structureRenommer" title="Renommer" aria-label="Renommer">${svg("crayonEdit")}</button>` +
      `<button type="button" class="btnIc danger" id="structureSupprimer" title="Supprimer ce ` +
      `scénario" aria-label="Supprimer ce scénario">${svg("corbeille")}</button></div>
        <p class="small plAuto">Enregistré automatiquement${Store.dir ? " dans Glacis/preparer" : ""}.</p>
        <h3>Effectifs par niveau</h3>
        <table class="structureNiveaux"><thead><tr><th>Niveau</th><th>Effectif</th><th>Réparti</th><th>Reste</th><th></th></tr></thead><tbody>
          ${bornes.niv.map(ligneDuNiveauHtml).join("")}
        </tbody><tfoot><tr><td>Total</td><td><b>${bornes.total}</b></td><td>${bornes.totalRep}</td><td>` +
      `<span class="structureReste ${etatDuReste(bornes.total - bornes.totalRep)}">${bornes.total - bornes.totalRep}</span>` +
      `</td><td></td></tr></tfoot></table>
        <div class="editeurLigne"><select id="structureNiveauAjout" aria-label="Niveau à ajouter">${SE_NIVEAUX.filter(
          nomNiveau => !scenario.niveaux.some(niveau => niveau.n === nomNiveau)
        )
          .map(nomNiveau => `<option>${nomNiveau}</option>`)
          .join("")}<option value="*">Autre…</option></select><button class="btn" id="seAddN">+ Niveau</button></div>
        <h3>Réglages</h3>
        <div class="editeurLigne"><span>Alerte au-delà de</span>` +
      `<input aria-label="Alerte au-delà de" type="number" min="5" max="40" id="seSeuil" data-champ-structure="seuil" value="${scenario.seuil || 26}" style="width:4.5rem"> élèves par classe</div>
        <div class="seResume"><b>${bornes.cls.length}</b> classe${bornes.cls.length > 1 ? "s" : ""} · ` +
      `<b>${bornes.totalRep}</b> élèves répartis · moyenne ` +
      `<b>${moy.toFixed(1).replace(".", ",")}</b> par classe</div>
      </div>
      <div class="card structureRepartition"><div class="seVue">` +
      `<button class="btn${this.vue !== "propos" ? " on" : ""}" data-vue="classes">Les classes</button>` +
      `<button class="btn${this.vue === "propos" ? " on" : ""}" data-vue="propos">${svg("eclair", "iconeSvg iconeDansTexte")}Propositions automatiques</button></div>
      ${
        this.vue === "propos"
          ? this.htmlPropos(scenario)
          : `<div class="editeurApercuEntete"><span class="small">Tapez le nombre d'élèves de chaque niveau dans chaque classe.</span><span style="flex:1"></span>
          <button class="btn" id="seAddC">${svg("ajouter", "iconeSvg iconeDansTexte")}Ajouter une classe</button>${BarreSortie.imprimer("seImp", "Imprimer la structure", "Structure de l'école")}</div>
        <div class="structureClasses">${
          bornes.cls.map((classe, i) => this.carteDeClasseHtml(classe, i, scenario)).join("") ||
          `<p class="small">Aucune classe : « Ajouter une classe », ou laissez Glacis les proposer (« Propositions automatiques »).</p>`
        }</div>`
      }
      </div></div>`
    );
  },
  /* une classe : son nom, son effectif, son enseignant, l'effectif de chaque niveau, Avancer, Reculer, Supprimer */
  carteDeClasseHtml(classe, i, scenario) {
    return (
      `<div class="structureClasse${classe.total > (scenario.seuil || 26) ? " lourd" : ""}" data-classe-indice="${i}">
          <div class="structureClasseEntete">` +
      `<input class="seNom" data-champ-structure="n${i}" value="${esc(classe.nom || "")}" placeholder="${esc(this.nomAuto(classe))}"><span class="seTot">${classe.total}</span></div>
          <input class="seEns" data-champ-structure="s${i}" value="${esc(classe.enseignant || "")}" placeholder="Enseignant·e (facultatif)">
          <div class="seRep">${scenario.niveaux.map(niveau => repartitionDuNiveauHtml(classe, niveau, i)).join("")}</div>
          <div class="structureClasseActions">` +
      `<button class="btn mini" data-deplacer-classe="-1" title="Avancer">${svg("precedent")}</button>` +
      `<button class="btn mini" data-deplacer-classe="1" title="Reculer">${svg("suivant")}</button>` +
      `<button class="btn mini" data-supprimer-classe title="Supprimer cette classe">${svg("fermer")}</button></div></div>`
    );
  },
  /* choisir, créer, dupliquer, renommer, supprimer un scénario */
  brancherScenarios(zone, scenario, donnees) {
    zone.onkeydown = evenement => {
      if (evenement.target.matches("input,select")) evenement.stopPropagation();
    };
    // changer de scénario : il devient le scénario courant
    $("#structureScenario", zone).onchange = evenement => {
      const copieDonnees = structuredClone(this.data());
      copieDonnees.courant = evenement.target.value;
      Store.set("structure", copieDonnees);
      this.rendreTout();
    };
    // nouveau scénario vide, nommé par l'enseignant (annuler ne crée rien)
    $("#structureNouveau", zone).onclick = async () => {
      const nom = await Dialogue.saisir({
        titre: "Nouveau scénario",
        valeur: "Scénario " + (donnees.scenarios.length + 1),
      });
      if (nom === null) return;
      this.nouveau(nom.trim() || "Scénario");
      this.rendreTout();
    };
    // dupliquer : copie du scénario courant
    $("#structureDupliquer", zone).onclick = () => {
      this.nouveau(scenario.nom + " (copie)", scenario);
      this.rendreTout();
    };
    $("#structureRenommer", zone).onclick = async () => {
      const nom = await Dialogue.saisir({ titre: "Nom du scénario", valeur: scenario.nom });
      if (nom === null || !nom.trim()) return;
      this.modifier(x => {
        x.nom = nom.trim();
      });
    };
    // supprimer après confirmation ; s'il n'en reste aucun, un scénario « Rentrée » est recréé
    $("#structureSupprimer", zone).onclick = async () => {
      if (
        !(await Dialogue.confirmer(`Supprimer le scénario « ${esc(scenario.nom)} » ?`, {
          ok: "Supprimer",
          danger: true,
        }))
      )
        return;
      const copieDonnees = structuredClone(this.data());
      copieDonnees.scenarios = copieDonnees.scenarios.filter(autreScenario => autreScenario.id !== scenario.id);
      copieDonnees.courant = copieDonnees.scenarios[0]?.id || null;
      Store.set("structure", copieDonnees);
      if (!copieDonnees.scenarios.length) this.nouveau("Rentrée");
      this.rendreTout();
    };
  },
  /* les effectifs par niveau, le seuil, les vues */
  brancherNiveaux(zone, scenario) {
    // une ligne par niveau : effectif, monter ou descendre, retirer
    zone.querySelectorAll("tr[data-niveau-indice]").forEach(ligne => {
      const i = +ligne.dataset.niveauIndice;
      $("[data-eff]", ligne).onchange = evenement =>
        this.modifier(x => {
          x.niveaux[i].effectif = Math.max(0, +evenement.target.value || 0);
        });
      ligne.querySelectorAll("[data-deplacer-niveau]").forEach(
        bouton =>
          (bouton.onclick = () =>
            this.modifier(x => {
              const k = i + +bouton.dataset.deplacerNiveau;
              if (k < 0 || k >= x.niveaux.length) return;
              [x.niveaux[i], x.niveaux[k]] = [x.niveaux[k], x.niveaux[i]];
            }))
      );
      // retirer un niveau : confirmation s'il a des élèves répartis ; ils sont aussi retirés des classes
      $("[data-x]", ligne).onclick = async () => {
        const n = scenario.niveaux[i].n;
        if (
          scenario.classes.some(classe => classe.repartition?.[n]) &&
          !(await Dialogue.confirmer(`Retirer le niveau ${esc(n)} ? Ses élèves seront retirés des classes.`, {
            ok: "Retirer",
            danger: true,
          }))
        )
          return;
        this.modifier(x => {
          x.niveaux.splice(i, 1);
          x.classes.forEach(classe => {
            if (classe.repartition) delete classe.repartition[n];
          });
        });
      };
    });
    // ajouter un niveau : choisi dans la liste ou saisi (« Autre… ») ; un niveau déjà présent est ignoré
    $("#seAddN", zone).onclick = async () => {
      let n = $("#structureNiveauAjout", zone).value;
      if (n === "*") {
        n = await Dialogue.saisir({ titre: "Nom du niveau", valeur: "" });
        if (!n?.trim()) return;
        n = n.trim();
      }
      if (scenario.niveaux.some(niveau => niveau.n === n)) return;
      this.modifier(x => {
        x.niveaux.push({ n, effectif: 0 });
      });
    };
    // seuil d'alerte : une classe plus chargée est signalée (5 au moins ; 26 si le champ est vide)
    $("#seSeuil", zone).onchange = evenement =>
      this.modifier(x => {
        x.seuil = Math.max(5, +evenement.target.value || 26);
      });
    zone.querySelectorAll("[data-vue]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.vue = bouton.dataset.vue;
          this.rendreTout();
        })
    );
  },
  /* les classes du scénario : en ajouter, imprimer, les régler */
  brancherClasses(zone, scenario) {
    // nouvelle classe vide, sans élève réparti
    $("#seAddC", zone).onclick = () =>
      this.modifier(x => {
        x.classes.push({ id: this.id(), nom: "", enseignant: "", repartition: {} });
      });
    $("#seImp", zone).onclick = () => this.imprimer();
    // une carte par classe : nom, enseignant, effectif par niveau, changer de rang, supprimer
    zone.querySelectorAll(".structureClasse").forEach(card => {
      const i = +card.dataset.classeIndice;
      $(".seNom", card).onchange = evenement =>
        this.modifier(x => {
          x.classes[i].nom = evenement.target.value.trim();
        });
      $(".seEns", card).onchange = evenement =>
        this.modifier(x => {
          x.classes[i].enseignant = evenement.target.value.trim();
        });
      // effectif d'un niveau dans cette classe : un champ vide retire le niveau de la classe
      card.querySelectorAll("[data-niveau-repartition]").forEach(
        champ =>
          (champ.onchange = () =>
            this.modifier(x => {
              const classe = x.classes[i];
              classe.repartition ||= {};
              const valeur = champ.value.trim();
              if (valeur === "") delete classe.repartition[champ.dataset.niveauRepartition];
              else classe.repartition[champ.dataset.niveauRepartition] = Math.max(0, +valeur || 0);
            }))
      );
      // avancer ou reculer la classe dans la liste (échange avec sa voisine)
      card.querySelectorAll("[data-deplacer-classe]").forEach(
        bouton =>
          (bouton.onclick = () =>
            this.modifier(x => {
              const k = i + +bouton.dataset.deplacerClasse;
              if (k < 0 || k >= x.classes.length) return;
              [x.classes[i], x.classes[k]] = [x.classes[k], x.classes[i]];
            }))
      );
      $("[data-supprimer-classe]", card).onclick = () =>
        this.modifier(x => {
          x.classes.splice(i, 1);
        });
    });
  },
  /** Prépare l'impression du scénario. */
  imprimer() {
    const scenario = this.courant(),
      bornes = this.bilan(scenario);
    const lignes = bornes.cls
      .map(
        bouton =>
          `<tr><td><b>${esc(bouton.nom || this.nomAuto(bouton))}</b></td><td>${
            Object.entries(bouton.repartition || {})
              .filter(([, effectif]) => effectif !== undefined)
              .map(([niveau, effectif]) => `${effectif} ${esc(niveau)}`)
              .join(" + ") || "—"
          }</td><td class="n">${bouton.total}</td><td>${esc(bouton.enseignant || "")}</td></tr>`
      )
      .join("");
    const html = A4.page(
      `<div class="ficheA4EnTete"><h1>Structure de l'école<small>${esc(scenario.nom)}</small></h1><div class="ficheA4PrenomDate">${esc(dateTexte(maintenant()))}</div></div>
      <table class="structureRepartition"><thead><tr><th>Classe</th><th>Répartition</th><th>Effectif</th><th>Enseignant·e</th></tr></thead><tbody>${lignes}</tbody>
      <tfoot><tr><td>${bornes.cls.length} classes</td>` +
        `<td>moyenne ${(bornes.cls.length ? bornes.totalRep / bornes.cls.length : 0).toFixed(1).replace(".", ",")} élèves par classe</td>` +
        `<td class="n">${bornes.totalRep}</td><td></td></tr></tfoot></table>
      <h2 class="structureTitreImpression">Effectifs par niveau</h2>` +
        `<table class="structureRepartition structureTableauNiveaux"><thead>` +
        `<tr>${bornes.niv.map(niveau => `<th>${esc(niveau.n)}</th>`).join("")}<th>Total</th></tr></thead>
      <tbody><tr>${bornes.niv.map(effectifImprimeHtml).join("")}<td class="n">` +
        `<b>${bornes.total}</b></td></tr></tbody></table>`,
      "paysage"
    );
    A4.imprimer("Structure de l'école", [html], {
      orient: "paysage",
      css:
        `.structureRepartition{width:100%;border-collapse:collapse;font-size:12.5pt}.structureRepartition ` +
        `th,.structureRepartition td{border:1.2px solid #8a929c;padding:2mm 3mm;text-align:left}.structureRepartition ` +
        `th{background:#eef1f5}.structureRepartition td.n{text-align:center;font-weight:700}.structureRepartition ` +
        `tfoot td{background:#f6f7f9;font-weight:700}.structureTitreImpression{font-size:13pt;margin:6mm 0 ` +
        `2mm}.structureTableauNiveaux th,.structureTableauNiveaux ` +
        `td{text-align:center}.structureRepartition small{font-weight:400;color:#c23b3b}`,
    });
  },
  /* ----- PRÉPARER › STRUCTURE D'ÉCOLE › PROPOSITIONS AUTOMATIQUES (anciennement structure-propositions.js) -----
     À partir des effectifs et d'un nombre de classes, Glacis cherche toutes
     les structures possibles (classes simples, cours doubles ou triples de
     niveaux qui se suivent), répartit les élèves au mieux, puis présente les
     meilleures côte à côte. « Utiliser » en fait un nouveau scénario.

     Principe : voir proposer() — combinaisons de types de classes, puis
     répartition des élèves de chaque niveau entre les types qui le contiennent. */
  vue: "classes",
  /** Lit les réglages de la recherche de propositions (nombre de classes, classes doubles ou triples…). */
  generationDe(scenario) {
    const total = scenario.niveaux
      .filter(niveau => !SE_HORS.includes(niveau.n))
      .reduce((somme, niveau) => somme + (+niveau.effectif || 0), 0);
    const generation = {
      n: 0,
      max: 2,
      min: 4,
      alleger: 0,
      seuls: [],
      voulus: [],
      classesVoulues: {},
      tri: "equilibre",
      voir: 6,
      ...(scenario.generation || {}),
    };
    if (!generation.n) generation.n = scenario.classes.length || Math.max(1, Math.ceil(total / (scenario.seuil || 26)));
    return generation;
  },
  /* ---------- le calcul ----------
     Une structure = combien de classes de chaque « type » : CE1 seul, CE1-CE2, CE1-CE2-CM1…
     (niveaux qui se suivent). On peut donc avoir 3 CE1-CE2 et 3 CM1-CM2.
     1. On énumère les combinaisons de types (N classes en tout), en écartant tôt celles où
        un niveau ne peut pas être réparti (trop peu ou trop de places pour ses élèves).
     2. Pour chacune, on répartit les élèves de chaque niveau entre les types qui le
        contiennent : on reprend niveau par niveau, élève par élève, là où l'écart à la
        moyenne augmente le moins, jusqu'à ce que plus rien ne bouge.
     3. Les classes d'un même type se partagent leurs élèves à parts égales. */
  /* le calcul peut prendre une seconde : on le garde tant que les données ne changent pas */
  proposer(scenario) {
    const generation = this.generationDe(scenario),
      cle = JSON.stringify([scenario.niveaux, scenario.seuil, { ...generation, voir: 0 }]);
    if (this._memo?.cle !== cle) this._memo = { cle, R: this.proposer0(scenario) };
    return this._memo.R;
  },
  /* les structures possibles pour le scénario s (calcul ; proposer() le garde en mémoire) : on essaie des tolérances de
     plus en plus larges autour de la moyenne, on énumère les combinaisons de classes (combinaisons), puis on répartit
     les élèves de chacune et on la note (evaluer) */
  proposer0(scenario) {
    const generation = this.generationDe(scenario),
      niveauxPresents = scenario.niveaux
        .filter(niveau => (+niveau.effectif || 0) > 0 && !SE_HORS.includes(niveau.n))
        .map(niveau => ({ n: niveau.n, e: Math.round(+niveau.effectif) }));
    const nombreNiveaux = niveauxPresents.length,
      nombreClasses = generation.n,
      total = niveauxPresents.reduce((somme, niveau) => somme + niveau.e, 0),
      effectifs = niveauxPresents.map(niveau => niveau.e);
    if (!nombreNiveaux) return { liste: [], T: total, msg: "Indiquez d'abord les effectifs par niveau." };
    if (nombreClasses > total) return { liste: [], T: total, msg: "Il y a plus de classes que d'élèves." };
    const seul = niveauxPresents.map(niveau => generation.seuls.includes(niveau.n)),
      mini = generation.min,
      allegement = generation.alleger,
      seuil = scenario.seuil || 26;
    const comptesVoulus = this.voulus(generation);
    /* les types possibles, rangés par premier niveau */
    /* pour chaque premier niveau : d'abord les cours à plusieurs niveaux, puis la classe simple (dont le nombre se déduit) */
    const TYPES = typesDeClasses(nombreNiveaux, generation.max, seul);
    /* P : le problème (niveaux, effectifs, contraintes) ; P.trop : trop de combinaisons, la liste est tronquée */
    const parametres = {
      generation,
      niv: niveauxPresents,
      L: nombreNiveaux,
      N: nombreClasses,
      T: total,
      E: effectifs,
      mini,
      allegement,
      seuil,
      nbV: comptesVoulus,
      TYPES,
      trop: false,
    };
    const liste = [...this.chercherLesStructures(parametres, allegement, comptesVoulus).values()];
    rangerLesPropositions(liste, generation.tri);
    if (liste.length) return { liste, T: total, tropDeMotifs: parametres.trop };
    return {
      liste: [],
      T: total,
      msg: "Aucune structure possible avec ces contraintes : autorisez 3 niveaux par classe, baissez le minimum par niveau ou changez le nombre de classes.",
    };
  },
  /* les structures trouvées, chacune une seule fois (la mieux équilibrée) : on élargit la tolérance tant qu'il y en a
     moins de 8 (ou moins de 4 avec tous les cours doubles souhaités) */
  chercherLesStructures(parametres, allegement, comptesVoulus) {
    const vus = new Map();
    for (const tol of [3 + allegement, 6 + allegement, 10 + allegement, 16 + allegement]) {
      const bornes = this.bornes(parametres, tol);
      if (!bornes) continue;
      for (const combinaison of this.combinaisons(parametres, bornes)) {
        const resultat = this.evaluer(parametres, bornes, combinaison);
        if (!resultat) continue;
        const sig = combinaison.join(",");
        if (vus.has(sig) && vus.get(sig).equ <= resultat.equ) continue;
        vus.set(sig, this.resumer(parametres, resultat.classes, resultat.tot, resultat.equ));
      }
      if (
        vus.size >= 8 &&
        (!Object.keys(comptesVoulus).length || [...vus.values()].filter(proposition => !proposition.manque).length >= 4)
      )
        break;
    }
    return vus;
  },
  /* une combinaison cb : les élèves répartis au mieux entre ses types, puis en classes ; null si impossible.
     Rend { classes, tot, equ } (equ : l'écart à l'équilibre, plus petit = meilleur) */
  evaluer(parametres, bornes, combinaison) {
    const { N: nombreClasses, T: total, allegement, TYPES } = parametres;
    const types = TYPES.map((type, rangType) => ({ ...type, nombreClasses: combinaison[rangType] })).filter(
        type => type.nombreClasses
      ),
      nombreMultiniveaux = types.reduce((somme, type) => somme + (type.multiniveau ? type.nombreClasses : 0), 0),
      cible = (total + allegement * nombreMultiniveaux) / nombreClasses;
    const y = this.repartition(parametres, bornes, types, cible);
    if (!y) return null;
    const classes = this.classesDe(parametres, types, y);
    const totaux = classes.map(repartition =>
        Object.values(repartition).reduce((somme, effectif) => somme + effectif, 0)
      ),
      nombreParClasse = classes.map(repartition => Object.keys(repartition).length);
    let equ = 0;
    classes.forEach((repartition, rangClasse) => {
      const multiple = nombreParClasse[rangClasse] > 1,
        ecart = totaux[rangClasse] + (multiple ? allegement : 0) - cible;
      equ += ecart * ecart + (totaux[rangClasse] > parametres.seuil ? 25 * (totaux[rangClasse] - parametres.seuil) : 0);
      if (multiple)
        Object.values(repartition).forEach(effectif => {
          equ += 1.5 * Math.max(0, 8 - effectif);
        });
    });
    return { classes, tot: totaux, equ };
  },
  /* y[k][i] : les élèves du niveau i dans les classes du type ts[k], répartis au mieux ; null si impossible */
  repartition(parametres, bornes, types, cible) {
    const { L: nombreNiveaux, E: effectifs, allegement, seuil } = parametres,
      { lbT, ubT } = bornes;
    /* coût d'un type pour Y élèves (dont y[i] du niveau i), classes à parts égales */
    const cout = (type, compteur, y) => {
      const moy = compteur / type.nombreClasses,
        ecart = moy + (type.multiniveau ? allegement : 0) - cible;
      let penalite = type.nombreClasses * ecart * ecart + (moy > seuil ? 25 * type.nombreClasses * (moy - seuil) : 0);
      if (type.multiniveau)
        for (let i = type.debut; i <= type.fin; i++)
          penalite += type.nombreClasses * 1.5 * Math.max(0, 8 - y[i] / type.nombreClasses);
      return penalite;
    };
    const y = types.map(() => new Array(nombreNiveaux).fill(0)),
      compteurs = types.map(() => 0);
    const couvre = Array.from({ length: nombreNiveaux }, (_, i) =>
      types
        .map((type, rangType) => (type.debut <= i && i <= type.fin ? rangType : -1))
        .filter(rangType => rangType >= 0)
    );
    /** Répartit les élèves d'un niveau entre les types de classes. */
    const repartir = i => {
      // répartit au mieux les élèves du niveau i, les autres niveaux restant fixes
      couvre[i].forEach(rangType => {
        compteurs[rangType] -= y[rangType][i];
        y[rangType][i] = types[rangType].nombreClasses * lbT(types[rangType]);
        compteurs[rangType] += y[rangType][i];
      });
      let reste = effectifs[i] - couvre[i].reduce((somme, rangType) => somme + y[rangType][i], 0);
      while (reste > 0) {
        let best = -1,
          meilleurEcart = Infinity;
        for (const k of couvre[i]) {
          if (y[k][i] >= types[k].nombreClasses * ubT(types[k])) continue;
          const type = types[k],
            avant = cout(type, compteurs[k], y[k]);
          y[k][i]++;
          const gain = cout(type, compteurs[k] + 1, y[k]) - avant;
          y[k][i]--;
          if (gain < meilleurEcart) {
            meilleurEcart = gain;
            best = k;
          }
        }
        if (best < 0) return false;
        y[best][i]++;
        compteurs[best]++;
        reste--;
      }
      return true;
    };
    let trouve = true;
    for (let i = 0; i < nombreNiveaux && trouve; i++) trouve = repartir(i);
    if (!trouve) return null;
    for (let tour = 0; tour < 12; tour++) {
      const avant = y.flat().join();
      for (let i = 0; i < nombreNiveaux; i++) repartir(i);
      if (y.flat().join() === avant) break;
    }
    return y;
  },
  /* classes : les élèves d'un type sont partagés, la plus petite classe reçoit le reste */
  classesDe(parametres, types, y) {
    const niveauxPresents = parametres.niv,
      classes = [];
    types.forEach((type, rangType) => {
      const lesClasses = Array.from({ length: type.nombreClasses }, () => ({})),
        totauxType = new Array(type.nombreClasses).fill(0);
      for (let i = type.debut; i <= type.fin; i++) {
        const base = Math.floor(y[rangType][i] / type.nombreClasses);
        let reste = y[rangType][i] - base * type.nombreClasses;
        const ordre = [...lesClasses.keys()].sort((premier, second) => totauxType[premier] - totauxType[second]);
        ordre.forEach(j => {
          const effectif = base + (reste-- > 0 ? 1 : 0);
          if (effectif > 0) {
            lesClasses[j][niveauxPresents[i].n] = effectif;
            totauxType[j] += effectif;
          }
        });
      }
      classes.push(...lesClasses);
    });
    return classes;
  },
  /* ce que l'on garde d'une structure : ses classes, leur équilibre et les cours doubles souhaités obtenus */
  resumer(parametres, classes, totaux, equ) {
    const { nbV: comptesVoulus, seuil } = parametres,
      nombreParClasse = classes.map(repartition => Object.keys(repartition).length);
    /* cours doubles souhaités : combien de classes réunissent chaque paire voulue */
    const avec = voulu =>
      classes.filter(repartition => {
        const cles = Object.keys(repartition);
        return cles.slice(1).some((niveau, numero) => `${cles[numero]}-${niveau}` === voulu);
      }).length;
    const voulusOk = Object.keys(comptesVoulus).filter(voulu => avec(voulu) >= comptesVoulus[voulu]),
      manque = Object.entries(comptesVoulus).reduce(
        (somme, [voulu, nombre]) => somme + Math.max(0, nombre - avec(voulu)),
        0
      );
    return {
      classes,
      tot: totaux,
      equ,
      voulusOk,
      avec: Object.fromEntries(Object.keys(comptesVoulus).map(voulu => [voulu, avec(voulu)])),
      manque,
      doubles: nombreParClasse.filter(nombre => nombre === 2).length,
      triples: nombreParClasse.filter(nombre => nombre > 2).length,
      max: Math.max(...totaux),
      min: Math.min(...totaux),
      lourdes: totaux.filter(total => total > seuil).length,
    };
  },
  /* cours doubles souhaités : {"CE1-CE2": 3, …} (anciennes données : simple liste) */
  voulus(generation) {
    const resultat = {};
    (generation.voulus || []).forEach(voulu => {
      resultat[voulu] = Math.max(1, +generation.classesVoulues?.[voulu] || 1);
    });
    return resultat;
  },
  /* noms : « CP », « CP A » / « CP B » s'il y en a plusieurs, « CP-CE1 » pour un cours double */
  nommer(classes) {
    const noms = classes.map(repartition => Object.keys(repartition).join("-")),
      compte = {},
      deja = {};
    noms.forEach(nom => (compte[nom] = (compte[nom] || 0) + 1));
    return noms.map(nom =>
      compte[nom] > 1 ? `${nom} ${String.fromCharCode(65 + (deja[nom] = (deja[nom] ?? -1) + 1))}` : nom
    );
  },
  /* ---------- l'affichage ---------- */
  htmlPropos(scenario) {
    const generation = this.generationDe(scenario),
      calcul = (this._calc = this.proposer(scenario)),
      seuil = scenario.seuil || 26,
      moy = calcul.T / generation.n,
      comptesVoulus = this.voulus(generation);
    const niveauxPresents = scenario.niveaux.filter(
      niveau => (+niveau.effectif || 0) > 0 && !SE_HORS.includes(niveau.n)
    );
    return (
      // les réglages de la recherche : nombre de classes, niveaux par classe, cours doubles, tri
      `<div class="seGen">
        <div class="structureGenerationLigne"><span class="structureGenerationTitre">Classes</span>` +
      `<button class="btn mini" data-ecart-classes="-1">${svg("moins")}</button>` +
      `<b class="structureNombreClasses">${generation.n}</b>` +
      `<button class="btn mini" data-ecart-classes="1">${svg("ajouter")}</button>
          <span class="small">${calcul.T} élèves · moyenne ` +
      `<b>${(moy || 0).toFixed(1).replace(".", ",")}</b>${alerteDeMoyenneHtml(moy, seuil, calcul.T)}</span>
          <span class="structureGenerationTitre">Par classe</span>${segmentDeGenerationHtml("max", generation.max, [
            [1, "1 niveau"],
            [2, "2 niveaux"],
            [3, "3 niveaux"],
          ])}</div>
        <div class="structureGenerationLigne"><span class="structureGenerationTitre">Cours double</span>au ` +
      `moins ` +
      `<input type="number" min="1" max="15" value="${generation.min}" data-generation-nombre="min" style="width:3.4rem"> ` +
      `élèves par niveau, allégé de ` +
      `<input type="number" min="0" max="6" value="${generation.alleger}" data-generation-nombre="alleger" style="width:3.4rem">
          <span class="structureGenerationTitre">Jamais en double</span>` +
      `<span class="seSeuls">${boutonsSeulsHtml(niveauxPresents, generation)}</span></div>
        <div class="structureGenerationLigne"><span class="structureGenerationTitre">Cours doubles souhaités</span><span class="seSeuls seVoulus">${
          niveauxPresents
            .slice(1)
            .map((niveauSuivant, i) => `${niveauxPresents[i].n}-${niveauSuivant.n}`)
            .map(voulu => boutonDuVouluHtml(voulu, comptesVoulus))
            .join("") || "—"
        }</span>
          <span class="small">au moins ce nombre de classes ; pour séparer des élèves, rapprocher deux niveaux…</span></div>
        <div class="structureGenerationLigne"><span class="structureGenerationTitre">Trier</span>${segmentDeGenerationHtml(
          "tri",
          generation.tri,
          [
            ["equilibre", "Les plus équilibrées"],
            ["doubles", "Le moins de cours doubles"],
            ["plus", "Privilégier les cours doubles"],
          ]
        )}<span style="flex:1"></span>${calcul.liste.length ? `${BarreSortie.imprimer("seImpP", "Imprimer ces propositions", "Propositions de structure", { prim: false })}` : ""}</div>
        ${
          scenario.niveaux.some(niveau => SE_HORS.includes(niveau.n) && +niveau.effectif)
            ? `<p class="small">ULIS et UPE2A ne sont pas réparties : ` +
              `leurs élèves sont comptés dans leur classe de référence.</p>`
            : ""
        }
      </div>` +
      // les propositions (les premières), avec leurs avertissements
      `
      ${
        generation.voulus.length && calcul.liste.length && calcul.liste[0].manque
          ? `<p class="seAvert">Aucune proposition ne réunit tous les cours doubles souhaités avec ces réglages : ` +
            `essayez un autre nombre de classes, « 3 niveaux » ou un minimum par niveau plus bas.</p>`
          : ""
      }
      ${calcul.tropDeMotifs ? `<p class="small">Beaucoup de structures possibles : les propositions sont les meilleures parmi les 6 000 premières examinées (les plus simples d'abord).</p>` : ""}
      <div class="seProps">${
        calcul.liste.length
          ? calcul.liste
              .slice(0, generation.voir)
              .map((proposition, i) => this.carteDePropositionHtml(proposition, i, comptesVoulus, seuil))
              .join("")
          : `<p class="seVide">${esc(calcul.msg || "Aucune proposition.")}</p>`
      }
        ${
          calcul.liste.length > generation.voir
            ? `<button class="btn seplus" id="sePlus">` +
              `Voir ${Math.min(6, calcul.liste.length - generation.voir)} propositions de plus (${calcul.liste.length} en tout)</button>`
            : ""
        }</div>`
    );
  },
  /* une proposition de structure : ses étiquettes, puis ses classes et leurs effectifs ; « Utiliser » */
  carteDePropositionHtml(proposition, i, comptesVoulus, seuil) {
    const noms = this.nommer(proposition.classes);
    return (
      `<div class="seProp"><div class="structurePropositionEntete"><b>Proposition ${i + 1}</b>` +
      `<span style="flex:1"></span><button class="btn mini actionPrincipale" data-use="${i}">Utiliser</button></div>` +
      `<div class="seTags">${etiquettesDeLaPropositionHtml(proposition, comptesVoulus, seuil)}</div>
        <table>${proposition.classes
          .map((repartition, rangClasse) =>
            ligneDeClasseHtml(repartition, proposition.tot[rangClasse], noms[rangClasse], seuil)
          )
          .join("")}</table></div>`
    );
  },
  /* change les réglages de la recherche de structures (gen) du scénario courant */
  reglerGen(modifier) {
    return this.modifier(x => {
      x.generation = this.generationDe(x);
      modifier(x.generation);
      x.generation.voir = x.generation.voir || 6;
    });
  },
  lierPropos(zone, scenario) {
    this.brancherReglagesPropos(zone);
    this.brancherChoixPropos(zone, scenario);
  },
  /* le nombre de classes, les niveaux par classe, le minimum par niveau */
  brancherReglagesPropos(zone) {
    zone.querySelectorAll("[data-ecart-classes]").forEach(
      bouton =>
        (bouton.onclick = () =>
          this.reglerGen(generation => {
            generation.n = Math.max(1, Math.min(60, generation.n + +bouton.dataset.ecartClasses));
            generation.voir = 6;
          }))
    );
    zone.querySelectorAll("[data-generation-cle]").forEach(
      bouton =>
        (bouton.onclick = () =>
          this.reglerGen(generation => {
            const valeur = bouton.dataset.generationValeur;
            generation[bouton.dataset.generationCle] = isNaN(+valeur) ? valeur : +valeur;
            generation.voir = 6;
          }))
    );
    zone.querySelectorAll("[data-generation-nombre]").forEach(
      i =>
        (i.onchange = () =>
          this.reglerGen(generation => {
            generation[i.dataset.generationNombre] = Math.max(+i.min, Math.min(+i.max, Math.round(+i.value || 0)));
            generation.voir = 6;
          }))
    );
  },
  /* jamais en double, cours doubles souhaités, voir plus, imprimer, prendre une structure */
  brancherChoixPropos(zone, scenario) {
    /* « jamais en double » et « cours double souhaité » s'excluent : choisir l'un retire l'autre */
    zone.querySelectorAll("[data-seul]").forEach(
      bouton =>
        (bouton.onclick = () =>
          this.reglerGen(generation => {
            const n = bouton.dataset.seul,
              actif = !generation.seuls.includes(n);
            generation.seuls = actif ? [...generation.seuls, n] : generation.seuls.filter(niveau => niveau !== n);
            if (actif) generation.voulus = generation.voulus.filter(voulu => !voulu.split("-").includes(n));
            generation.voir = 6;
          }))
    );
    zone.querySelectorAll("[data-voulu]").forEach(
      bouton =>
        (bouton.onclick = () =>
          this.reglerGen(generation => {
            const voulu = bouton.dataset.voulu,
              actif = !generation.voulus.includes(voulu);
            generation.voulus = actif
              ? [...generation.voulus, voulu]
              : generation.voulus.filter(autreVoulu => autreVoulu !== voulu);
            if (actif) {
              generation.seuls = generation.seuls.filter(niveau => !voulu.split("-").includes(niveau));
              if (generation.max < 2) generation.max = 2;
            }
            generation.voir = 6;
          }))
    );
    zone.querySelectorAll("[data-effectif-voulu]").forEach(
      bouton =>
        (bouton.onclick = () =>
          this.reglerGen(generation => {
            const effectif = bouton.dataset.effectifVoulu,
              n = (generation.classesVoulues?.[effectif] || 1) + +bouton.dataset.ecartVoulu;
            if (n < 1) {
              generation.voulus = generation.voulus.filter(voulu => voulu !== effectif);
              delete generation.classesVoulues?.[effectif];
            } else
              generation.classesVoulues = {
                ...(generation.classesVoulues || {}),
                [effectif]: Math.min(generation.n, n),
              };
            generation.voir = 6;
          }))
    );
    $("#sePlus", zone)?.addEventListener("click", () =>
      this.reglerGen(generation => {
        generation.voir += 6;
      })
    );
    $("#seImpP", zone)?.addEventListener("click", () => this.imprimerPropos(scenario));
    zone.querySelectorAll("[data-use]").forEach(
      bouton =>
        (bouton.onclick = () => {
          const proposition = this._calc.liste[+bouton.dataset.use],
            noms = this.nommer(proposition.classes),
            base = structuredClone(this.courant());
          const nouveauScenario = this.nouveau(`${base.nom} · proposition ${+bouton.dataset.use + 1}`, {
            ...base,
            classes: proposition.classes.map((repartition, rangClasse) => ({
              id: this.id(),
              nom: noms[rangClasse],
              enseignant: "",
              repartition: repartition,
            })),
          });
          this.vue = "classes";
          this.rendreTout();
          toast(`« ${nouveauScenario.nom} » créé : vous pouvez l'ajuster.`);
        })
    );
  },
  /* une proposition sur la page imprimée : ses classes et leurs effectifs */
  propositionImprimeeHtml(proposition, numero, seuil) {
    const noms = this.nommer(proposition.classes);
    return (
      `<div class="structurePropositionImpression">` +
      `<h3>Proposition ${numero}<small>${coursAPlusieursNiveauxTexte(proposition)} ` +
      `· de ${proposition.min} à ${proposition.max}</small></h3>
          <table>${proposition.classes
            .map(
              (repartition, rangClasse) =>
                `<tr><td>${esc(noms[rangClasse])}</td><td>${
                  Object.keys(repartition).length > 1
                    ? Object.entries(repartition)
                        .map(([cle, effectif]) => `${effectif} ${esc(cle)}`)
                        .join(" + ")
                    : ""
                }</td><td class="n${proposition.tot[rangClasse] > seuil ? " lourd" : ""}">${proposition.tot[rangClasse]}</td></tr>`
            )
            .join("")}</table></div>`
    );
  },
  /** Prépare l'impression des propositions. */
  imprimerPropos(scenario) {
    const generation = this.generationDe(scenario),
      propositionsAffichees = this._calc?.liste.slice(0, generation.voir) || [],
      seuil = scenario.seuil || 26,
      pages = [];
    for (let i = 0; i < propositionsAffichees.length; i += 6) {
      const cartes = propositionsAffichees
        .slice(i, i + 6)
        .map((proposition, j) => this.propositionImprimeeHtml(proposition, i + j + 1, seuil))
        .join("");
      pages.push(
        A4.page(
          `<div class="ficheA4EnTete"><h1>Structures possibles<small>${esc(scenario.nom)} · ${generation.n} classes · ${this._calc.T} élèves</small>` +
            `</h1><div class="ficheA4PrenomDate">${esc(dateTexte(maintenant()))}</div></div>` +
            `<div class="sePrG">${cartes}</div>`,
          "paysage"
        )
      );
    }
    A4.imprimer("Structures possibles", pages, {
      orient: "paysage",
      css:
        `.sePrG{display:grid;grid-template-columns:repeat(3,1fr);gap:5mm;align-content:start}.structurePropositionImpression{border:1.2px ` +
        `solid #8a929c;border-radius:3mm;padding:3mm 4mm;break-inside:avoid}
      .structurePropositionImpression h3{margin:0 0 2mm;font-size:13pt}.structurePropositionImpression h3 ` +
        `small{display:block;font-size:9.5pt;font-weight:400;color:#5a6470}.structurePropositionImpression ` +
        `table{width:100%;border-collapse:collapse;font-size:11pt}.structurePropositionImpression ` +
        `td{padding:.8mm 1mm;border-top:.3mm solid #d6dbe1}
      .structurePropositionImpression td.n{text-align:right;font-weight:700}.structurePropositionImpression td.lourd{color:#c23b3b}`,
    });
  },
};
Preparer.declarerOutil("structure", {
  rang: 90,
  nom: "Structure d'école",
  icone: "groupe",
  aide: "Effectifs par niveau et répartition dans les classes, avec plusieurs scénarios. Enregistré automatiquement.",
  rendre: zone => Structure.rendre(zone),
});

export { Structure };
