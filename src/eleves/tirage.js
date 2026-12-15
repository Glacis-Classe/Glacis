/* Tirage au sort.
   - tour équitable : chacun passe une fois avant que quelqu'un repasse
   - absents exclus (réinitialisés chaque jour)
   - élèves « hors tirage » : jamais tirés au hasard, mais visibles parmi les autres ; clic droit ou appui long sur un
     prénom = « préparé » pour le prochain tirage (petit point discret)
   Couche : fonctions (eleves/). Emploie coeur/ (panneaux, lanceur) et panneau-eleves.js (la fenêtre où il s'affiche).
   Données : écrit tirage (reglages/tirage.json : passes du tour, nombre tiré) ; les absents viennent du fichier du
     jour.
   Accroches : déclare la fonction « Élèves » du lanceur (Lanceur.declarerFonction, f:tirage) ; retablir et
     renommerEleve : on ne touche pas à son état de l'extérieur.
   Pourquoi ainsi : boucle écrite avec panneau-eleves.js et appel.js : le tirage s'ouvre dans le panneau, l'appel le
     met à jour. */
import { Crochets } from "../coeur/crochets.js";
import { $, el, html } from "../coeur/page.js";
import { svg } from "../coeur/icones.js";
import { Store } from "../coeur/stockage.js";
import { son } from "../coeur/son-et-ecran.js";
import { Lanceur } from "../coeur/lanceur.js";
import { Panneaux } from "../coeur/panneaux.js";
import { absents, coursDouble, duNiveau, eleves, horsTirage, niveauDe, niveauxClasse } from "./eleves-et-appel.js";
import { afficherOngletEleves, choisirOngletEleves, monterEnTeteEleves, PanneauAppel } from "./panneau-eleves.js";

