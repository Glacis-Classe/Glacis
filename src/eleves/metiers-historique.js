/* Historique des métiers (par élève · par semaine, modifiable).
   Couche : fonctions (eleves/), partie de Metiers (voir metiers.js). Emploie coeur/, calendrier/ (lundiDe) et
     eleves-et-appel.js.
   Données : lit et corrige les semaines de metiers (reglages/metiers.json) par Metiers.enregistrer ; rien d'autre.
   Accroches : ajoute ses membres à Metiers (declarerPartie) ; Metiers.rendreHist ouvre la fenêtre, la classe la
     redessine après un renommage. */
import { $, esc } from "../coeur/page.js";
import { texteDeLaDate } from "../coeur/temps.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { Dialogue } from "../coeur/dialogues.js";
import { Panneaux } from "../coeur/panneaux.js";
import { dateDuTexte, lundiDe } from "../calendrier/calendrier.js";
import { eleves } from "./eleves-et-appel.js";
import { Metiers } from "./metiers.js";

Metiers.declarerPartie({
  hOnglet: "eleve",
  /** Ouvre la fenêtre de l'historique des métiers. */
  historique() {
    Panneaux.basculer(
      "mtHist",
      { titre: "Historique des métiers", icone: "groupe", largeur: 84, h: 48, agrandir: true },
      conteneur => {
        this.hCorps = conteneur;
        this.rendreHist();
      }
    );
  },
  courte: w => dateDuTexte(w).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }),
  /** Redessine l'historique (par élève ou par semaine, selon l'onglet) et rebranche ses boutons. */
  rendreHist() {
    const conteneur = this.hCorps;
    if (!conteneur?.isConnected) return;
    const donnees = this.data(),
      courant = this.semaine(),
      sem = Object.keys(donnees.semaines || {})
        .filter(cle => cle <= courant)
        .sort()
        .reverse();
    const postes = donnees.postes,
      pNom = id => postes.find(poste => poste.id === id)?.nom || id;
    const tabs = `<div class="elTabs"><button class="btn${this.hOnglet === "eleve" ? " on" : ""}" data-h="eleve">Par élève</button><button class="btn${this.hOnglet === "semaine" ? " on" : ""}" data-h="semaine">Par semaine (modifiable)</button>
      <span style="flex:1"></span><span class="small">${sem.length} semaine${sem.length > 1 ? "s" : ""} enregistrée${sem.length > 1 ? "s" : ""}</span></div>`;
    const corps =
      this.hOnglet === "eleve"
        ? this.corpsHistEleve(donnees, sem, postes, pNom)
        : this.corpsHistSemaine(donnees, sem, postes, courant);
    conteneur.innerHTML = `<div class="mh">${tabs}<div class="metiersHistoriqueCorps">${corps}</div></div>`;
    this.brancherHist(conteneur, courant);
  },
  /* historique par élève : combien de fois chaque élève a tenu chaque métier, et ses dernières semaines */
  corpsHistEleve(donnees, sem, postes, pNom) {
    const par = {};
    for (const w of sem)
      for (const [poste, noms] of Object.entries(donnees.semaines[w]))
        for (const n of noms) (par[n] ||= []).push({ w, poste: poste });
    const noms = [...eleves(), ...Object.keys(par).filter(cle => !eleves().includes(cle))];
    return `<table class="tableauRegistre"><thead><tr><th>Élève</th>${postes.map(poste => `<th title="${esc(poste.nom)}"><span class="metiersHistoriqueIcone">${svg(poste.icone)}</span>${esc(poste.nom)}</th>`).join("")}<th>Total</th><th>Dernières semaines</th></tr></thead><tbody>
        ${noms
          .map(eleve => {
            const h = par[eleve] || [],
              ancien = !eleves().includes(eleve),
              sans = (donnees.exclus || []).includes(eleve);
            return `<tr class="${ancien ? "ancien" : ""}"><td><b>${esc(eleve)}</b>${ancien ? ' <span class="small">(ancien élève)</span>' : sans ? ' <span class="small">(sans métier)</span>' : ""}</td>
            ${postes
              .map(poste => {
                const k = h.filter(attribution => attribution.poste === poste.id).length;
                return `<td class="celluleNombreRegistre${k ? "" : " zero"}">${k || "·"}</td>`;
              })
              .join("")}
            <td class="celluleNombreRegistre"><b>${h.length}</b></td>
            <td class="metiersHistoriqueSemainesBoutons">${h
              .slice(0, 6)
              .map(
                attribution =>
                  `<button class="metiersHistoriqueSemaine" data-semaine-aller="${attribution.w}" title="Voir la semaine du ${this.courte(attribution.w)}">${this.courte(attribution.w)} · ${esc(pNom(attribution.poste))}</button>`
              )
              .join("")}${h.length > 6 ? `<span class="small">+${h.length - 6}</span>` : ""}</td></tr>`;
          })
          .join("")}
        </tbody></table>`;
  },
  /* historique par semaine : un prénom par métier, modifiable (remplacer, retirer, ajouter, supprimer la semaine) */
  corpsHistSemaine(donnees, sem, postes, courant) {
    return `<div class="ligne"><span class="small">Ajouter une semaine passée (pour noter les métiers d'avant l'utilisation de Glacis) :</span><input type="date" id="mhDate" max="${courant}"><button class="btn" id="metiersHistoriqueAjouter">Ajouter</button></div>
        <p class="small" style="margin:.2rem 0 .6rem">Cliquez sur un prénom pour le remplacer ou le retirer, sur « + » pour ajouter un élève. Ces corrections comptent pour l'équité des prochains tirages.</p>
        <table class="tableauRegistre tableauRegistreSemaines"><thead><tr><th>Semaine</th>${postes.map(poste => `<th><span class="metiersHistoriqueIcone">${svg(poste.icone)}</span>${esc(poste.nom)}</th>`).join("")}<th></th></tr></thead><tbody>
        ${
          sem
            .map(semaine => {
              const semaineNoms = donnees.semaines[semaine] || {};
              return `<tr id="mhw-${semaine}" class="${this.hSel === semaine ? "elementChoisi" : ""}"><td><b>${this.courte(semaine)}</b>${semaine === courant ? ' <span class="etiquetteEnCours">en cours</span>' : ""}</td>
            ${postes.map(poste => `<td>${(semaineNoms[poste.id] || []).map(eleve => `<button class="tag mini" data-semaine-metier="${semaine}" data-poste-metier="${poste.id}" data-eleve-metier="${esc(eleve)}">${esc(eleve)}</button>`).join("")}${(semaineNoms[poste.id] || []).length < poste.nombre ? `<button class="mhPlus" data-semaine-metier="${semaine}" data-poste-metier="${poste.id}" title="Ajouter un élève">${svg("ajouter")}</button>` : ""}</td>`).join("")}
            <td><button class="btn mini" data-sup="${semaine}" title="Supprimer cette semaine de l'historique">${svg("fermer")}</button></td></tr>`;
            })
            .join("") || `<tr><td colspan="${postes.length + 2}" class="small">Aucune semaine enregistrée.</td></tr>`
        }
        </tbody></table>`;
  },
  /* gestes de l'historique : onglets, aller à une semaine, choisir un élève, supprimer une semaine, ajouter une semaine passée */
  brancherHist(conteneur, courant) {
    // les onglets : changer d'onglet oublie l'élève choisi
    conteneur.querySelectorAll("[data-h]").forEach(
      element =>
        (element.onclick = () => {
          this.hOnglet = element.dataset.h;
          this.hSel = null;
          this.rendreHist();
        })
    );
    // aller à une semaine : ouvre l'onglet « semaine » et fait défiler jusqu'à elle
    conteneur.querySelectorAll("[data-semaine-aller]").forEach(
      element =>
        (element.onclick = () => {
          this.hOnglet = "semaine";
          this.hSel = element.dataset.semaineAller;
          this.rendreHist();
          $(`#mhw-${element.dataset.semaineAller}`)?.scrollIntoView({ block: "center" });
        })
    );
    conteneur
      // une case d'une semaine : ouvre le choix pour remplacer, retirer ou ajouter un élève
      .querySelectorAll("[data-semaine-metier]")
      .forEach(
        element =>
          (element.onclick = () =>
            this.choisir(
              element.dataset.semaineMetier,
              element.dataset.posteMetier,
              element.dataset.eleveMetier || null
            ))
      );
    // supprimer une semaine, après confirmation ; pour la semaine en cours, un nouveau tirage sera fait
    conteneur.querySelectorAll("[data-sup]").forEach(
      element =>
        (element.onclick = async () => {
          if (
            !(await Dialogue.confirmer(
              `Supprimer la semaine du ${this.courte(element.dataset.sup)} de l'historique ?${element.dataset.sup === courant ? " Un nouveau tirage sera fait pour cette semaine." : ""}`,
              { ok: "Supprimer" }
            ))
          )
            return;
          const copie = structuredClone(this.data());
          delete copie.semaines[element.dataset.sup];
          this.enregistrer(copie);
          this.majVues();
        })
    );
    // ajouter une semaine passée : on prend le lundi de la date saisie ; une semaine déjà présente est seulement ouverte, une neuve démarre avec tous les métiers vides
    $("#metiersHistoriqueAjouter", conteneur)?.addEventListener("click", () => {
      const dateSaisie = $("#mhDate", conteneur).value;
      if (!dateSaisie) return toast("Choisissez une date.", "warn");
      const w = texteDeLaDate(lundiDe(dateDuTexte(dateSaisie)));
      if (w > courant) return toast("Choisissez une semaine passée.", "warn");
      const copie = structuredClone(this.data());
      if (copie.semaines[w]) {
        this.hSel = w;
        this.rendreHist();
        return toast("Cette semaine existe déjà.");
      }
      copie.semaines[w] = Object.fromEntries(copie.postes.map(poste => [poste.id, []]));
      this.enregistrer(copie);
      this.hSel = w;
      this.majVues();
      $(`#mhw-${w}`)?.scrollIntoView({ block: "center" });
    });
  },
  majVues() {
    this.rendreHist();
    if (this.conteneur?.isConnected) this.rendre();
  },
  /* remplacer, retirer ou ajouter un élève dans une semaine de l'historique */
  choisir(w, poste, nom) {
    const donnees = this.data(),
      semaineNoms = donnees.semaines[w] || {},
      nomPoste = donnees.postes.find(unPoste => unPoste.id === poste)?.nom || poste,
      occ = {};
    for (const [idPoste, noms] of Object.entries(semaineNoms))
      for (const n of noms) occ[n] = donnees.postes.find(poste => poste.id === idPoste)?.nom || idPoste;
    Panneaux.fermer("mtPick");
    Panneaux.ouvrir(
      "mtPick",
      {
        titre: nom ? `${nomPoste} : remplacer ${esc(nom)}` : `${nomPoste} : ajouter un élève`,
        icone: "groupe",
        largeur: 46,
        h: 30,
      },
      conteneur => {
        conteneur.innerHTML = `<p class="small" style="margin-top:0">Semaine du ${this.courte(w)}.${nom ? " Si l'élève choisi avait déjà un métier cette semaine-là, les deux sont échangés." : ""}</p>
        <div class="tags">${eleves()
          .filter(eleve => eleve !== nom)
          .map(
            eleve =>
              `<button class="tag${occ[eleve] ? " vu" : ""}" data-eleve-metier="${esc(eleve)}" title="${occ[eleve] ? "Déjà : " + esc(occ[eleve]) : ""}">${esc(eleve)}${occ[eleve] ? ` <small>· ${esc(occ[eleve])}</small>` : ""}</button>`
          )
          .join("")}</div>
        ${nom ? `<div class="boutonsDialogue"><button class="btn" id="metiersHistoriqueRetirer">Retirer ${esc(nom)} de ce métier</button></div>` : ""}`;
        conteneur.querySelectorAll("[data-eleve-metier]").forEach(
          element =>
            (element.onclick = () => {
              const copie = structuredClone(this.data()),
                semaineCopie = (copie.semaines[w] ||= {}),
                autre = element.dataset.eleveMetier;
              semaineCopie[poste] ||= [];
              const posteOccupe = Object.keys(semaineCopie).find(cle => semaineCopie[cle].includes(autre));
              if (nom) {
                if (posteOccupe) {
                  const i = semaineCopie[posteOccupe].indexOf(autre);
                  semaineCopie[posteOccupe][i] = nom;
                } // échange
                semaineCopie[poste][semaineCopie[poste].indexOf(nom)] = autre;
              } else {
                if (posteOccupe) semaineCopie[posteOccupe] = semaineCopie[posteOccupe].filter(eleve => eleve !== autre); // déplacé depuis son autre métier
                semaineCopie[poste].push(autre);
              }
              this.enregistrer(copie);
              Panneaux.fermer("mtPick");
              this.hSel = w;
              this.majVues();
            })
        );
        $("#metiersHistoriqueRetirer", conteneur)?.addEventListener("click", () => {
          const copie = structuredClone(this.data()),
            semaineCopie = copie.semaines[w];
          semaineCopie[poste] = semaineCopie[poste].filter(eleve => eleve !== nom);
          this.enregistrer(copie);
          Panneaux.fermer("mtPick");
          this.hSel = w;
          this.majVues();
        });
      }
    );
  },
});
