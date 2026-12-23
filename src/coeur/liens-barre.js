/* ---------- Liens épinglés dans la barre latérale (sites ajoutés par l'enseignant) ----------
   Couche : socle (coeur/). Emploie le lanceur, les dialogues et les préférences ; employé par la barre de menus, les Réglages,
     la recherche et les tutoriels.
   Données : écrit la section « liens » des préférences (sites enregistrés) : le seul module qui l'écrit.
   Accroches : s'inscrit au dock (Lanceur.declarerSource, sites « s: »). */
import { AppliBureau } from "./appli-bureau.js";
import { COULEURS_COMMUNES } from "./coeur-couleurs.js";
import { Dialogue } from "./dialogues.js";
import { modeRestreint, PREFIXE_DES_CLES } from "./edition.js";
import { EnLigne } from "./en-ligne.js";
import { dessinDePictogramme, ICONES, svg } from "./icones.js";
import { Lanceur } from "./lanceur.js";
import { siteWebPermis, urlCadre } from "./liens-adresses.js";
import { couleurLienSure, ouvrirChoixIconeLien } from "./liens-icones.js";
import { toast } from "./messages.js";
import { $, el, elementExige, esc, html } from "./page.js";
import { Prefs } from "./preferences.js";
import { afficherVue, declarerVue, vue } from "./vues.js";

/** Un site enregistré par l'enseignant (Réglages › Sites internet).
 *  @typedef {NonNullable<import("./preferences.js").PreferencesDeLaClasse["liens"]>[number]} LienDeSite */

/** Aucun site n'est ajouté d'office (18 novembre 2026). L'ancienne migration (prefs.liensV = 1) épinglait un site de
   l'ENT au premier lancement : il est retiré une fois des réglages existants (prefs.liensV = 2) ; un site que
   l'enseignant enregistre ensuite, même celui-là, reste. Les autres sites enregistrés ne bougent pas. */