/* les boutons « Combien ? » : tirer 1 à 4 élèves à la fois */
const COMBIEN_TIRER = [1, 2, 3, 4].map(combien => html`<button class="btn" data-n="${combien}">${combien}</button>`);
/** l'info-bulle du bouton d'un élève : absent, déjà tiré dans ce tour, ou rien */
function titreDuBouton(absent, dejaPasse) {
  if (absent) return "Absent·e (onglet Appel)";
  return dejaPasse ? "Déjà tiré·e dans ce tour" : "";
}
/** Le tirage au sort des élèves : tour équitable, absents exclus, élèves hors tirage, élève « préparé ». `Tirage.ouvrir(onglet)` ouvre le panneau Élèves. */
const Tirage = {
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (règle « chacun chez soi »). @param {object} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  /** Un élève renommé : son nom change dans le tour en cours (déjà tirés). @param {(l: string[]) => string[]} remplacer */
  renommerEleve(remplacer) {
    const etat = structuredClone(Store.get("tirage"));
    etat.passes = remplacer(etat.passes || []);
    Store.set("tirage", etat);
  },
  /** Remet le tirage à zéro (nouvelle classe de l'édition Remplaçant). @param {object} etat */
  enregistrer(etat) {
    Store.set("tirage", etat);
  },
  prepare: null,
  enCours: false,
  etat() {
    const etat = Store.get("tirage");
    return { ...etat, passes: (etat.passes || []).filter(eleve => eleves().includes(eleve)) };
  },
  /* le panneau Élèves (onglets Tirage, Groupes, Métiers ; l'appel a le sien) : panneau-eleves.js */
  ouvrir(onglet) {
    if (onglet === "appel") return PanneauAppel.ouvrir();
    if (onglet) choisirOngletEleves(onglet);
    const panneau = $("#p-tirage");
    if (panneau && !onglet) {
      Panneaux.fermer("tirage");
      return;
    }
    if (panneau) {
      Panneaux.devant(panneau);
      afficherOngletEleves();
      return;
    }
    Panneaux.ouvrir(
      "tirage",
      { titre: "Élèves", icone: "de", largeur: 62, h: 42, agrandir: true },
      (conteneur, panneauOuvert) => {
        conteneur.innerHTML = html`<div class="elevesContenu" id="elevesOngletContenu"></div>`;
        monterEnTeteEleves(panneauOuvert); // les modes en icônes, l'écrou des règles, le « ? » : dans l'en-tête
        afficherOngletEleves();
      }
    );
  },
  /* en cours double : tirer parmi tous ou parmi les élèves d'un niveau */
  parmiHtml() {
    const niveauChoisi = this.etat().niveau || "tous";
    const bouton = niveau =>
      html`<button class="btn${niveauChoisi === niveau ? " on" : ""}" data-tirage-niveau="${niveau}">${niveau === "tous" ? "tous" : "les " + niveau}</button>`;
    return html`<div class="boutonsSegmentes">Parmi ${["tous", ...niveauxClasse()].map(bouton)}</div>`;
  },
  /* l'onglet Tirage du panneau Élèves */
  construire(conteneur) {
    conteneur.innerHTML = html`<div class="colonnePleineHauteur">
      <div class="tirageResultats vide" id="tirageResultatsZone"><div class="tslot">Qui va être choisi ?</div></div>
      <div class="tctrl" data-tour="tirage.reglages">${coursDouble() ? this.parmiHtml() : ""}<div class="boutonsSegmentes">Combien ? ${COMBIEN_TIRER}</div></div>
      <div class="tags" id="tirageEleves"></div>
    </div>`;
    /* l'action principale et « Nouveau tour » : la capsule en bas de la fenêtre (charte § 14, article 5) */
    Panneaux.capsule(
      conteneur.closest(".panel"),
      html`<button class="btn actionPrincipale" id="btnTirer">${html.brut(svg("de"))}Tirer au sort</button><span class="filet"></span>` +
        html`<button type="button" class="btnIc" id="tirageNouveauTour" title="Nouveau tour : tout le monde peut repasser" aria-label="Nouveau tour">${html.brut(svg("actualiser"))}</button>`
    );
    conteneur.querySelectorAll("[data-n]").forEach(
      element =>
        (element.onclick = () => {
          const etat = this.etat();
          etat.nombre = +element.dataset.n;
          Store.set("tirage", etat);
          this.rendreNombre();
        })
    );
    conteneur.querySelectorAll("[data-tirage-niveau]").forEach(
      element =>
        (element.onclick = () => {
          const etat = this.etat();
          etat.niveau = element.dataset.tirageNiveau;
          Store.set("tirage", etat);
          conteneur
            .querySelectorAll("[data-tirage-niveau]")
            .forEach(voisin => voisin.classList.toggle("on", voisin === element));
          this.rendreTags();
        })
    );
    $("#btnTirer").onclick = () => this.tirer();
    $("#tirageNouveauTour").onclick = () => {
      const etat = this.etat();
      etat.passes = [];
      Store.set("tirage", etat);
      this.rendreTags();
    };
    this.rendreNombre();
    this.rendreTags();
  },
  /** Allume le bouton du nombre d'élèves à tirer (1 à 4) choisi dans les réglages du tirage. */
  rendreNombre() {
    const n = this.etat().nombre || 1;
    document
      .querySelectorAll("#p-tirage [data-n]")
      .forEach(element => element.classList.toggle("on", +element.dataset.n === n));
  },
  /** Dessine les prénoms du tirage : absents, déjà tirés et élève préparé sont marqués ; un appui long prépare un
   *  élève. */
  rendreTags() {
    const zoneTags = $("#tirageEleves");
    if (!zoneTags) return;
    const etat = this.etat(),
      abs = absents();
    zoneTags.innerHTML = "";
    // un bouton par élève, marqué selon le cas : hors du niveau choisi, absent, déjà passé dans ce tour, préparé
    eleves().forEach(nom => {
      const horsNiv = coursDouble() && etat.niveau && etat.niveau !== "tous" && niveauDe(nom) !== etat.niveau;
      const bouton = el(
        "button",
        {
          class: `tag${horsNiv ? " horsNiv" : ""}${abs.includes(nom) ? " absent" : ""}${etat.passes.includes(nom) ? " passe" : ""}${this.prepare === nom ? " prep" : ""}`,
          title: titreDuBouton(abs.includes(nom), etat.passes.includes(nom)),
        },
        html`${nom}`
      );
      let minut = null,
        long = false;
      // appui long (0,65 s) : prépare l'élève pour le prochain tirage
      bouton.addEventListener("pointerdown", evenement => {
        if (evenement.button !== 0) return;
        long = false;
        minut = setTimeout(() => {
          long = true;
          this.preparer(nom);
        }, 650);
      });
      // appui court : l'élève est marqué comme passé dans ce tour, ou démarqué ; sans effet sur un absent
      bouton.addEventListener("pointerup", evenement => {
        if (evenement.button !== 0) return;
        clearTimeout(minut);
        if (!long && !absents().includes(nom)) {
          const etatModifie = this.etat();
          etatModifie.passes = etatModifie.passes.includes(nom)
            ? etatModifie.passes.filter(eleve => eleve !== nom)
            : [...etatModifie.passes, nom];
          Store.set("tirage", etatModifie);
          this.rendreTags();
        }
      });
      // le doigt ou la souris quitte le prénom : l'appui long est abandonné
      bouton.addEventListener("pointerleave", () => clearTimeout(minut));
      // clic droit : prépare l'élève, sauf si l'appui long vient déjà de le faire
      bouton.addEventListener("contextmenu", evenement => {
        evenement.preventDefault();
        clearTimeout(minut);
        if (!long) this.preparer(nom);
        long = true;
      });
      zoneTags.append(bouton);
    });
  },
  /** Prépare un élève (il sera tiré en premier) ; un second appel sur le même prénom l'annule. */
  preparer(nom) {
    if (absents().includes(nom)) return;
    this.prepare = this.prepare === nom ? null : nom;
    this.rendreTags();
  },
  /** Choisit les élèves du tirage au sort : le préparé d'abord, puis au hasard parmi ceux qui ne sont pas encore
   *  passés. */
  choisir() {
    const etat = this.etat(),
      abs = absents(),
      hors = horsTirage();
    const presents = duNiveau(eleves(), coursDouble() ? etat.niveau : null).filter(eleve => !abs.includes(eleve));
    const eligibles = presents.filter(eleve => !hors.includes(eleve));
    const voulu = Math.min(etat.nombre || 1, presents.length);
    const choix = [];
    if (this.prepare && presents.includes(this.prepare)) choix.push(this.prepare);
    const hasard = liste => liste[Math.floor(Math.random() * liste.length)];
    let passes = [...etat.passes];
    while (choix.length < voulu) {
      let pool = eligibles.filter(eleve => !passes.includes(eleve) && !choix.includes(eleve));
      if (!pool.length) {
        passes = [...choix];
        pool = eligibles.filter(eleve => !choix.includes(eleve));
      } // tout le monde est passé : nouveau tour
      if (!pool.length) break;
      choix.push(hasard(pool));
    }
    for (const n of choix) if (!passes.includes(n)) passes.push(n);
    etat.passes = passes;
    Store.set("tirage", etat);
    this.prepare = null;
    return { choix: choix.sort(() => Math.random() - 0.5), presents };
  },
  /** Tire au sort et anime le résultat : des prénoms défilent dans chaque case, puis le prénom choisi s'affiche. */
  tirer() {
    if (this.enCours) return;
    const resultat = $("#tirageResultatsZone");
    const { choix, presents } = this.choisir();
    if (!choix.length) {
      resultat.className = "tirageResultats vide";
      resultat.innerHTML = eleves().length
        ? html`<div class="tslot">Personne n'est présent.</div>`
        : html`<div class="tslot">Aucun élève dans la classe.</div><button class="btn actionPrincipale" id="tAjout">${html.brut(svg("eleves"))}Ajouter les élèves</button>`;
      const ajout = $("#tAjout");
      if (ajout) ajout.onclick = () => Crochets.annoncer("classe:ouvrir");
      return;
    }
    this.enCours = true;
    $("#btnTirer").disabled = true;
    resultat.className = "tirageResultats";
    resultat.innerHTML = html`${choix.map(() => html`<div class="tslot tirageEmplacementTourne"></div>`)}`;
    const slots = [...resultat.children];
    let finis = 0;
    slots.forEach((fente, i) => {
      const duree = 1500 + i * 450;
      const debut = performance.now();
      let dernier = "";
      /** Un pas de l'animation : change le prénom affiché, ou affiche le prénom choisi quand la durée est écoulée. */
      const pas = () => {
        const e = performance.now() - debut;
        if (e >= duree) {
          fente.textContent = choix[i];
          fente.className = "tslot tirageEmplacementApparu";
          if (++finis === slots.length) {
            this.enCours = false;
            const boutonTirer = $("#btnTirer");
            if (boutonTirer) boutonTirer.disabled = false;
            this.rendreTags();
            son([
              [660, 0, 0.15, 0.12],
              [990, 0.1, 0.25, 0.12],
            ]);
          }
          return;
        }
        let n;
        do {
          n = presents[Math.floor(Math.random() * presents.length)];
        } while (presents.length > 1 && n === dernier);
        dernier = n;
        fente.textContent = n;
        setTimeout(pas, 50 + 220 * Math.pow(e / duree, 2.2));
      };
      pas();
    });
  },
};

Lanceur.declarerFonction({
  cle: "f:tirage",
  act: "tirage",
  nom: "Élèves",
  icone: "eleves",
  desc: "L'appel, le tirage au sort, les groupes, les métiers",
  ouvrir: () => Tirage.ouvrir(),
  rang: 1,
  panneauId: "tirage",
});

export { titreDuBouton, Tirage };