function nettoyerLiens() {
  if (/** @type {number} */ (Prefs.lire().liensV) >= 2) return;
  Prefs.ecrire({
    liens: (Prefs.lire().liens || []).filter(lien => !/(^|\/\/)solaire\.eduplateforme\.com\//i.test(lien?.url || "")),
    liensV: 2,
  });
}
/** L'icône d'un site (pictogramme, couleur ou lettres) : un morceau html`…` (coeur/page.js), qui échappe seul les
 *  lettres et la classe. @param {import("./liens-icones.js").SiteDeLaBarre} lien le site @param {string} [cls] @returns {MorceauHtml} */
function iconeLien(lien, cls = "iconeSvg") {
  const blanc = COULEURS_COMMUNES.tracePictogramme;
  const teinte = couleurLienSure(lien.couleur),
    fond = teinte ? html`<rect x=".5" y=".5" width="23" height="23" rx="6" fill="${teinte}" stroke="none"/>` : "";
  if (lien.lettres) {
    const lettres = lien.lettres.slice(0, 3),
      taillePolice = [13, 10, 8.2][lettres.length - 1]; // 1 à 3 lettres : plus il y en a, plus elles sont petites
    const cadreVide = html`<rect x="1.5" y="1.5" width="21" height="21" rx="5.5"/>`;
    return html`<svg class="${cls} iconeLienSite" viewBox="0 0 24 24">${fond || cadreVide}<text x="12" y="${12 + taillePolice * 0.36}"
      text-anchor="middle" font-size="${taillePolice}" font-weight="800" font-family="Glacis Lecture, sans-serif"
      stroke="none" fill="${teinte ? blanc : "currentColor"}">${lettres}</text></svg>`;
  }
  const nomIcone = ICONES[/** @type {string} */ (lien.icone)] ? /** @type {string} */ (lien.icone) : "globe";
  return teinte
    ? html`<svg class="${cls} iconeLienSite" viewBox="0 0 24 24">${fond}<g transform="translate(4 4) scale(.6667)" stroke="${blanc}" stroke-width="2.4">${dessinDePictogramme(nomIcone)}</g></svg>`
    : svg(nomIcone, cls);
}
/* Les couleurs de fond proposées pour l'icône d'un site : la première, vide, veut dire « sans fond ». */
const LIEN_COULEURS = [
  "",
  COULEURS_COMMUNES.bleu,
  "#e0791a",
  COULEURS_COMMUNES.vert,
  "#c0392b",
  "#8e44ad",
  "#138d75",
  "#b9770e",
  "#d63384",
  "#4a5563",
];
/** Fenêtre de choix de l'icône d'un lien (liens-icones.js) ; renvoie {icone, couleur, lettres} ou null.
 *  @param {import("./liens-icones.js").SiteDeLaBarre} lien */
function choisirIconeLien(lien) {
  return ouvrirChoixIconeLien(lien, iconeLien, LIEN_COULEURS);
}
/* Ouvre le site dans SA fenêtre : si elle est déjà ouverte, on la remet au premier plan
   sans la recharger (la connexion et la page en cours sont conservées). */
/** @type {Record<string, Window>} */
const fenetresLiens = {};
/** Ce que le module des sites offre aux autres (décrit un par un plus bas).
 *  @typedef {{enregistrer: (liste: LienDeSite[]) => void, courant: ?LienDeSite,
 *    cadres: Record<string, {iframe: HTMLIFrameElement, lien: LienDeSite, vu?: number}>, GARDER: number,
 *    micro: (lien: LienDeSite) => boolean, papier: (lien: LienDeSite) => boolean,
 *    permissions: (lien: LienDeSite) => string, SANDBOX: string, afficher: (lien: LienDeSite) => void, _dernierNumero: number,
 *    decharger: () => void, barre: () => void}} MembresDesSites */

/** Sites affichés DANS Glacis (la barre latérale reste visible).
   Les 2 derniers sites ouverts gardent leur cadre en arrière-plan : changer de vue ne les recharge pas ;
   un site plus ancien est déchargé (mémoire des vieux PC) et se rouvre à son prochain clic.
 *  @type {MembresDesSites & ThisType<MembresDesSites>} */
const Sites = {
  /** Enregistre la liste des sites : seul point d'écriture de la section « liens » des préférences (avec l'ajout d'un
   *  site et le nettoyage de ce module). @param {LienDeSite[]} liste */
  enregistrer(liste) {
    Prefs.ecrire({ liens: liste });
  },
  courant: null,
  cadres: {},
  GARDER: 2, // sites gardés ouverts en arrière-plan (les plus récents) : les autres sont déchargés
  /* micro et caméra : un choix par site, refusés tant que l'enseignant ne les a pas permis. Les sites enregistrés avant
     ce choix (sans « micro ») les gardaient jusqu'au 13 novembre 2026 ; ils les perdent aussi. */
  micro(lien) {
    return lien.micro === true;
  },
  /* lire le presse-papiers (bouton « Coller » d'un site) : seulement sur demande, site par site ; écrire (« Copier »)
     reste permis, et Ctrl+V colle toujours. Lot C de l'audit de sécurité (13 novembre 2026). */
  papier(lien) {
    return lien.papier === true;
  },
  /** Donne les permissions du cadre d'un site (micro, presse-papiers). */
  permissions(lien) {
    return (
      "fullscreen; autoplay; clipboard-write; screen-wake-lock" +
      (this.papier(lien) ? "; clipboard-read" : "") +
      (this.micro(lien) ? "; microphone; camera" : "")
    );
  },
  /* cadre isolé (même lot) : le site garde ses scripts, ses formulaires, sa connexion, ses fenêtres et ses téléchargements,
     mais ne peut pas remplacer Glacis par sa propre page (pas de allow-top-navigation). « Ouvrir dans une fenêtre »
     reste là pour un site qui refuse de fonctionner ainsi. */
  SANDBOX: [
    "allow-scripts",
    "allow-same-origin",
    "allow-forms",
    "allow-popups",
    "allow-popups-to-escape-sandbox",
    "allow-modals",
    "allow-downloads",
    "allow-presentation",
    "allow-pointer-lock",
    "allow-orientation-lock",
    "allow-storage-access-by-user-activation",
  ].join(" "),
  /** Affiche un site dans son cadre (créé au besoin). */
  afficher(lien) {
    if (!siteWebPermis(lien.url))
      return toast("Cette adresse n'est pas celle d'un site web : Glacis ne l'ouvre pas.", "warn");
    /** @type {?{iframe: HTMLIFrameElement, lien: LienDeSite, vu?: number}} */
    let cadre = this.cadres[lien.url];
    if (cadre && cadre.iframe.getAttribute("allow") !== this.permissions(lien)) {
      cadre.iframe.remove();
      delete this.cadres[lien.url];
      cadre = null;
    } // micro, caméra ou presse-papiers changé
    if (!cadre) {
      const iframe = el("iframe", {
        allow: this.permissions(lien),
        sandbox: this.SANDBOX,
        referrerpolicy: "strict-origin-when-cross-origin",
        title: lien.nom,
      });
      iframe.src = urlCadre(lien.url);
      elementExige("#siteFrames").append(iframe);
      cadre = this.cadres[lien.url] = { iframe: iframe, lien: lien };
    }
    cadre.vu = ++this._dernierNumero;
    Object.values(this.cadres).forEach(autre => autre.iframe.classList.toggle("hidden", autre !== cadre));
    this.decharger();
    this.courant = lien;
    this.barre();
    afficherVue("site");
  },
  _dernierNumero: 0,
  /** Décharge les sites les plus anciens pour libérer la mémoire. */
  decharger() {
    const cadres = Object.entries(this.cadres).sort(
      (premier, second) => /** @type {number} */ (second[1].vu) - /** @type {number} */ (premier[1].vu)
    );
    for (const [url, cadre] of cadres.slice(this.GARDER)) {
      cadre.iframe.remove();
      delete this.cadres[url];
    }
  },
  /** Met à jour la barre du site affiché. */
  barre() {
    const lien = /** @type {LienDeSite} */ (this.courant),
      cadre = this.cadres[lien.url];
    const bar = /** @type {ElementDePage} */ ($("#siteBar"));
    bar.innerHTML = html`${iconeLien(lien)}<span class="nomDuSite">${lien.nom}</span
      ><span class="small">Les ${Sites.GARDER} derniers sites ouverts restent en arrière-plan quand vous passez à autre chose.</span>
      <button class="boutonPictogramme" id="boutonRechargerSite" title="Recharger la page" aria-label="Recharger la page">${svg("actualiser")}</button>
      <button class="btn" id="boutonOuvrirFenetre" title="À utiliser si la page reste blanche ou refuse de s'afficher ici">Ouvrir dans une fenêtre</button>
      ${AppliBureau.actif ? html`<button class="btn" id="boutonOuvrirNavigateur" title="Ouvrir dans Chrome ou Edge (comptes Google, téléchargements)">Dans le navigateur</button>` : ""}
      <button class="boutonPictogramme" id="boutonFermerSite" title="Fermer ce site" aria-label="Fermer ce site">${svg("fermer")}</button>`;
    elementExige("#boutonRechargerSite", bar).onclick = () => {
      cadre.iframe.src = urlCadre(lien.url);
    };
    elementExige("#boutonOuvrirFenetre", bar).onclick = () => ouvrirFenetre(lien);
    $("#boutonOuvrirNavigateur", bar)?.addEventListener("click", () => AppliBureau.ouvrirNavigateur(lien.url));
    elementExige("#boutonFermerSite", bar).onclick = () => {
      cadre.iframe.remove();
      delete this.cadres[lien.url];
      this.courant = null;
      afficherVue("journee");
    };
  },
};
/** trois façons d'ouvrir un site (l.ouverture, 14 novembre 2026) : « navigateur » (le navigateur par défaut de l'ordinateur :
   le site ne s'ouvre pas dans Glacis), « ici » (dans Glacis) ou « fenetre » (sa propre fenêtre). Les sites enregistrés
   avant gardent leur façon (l.fenetre) ; un nouveau site s'ouvre dans le navigateur. */
/** @type {Record<string, {nom: string, court: string, aide: string}>} */
const OUVERTURES_LIEN = {
  navigateur: {
    nom: "Dans le navigateur",
    court: "↗ navigateur",
    aide: "le navigateur de l'ordinateur (Chrome, Edge…), pas Glacis",
  },
  ici: { nom: "Dans Glacis", court: "▣ ici", aide: "Glacis, à côté de la barre de navigation" },
  fenetre: {
    nom: "Dans une fenêtre",
    court: "⧉ fenêtre",
    aide: "sa propre fenêtre, si le site refuse de s'afficher dans Glacis",
  },
};
/** La façon dont un site s'ouvre : « navigateur », « ici » ou « fenetre » (anciens sites : d'après lien.fenetre). @param {LienDeSite} lien @returns {string} */
const modeLien = lien =>
  (OUVERTURES_LIEN[/** @type {string} */ (lien?.ouverture)] && lien.ouverture) || (lien?.fenetre ? "fenetre" : "ici");
/** Ouvre un site selon sa façon (navigateur, dans Glacis ou dans sa fenêtre). @param {LienDeSite} lien */
function ouvrirLien(lien) {
  if (!siteWebPermis(lien?.url))
    return toast("Cette adresse n'est pas celle d'un site web : Glacis ne l'ouvre pas.", "warn");
  const modeOuverture = modeLien(lien);
  if (modeOuverture === "navigateur") ouvrirDansNavigateur(lien.url);
  else if (modeOuverture === "fenetre") ouvrirFenetre(lien);
  else Sites.afficher(lien);
}
/** Le navigateur par défaut : l'application le demande au système ; la page HTML ouvre un nouvel onglet. @param {string} url */
function ouvrirDansNavigateur(url) {
  if (AppliBureau.actif) return AppliBureau.ouvrirNavigateur(url);
  window.open(url, "_blank", "noopener,noreferrer");
}
/** « Nouveau site », depuis Explorer (onglet Sites web) ou le menu « Sites » de la barre du haut : nom, adresse, façon de
   l'ouvrir (le navigateur par défaut), dans le menu « Sites », gardé dans le dock ; renvoie le site créé, ou null */
async function creerSite() {
  // le formulaire est un dialogue : il rend les choix, ou null si on annule
  const reponse = await Dialogue.ouvrir(
    html`<h3>Nouveau site</h3>
    <label>Adresse <input type="text" id="adresseSiteAjoute" placeholder="https://… (ex. www.exemple.fr)" style="width:100%" autocomplete="off"></label>
    <label>Nom <input type="text" id="nomSiteAjoute" placeholder="ex. Mon ENT" maxlength="40" style="width:100%" autocomplete="off"></label>
    <div class="ouvertureDuLien"><span class="small">S'ouvre</span><span class="boutonsSegmentes">${Object.entries(
      OUVERTURES_LIEN
    ).map(
      ([cle, ouverture]) =>
        html`<button type="button" class="btn${cle === "navigateur" ? " on" : ""}" data-ouv="${cle}" title="${ouverture.aide}" aria-pressed="${cle === "navigateur"}">${ouverture.nom}</button>`
    )}</span></div>
    <p class="small" id="nouveauSiteAide">S'ouvre dans ${OUVERTURES_LIEN.navigateur.aide}.</p>
    <label class="caseACocher"><input type="checkbox" id="nouveauSiteMenu" checked> Dans le menu « Sites » de la barre du haut</label>
    <label class="caseACocher"><input type="checkbox" id="nouveauSiteDock"> Garder dans le dock</label>
    <p class="small">L'icône, le micro et la caméra se règlent ensuite dans Réglages › Sites internet.</p>
    <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Créer le site</button></div>`,
    (dialogue, fermer) => {
      // la façon d'ouvrir (le navigateur par défaut) ; les boutons la changent et l'aide en dessous suit
      let ouv = "navigateur";
      dialogue.querySelectorAll("[data-ouv]").forEach(
        bouton =>
          (bouton.onclick = () => {
            ouv = /** @type {string} */ (bouton.dataset.ouv);
            dialogue.querySelectorAll("[data-ouv]").forEach(boutonOuverture => {
              boutonOuverture.classList.toggle("on", boutonOuverture === bouton);
              boutonOuverture.setAttribute("aria-pressed", String(boutonOuverture === bouton));
            });
            elementExige("#nouveauSiteAide", dialogue).textContent = "S'ouvre dans " + OUVERTURES_LIEN[ouv].aide + ".";
          })
      );
      // Entrée dans un champ de texte valide le formulaire
      dialogue.addEventListener("keydown", evenement => {
        evenement.stopPropagation();
        if (evenement.key === "Enter" && /** @type {HTMLElement} */ (evenement.target).matches("input[type=text]")) {
          evenement.preventDefault();
          elementExige("[data-ok]", dialogue).click();
        }
      });
      elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
      elementExige("[data-ok]", dialogue).onclick = () => {
        // vérifier l'adresse : « https:// » ajouté si absent, un point obligatoire dans le nom du site, pas de doublon
        let adresse = /** @type {HTMLInputElement} */ ($("#adresseSiteAjoute", dialogue)).value.trim();
        if (!adresse) return toast("Écrivez l'adresse du site.", "warn");
        if (!/^https?:\/\//i.test(adresse)) adresse = "https://" + adresse;
        try {
          const url = new URL(adresse);
          if (!/\./.test(url.hostname) || !siteWebPermis(url.href)) throw 0;
          adresse = url.href;
        } catch {
          return toast("Cette adresse n'est pas celle d'un site (exemple : https://www.exemple.fr).", "warn");
        }
        if ((Prefs.lire().liens || []).some(lien => lien.url === adresse))
          return toast("Ce site est déjà enregistré.", "warn");
        const n =
          /** @type {HTMLInputElement} */ ($("#nomSiteAjoute", dialogue)).value.trim() ||
          new URL(adresse).hostname.replace(/^www\./, "");
        fermer({
          nom: n,
          url: adresse,
          ouverture: ouv,
          barre: elementExige("#nouveauSiteMenu", dialogue).checked,
          dock: elementExige("#nouveauSiteDock", dialogue).checked,
        });
      };
      setTimeout(() => $("#adresseSiteAjoute", dialogue)?.focus(), 30);
    }
  );
  // enregistrer le site dans les préférences, puis l'épingler au dock si c'est demandé
  if (!reponse) return null;
  const lien = { nom: reponse.nom, url: reponse.url, ouverture: reponse.ouverture, barre: reponse.barre, micro: false };
  Prefs.ecrire({ liens: [...(Prefs.lire().liens || []), lien] });
  if (reponse.dock && !Lanceur.epingle("s:" + lien.url)) Lanceur.basculerEpingle("s:" + lien.url);
  rendreLiensBarre();
  Lanceur.rendre();
  toast(`Site « ${esc(lien.nom)} » créé${lien.ouverture === "navigateur" ? " : il s'ouvre dans le navigateur" : ""}.`);
  return lien;
}
/** Ouvre un site dans une fenêtre à part (application de bureau ou fenêtre du navigateur). @param {LienDeSite} lien */
function ouvrirFenetre(lien) {
  if (AppliBureau.actif) return AppliBureau.ouvrirSite(lien); // application : une fenêtre de Glacis
  const nom = PREFIXE_DES_CLES + "_" + lien.nom.normalize("NFD").replace(/[^a-z0-9]/gi, "");
  let w = fenetresLiens[nom];
  if (!w || w.closed) {
    w = /** @type {Window} */ (window.open("", nom)); // null si le navigateur la bloque
    if (!w) {
      toast(
        "La fenêtre a été bloquée par le navigateur : autorisez les fenêtres surgissantes pour ce fichier.",
        "warn",
        8000
      );
      return;
    }
    // une fenêtre d'un autre site refuse qu'on lise son adresse : elle n'est donc pas vierge
    const vierge = sansRefus(() => !w.location.href || w.location.href === "about:blank");
    if (vierge) {
      sansRefus(() => (w.opener = null));
      w.location.href = lien.url;
    }
    fenetresLiens[nom] = w;
  }
  sansRefus(() => w.focus());
}
/** Fait un geste sur une fenêtre de site, que le navigateur peut refuser sans conséquence (fenêtre déjà fermée, ou
 *  d'un autre site) : rend le résultat du geste, ou false s'il est refusé. @template Resultat @param {() => Resultat} geste
 *  @returns {Resultat | false} */
function sansRefus(geste) {
  try {
    return geste();
  } catch {
    // refus du navigateur : il n'y a rien d'autre à faire pour cette fenêtre
    return false;
  }
}
/** Redessine les sites épinglés de la barre (menu « Sites », dock). */
function rendreLiensBarre() {
  const zone = $("#sideLiens");
  if (!zone) return;
  const liens = (Prefs.lire().liens || []).filter(lien => lien.barre);
  /* un seul bouton « Sites » dans la barre du haut ; toujours là pour l'enseignant (« Nouveau site », 14 novembre 2026) ;
     en remplacement, seulement avec au moins un site enregistré */
  const vide = !liens.length && !!modeRestreint();
  $("#chipSites")?.classList.toggle("hidden", vide);
  if (vide) SitesBarre.fermer();
  zone.innerHTML = html`<div class="titreSites">Sites internet</div><div class="grilleSites"></div>`;
  liens.forEach(lien => {
    const bouton = el(
      "button",
      {
        class: "boutonLateral" + (vue === "site" && Sites.courant?.url === lien.url ? " on" : ""),
        title:
          "Ouvrir " +
          lien.nom +
          (modeLien(lien) === "navigateur"
            ? " (dans le navigateur) · clic droit : le garder dans le dock"
            : " · clic droit : le garder dans le dock"),
      },
      html`${iconeLien(lien)}<span>${lien.nom}</span>`
    );
    bouton.dataset.url = lien.url;
    bouton.onclick = () => {
      SitesBarre.fermer();
      ouvrirLien(lien);
    };
    bouton.oncontextmenu = evenement => {
      evenement.preventDefault();
      Lanceur.menu(bouton, "s:" + lien.url);
    };
    elementExige(".grilleSites", zone).append(bouton);
  });
  /* créer un site directement (14 novembre 2026) ; pas en remplacement */
  if (!modeRestreint()) {
    const boutonNouveauSite = el(
      "button",
      { class: "boutonLateral sitesInternetNouveau", type: "button", title: "Enregistrer un nouveau site" },
      html`${svg("ajouter")}<span>Nouveau site</span>`
    );
    boutonNouveauSite.onclick = () => {
      SitesBarre.fermer();
      creerSite();
    };
    elementExige(".grilleSites", zone).append(boutonNouveauSite);
  }
}
/** Ce que la fenêtre des sites (elle s'ouvre sous le bouton « Sites » de la barre du haut) offre aux autres modules : ouvert, basculer, ouvrir, fermer ; _dehors : l'écouteur qui
 *  la ferme au clic ailleurs, tant qu'elle est ouverte.
 *  @typedef {{_dehors?: ?((evenement: PointerEvent) => void), ouvert: () => boolean, basculer: () => void,
 *    ouvrir: () => void, fermer: () => void}} MembresDesSitesBarre */
/** @type {MembresDesSitesBarre & ThisType<MembresDesSitesBarre>} */
const SitesBarre = {
  ouvert() {
    return !$("#sideLiens")?.classList.contains("hidden");
  },
  basculer() {
    if (EnLigne.reservee("sites")) return; // version en ligne : pas de sites enregistrés
    this.ouvert() ? this.fermer() : this.ouvrir();
  },
  /** Ouvre la liste des sites. */
  ouvrir() {
    const zone = $("#sideLiens"),
      puce = $("#chipSites");
    if (!zone || !puce) return;
    rendreLiensBarre();
    zone.classList.remove("hidden");
    const rect = puce.getBoundingClientRect(),
      w = zone.offsetWidth,
      x = Math.max(10, Math.min(innerWidth - w - 10, rect.left + rect.width / 2 - w / 2));
    zone.style.left = x + "px";
    zone.style.top = rect.bottom + 12 + "px";
    zone.style.setProperty("--fx", rect.left + rect.width / 2 - x + "px");
    puce.classList.add("ouvert");
    setTimeout(
      () =>
        document.addEventListener(
          "pointerdown",
          (this._dehors = evenement => {
            if (!(/** @type {HTMLElement} */ (evenement.target).closest("#sideLiens, #chipSites"))) this.fermer();
          })
        ),
      0
    );
  },
  /** Ferme la liste des sites. */
  fermer() {
    $("#sideLiens")?.classList.add("hidden");
    $("#chipSites")?.classList.remove("ouvert");
    if (this._dehors) document.removeEventListener("pointerdown", this._dehors);
    this._dehors = null;
  },
};
document.addEventListener("keydown", evenement => {
  if (evenement.key === "Escape" && SitesBarre.ouvert()) SitesBarre.fermer();
});
document.getElementById("chipSites")?.addEventListener("click", () => SitesBarre.basculer());

/* les sites enregistrés dans le dock (coeur/lanceur.js) : clés « s:adresse » ; un site supprimé de Réglages ›
   Sites internet quitte le dock */
Lanceur.declarerSource("s:", {
  /** Donne l'élément du lanceur pour un site. */
  element(id, cle) {
    const lien = (Prefs.lire().liens || []).find(lienEnregistre => lienEnregistre?.url === id);
    if (!lien) return null;
    return {
      cle,
      act: "site:" + id,
      vue: modeLien(lien) === "ici",
      nom: lien.nom || id,
      tuile: html`<span class="navSite iconeDeSite${lien.couleur ? " plein" : ""}">${iconeLien(lien, "iconeSvg iconeLienSiteInternet")}</span>`,
      ouvrir: () => ouvrirLien(lien),
    };
  },
  affiche: id => vue === "site" && Sites.courant?.url === id,
});

declarerVue("site", { url: () => Sites.courant?.url }); // le site affiché : son bouton est allumé (coeur/vues.js)

export {
  nettoyerLiens,
  iconeLien,
  choisirIconeLien,
  Sites,
  OUVERTURES_LIEN,
  modeLien,
  ouvrirLien,
  creerSite,
  ouvrirFenetre,
  rendreLiensBarre,
  SitesBarre,
};
