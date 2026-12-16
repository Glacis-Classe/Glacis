/* ---------- Liens épinglés dans la barre latérale (sites ajoutés par l'enseignant) ----------
   Couche : socle (coeur/). Emploie le lanceur, les dialogues et les préférences ; employé par la barre de menus, les Réglages,
     la recherche et les tutoriels.
   Données : écrit la section « liens » des préférences (sites enregistrés) : le seul module qui l'écrit.
   Accroches : s'inscrit au dock (Lanceur.declarerSource, sites « s: »). */
import { MC, modeRestreint } from "./edition.js";
import { $, el, esc, html } from "./page.js";
import { toast } from "./messages.js";
import { ICONES, svg } from "./icones.js";
import { AppliBureau } from "./appli-bureau.js";
import { Prefs } from "./preferences.js";
import { Dialogue } from "./dialogues.js";
import { EnLigne } from "./en-ligne.js";
import { afficherVue, declarerVue, vue } from "./vues.js";
import { Lanceur } from "./lanceur.js";

/** Aucun site n'est ajouté d'office (18 novembre 2026). L'ancienne migration (prefs.liensV = 1) épinglait un site de
   l'ENT au premier lancement : il est retiré une fois des réglages existants (prefs.liensV = 2) ; un site que
   l'enseignant enregistre ensuite, même celui-là, reste. Les autres sites enregistrés ne bougent pas. */
function nettoyerLiens() {
  if (Prefs.lire().liensV >= 2) return;
  Prefs.ecrire({
    liens: (Prefs.lire().liens || []).filter(lien => !/(^|\/\/)solaire\.eduplateforme\.com\//i.test(lien?.url || "")),
    liensV: 2,
  });
}
/* Icône d'un lien : une icône au choix, une couleur de fond, ou 1 à 3 lettres (pour distinguer les sites d'un coup d'œil) */
const LIEN_ICONES = [
  "globe",
  "livre",
  "abc",
  "nombres",
  "calendrier",
  "crayon",
  "ardoise",
  "cahierJ",
  "evaluation",
  "resultats",
  "note",
  "piano",
  "palette",
  "image",
  "photo",
  "ballon",
  "carteGeo",
  "horloge",
  "loupe",
  "fichier",
  "message",
  "eleves",
  "groupe",
  "maison",
  "etoile",
  "coeur",
  "soleil",
  "ampoule",
  "outils",
  "monnaie",
];
const LIEN_COULEURS = [
  "",
  "#2f6fd6",
  "#e0791a",
  "#2a8f51",
  "#c0392b",
  "#8e44ad",
  "#138d75",
  "#b9770e",
  "#d63384",
  "#4a5563",
];
/** La couleur de fond d'un site, si c'est une couleur « #rrggbb » (ou « #rgb ») ; sinon aucune. La couleur vient des
 *  réglages (un fichier qu'on peut modifier à la main) : elle n'entre dans le dessin qu'après cette vérification.
 *  @param {string} couleur @returns {string} */
const couleurLienSure = couleur => (/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(couleur || "")) ? couleur : "");
/** Vrai si l'adresse est celle d'un vrai site web, que Glacis peut ouvrir : « http » ou « https », un nom de site, et
 *  jamais « localhost » ni « *.localhost » (la page de Glacis, ses applis et le canal des commandes de l'application
 *  Windows y vivent : un site affiché à ces adresses aurait les droits de Glacis). Même règle que site_web_permis
 *  (tauri/src-tauri/src/appli.rs). @param {string} adresse @returns {boolean} */
function siteWebPermis(adresse) {
  try {
    const url = new URL(adresse),
      hote = url.hostname.toLowerCase().replace(/\.+$/, "");
    return /^https?:$/.test(url.protocol) && hote !== "" && hote !== "localhost" && !hote.endsWith(".localhost");
  } catch {
    return false;
  }
}
/** L'icône d'un site (pictogramme, couleur ou lettres) : un morceau html`…` (coeur/page.js), qui échappe seul les
 *  lettres et la classe. @param {object} lien le site @param {string} [cls] @returns {string} un morceau html`…` */
function iconeLien(lien, cls = "iconeSvg") {
  const teinte = couleurLienSure(lien.couleur),
    fond = teinte ? html`<rect x=".5" y=".5" width="23" height="23" rx="6" fill="${teinte}" stroke="none"/>` : "";
  if (lien.lettres) {
    const lettres = lien.lettres.slice(0, 3),
      taillePolice = [13, 10, 8.2][lettres.length - 1]; // 1 à 3 lettres : plus il y en a, plus elles sont petites
    return html`<svg class="${cls} iconeLienSite" viewBox="0 0 24 24">${fond || html`<rect x="1.5" y="1.5" width="21" height="21" rx="5.5"/>`}<text x="12" y="${12 + taillePolice * 0.36}" text-anchor="middle" font-size="${taillePolice}" font-weight="800" font-family="Glacis Lecture, sans-serif" stroke="none" fill="${teinte ? "#fff" : "currentColor"}">${lettres}</text></svg>`;
  }
  const nomIcone = ICONES[lien.icone] ? lien.icone : "globe";
  return teinte
    ? html`<svg class="${cls} iconeLienSite" viewBox="0 0 24 24">${fond}<g transform="translate(4 4) scale(.6667)" stroke="#fff" stroke-width="2.4">${html.brut(ICONES[nomIcone])}</g></svg>`
    : html.brut(svg(nomIcone, cls));
}
/** fenêtre de choix de l'icône d'un lien ; renvoie {icone, couleur, lettres} ou null */
function choisirIconeLien(lien) {
  let x = { icone: lien.icone || "globe", couleur: lien.couleur || "", lettres: lien.lettres || "" };
  return Dialogue.ouvrir(
    html`<h3>Icône de « ${lien.nom} »</h3><p class="small">Pour reconnaitre ce site d'un coup d'œil dans la barre latérale.</p>
    <div class="lnApe" id="apercuLien"></div>
    <h4>Icône</h4><div class="lnIcs">${LIEN_ICONES.map(icone => html`<button class="btn" data-icone-lien="${icone}" title="${icone}">${html.brut(svg(icone))}</button>`)}</div>
    <h4>Ou des lettres</h4><div class="ligne"><input type="text" id="lettresLien" maxlength="3" placeholder="ex. ENT, M, 🙂" value="${x.lettres}" style="width:7rem"><span class="small">1 à 3 caractères ; videz pour revenir à l'icône.</span></div>
    <h4>Couleur de fond</h4><div class="lnCls">${LIEN_COULEURS.map(teinte => html`<button class="echantillonCouleur${teinte ? "" : " sans"}" data-couleur-lien="${teinte}" style="${teinte ? "background:" + teinte : ""}" title="${teinte ? "" : "Sans fond"}">${teinte ? "" : "∅"}</button>`)}</div>
    <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Enregistrer</button></div>`,
    (dialogue, fermer) => {
      /** Met à jour les boutons allumés du choix d'icône. */
      const maj_ = () => {
        $("#apercuLien", dialogue).innerHTML =
          html`<span class="lnApeS">${iconeLien({ ...lien, ...x })}<span>${lien.nom}</span></span>`;
        dialogue
          .querySelectorAll("[data-icone-lien]")
          .forEach(bouton => bouton.classList.toggle("on", !x.lettres && bouton.dataset.iconeLien === x.icone));
        dialogue
          .querySelectorAll("[data-couleur-lien]")
          .forEach(bouton => bouton.classList.toggle("on", bouton.dataset.couleurLien === x.couleur));
      };
      dialogue.querySelectorAll("[data-icone-lien]").forEach(
        bouton =>
          (bouton.onclick = () => {
            x.icone = bouton.dataset.iconeLien;
            x.lettres = "";
            $("#lettresLien", dialogue).value = "";
            maj_();
          })
      );
      dialogue.querySelectorAll("[data-couleur-lien]").forEach(
        bouton =>
          (bouton.onclick = () => {
            x.couleur = bouton.dataset.couleurLien;
            maj_();
          })
      );
      $("#lettresLien", dialogue).oninput = evenement => {
        x.lettres = evenement.target.value.trim();
        maj_();
      };
      $("#lettresLien", dialogue).onkeydown = evenement => evenement.stopPropagation();
      $("[data-annuler]", dialogue).onclick = () => fermer(null);
      $("[data-ok]", dialogue).onclick = () => fermer(x);
      maj_();
    }
  );
}
/* Ouvre le site dans SA fenêtre : si elle est déjà ouverte, on la remet au premier plan
   sans la recharger (la connexion et la page en cours sont conservées). */
const fenetresLiens = {};
/** Google refuse d'être affiché dans un cadre, sauf avec son adresse « intégrable » (igu=1) : on la prend toute seule */
function urlCadre(adresse) {
  try {
    const x = new URL(adresse);
    if (/(^|\.)google\.[a-z.]+$/i.test(x.hostname) && /^\/(webhp|search)?$/.test(x.pathname)) {
      if (x.pathname === "/") x.pathname = "/webhp";
      x.searchParams.set("igu", "1");
      return x.href;
    }
  } catch {
    // adresse illisible : on la rend telle quelle
  }
  return adresse;
}
/** Sites affichés DANS Glacis (la barre latérale reste visible).
   Les 2 derniers sites ouverts gardent leur cadre en arrière-plan : changer de vue ne les recharge pas ;
   un site plus ancien est déchargé (mémoire des vieux PC) et se rouvre à son prochain clic. */
const Sites = {
  /** Enregistre la liste des sites : seul point d'écriture de la section « liens » des préférences (avec l'ajout d'un
   *  site et le nettoyage de ce module). @param {object[]} liste */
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
  SANDBOX:
    "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads allow-presentation allow-pointer-lock allow-orientation-lock allow-storage-access-by-user-activation",
  /** Affiche un site dans son cadre (créé au besoin). */
  afficher(lien) {
    if (!siteWebPermis(lien.url))
      return toast("Cette adresse n'est pas celle d'un site web : Glacis ne l'ouvre pas.", "warn");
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
      $("#siteFrames").append(iframe);
      cadre = this.cadres[lien.url] = { iframe: iframe, lien: lien };
    }
    cadre.vu = ++this._n;
    Object.values(this.cadres).forEach(autre => autre.iframe.classList.toggle("hidden", autre !== cadre));
    this.decharger();
    this.courant = lien;
    this.barre();
    afficherVue("site");
  },
  _n: 0,
  /** Décharge les sites les plus anciens pour libérer la mémoire. */
  decharger() {
    const cadres = Object.entries(this.cadres).sort((premier, second) => second[1].vu - premier[1].vu);
    for (const [url, cadre] of cadres.slice(this.GARDER)) {
      cadre.iframe.remove();
      delete this.cadres[url];
    }
  },
  /** Met à jour la barre du site affiché. */
  barre() {
    const lien = this.courant,
      cadre = this.cadres[lien.url];
    const bar = $("#siteBar");
    bar.innerHTML = html`${iconeLien(lien)}<span class="nm">${lien.nom}</span><span class="small">Les ${Sites.GARDER} derniers sites ouverts restent en arrière-plan quand vous passez à autre chose.</span>
      <button class="btnIc" id="boutonRechargerSite" title="Recharger la page" aria-label="Recharger la page">${html.brut(svg("actualiser"))}</button>
      <button class="btn" id="boutonOuvrirFenetre" title="À utiliser si la page reste blanche ou refuse de s'afficher ici">Ouvrir dans une fenêtre</button>
      ${AppliBureau.actif ? html`<button class="btn" id="boutonOuvrirNavigateur" title="Ouvrir dans Chrome ou Edge (comptes Google, téléchargements)">Dans le navigateur</button>` : ""}
      <button class="btnIc" id="boutonFermerSite" title="Fermer ce site" aria-label="Fermer ce site">${html.brut(svg("fermer"))}</button>`;
    $("#boutonRechargerSite", bar).onclick = () => {
      cadre.iframe.src = urlCadre(lien.url);
    };
    $("#boutonOuvrirFenetre", bar).onclick = () => ouvrirFenetre(lien);
    $("#boutonOuvrirNavigateur", bar)?.addEventListener("click", () => AppliBureau.ouvrirNavigateur(lien.url));
    $("#boutonFermerSite", bar).onclick = () => {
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
/** La façon dont un site s'ouvre : « navigateur », « ici » ou « fenetre » (anciens sites : d'après lien.fenetre). @param {object} lien @returns {string} */
const modeLien = lien => (OUVERTURES_LIEN[lien?.ouverture] && lien.ouverture) || (lien?.fenetre ? "fenetre" : "ici");
/** Ouvre un site selon sa façon (navigateur, dans Glacis ou dans sa fenêtre). @param {object} lien */
function ouvrirLien(lien) {
  if (!siteWebPermis(lien?.url))
    return toast("Cette adresse n'est pas celle d'un site web : Glacis ne l'ouvre pas.", "warn");
  const modeOuverture = modeLien(lien);
  if (modeOuverture === "navigateur") ouvrirDansNavigateur(lien.url);
  else if (modeOuverture === "fenetre") ouvrirFenetre(lien);
  else Sites.afficher(lien);
}
/* le navigateur par défaut : l'application le demande au système ; la page HTML ouvre un nouvel onglet */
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
    <div class="nsOuv"><span class="small">S'ouvre</span><span class="boutonsSegmentes">${Object.entries(
      OUVERTURES_LIEN
    ).map(
      ([cle, ouverture]) =>
        html`<button type="button" class="btn${cle === "navigateur" ? " on" : ""}" data-ouv="${cle}" title="${ouverture.aide}" aria-pressed="${cle === "navigateur"}">${ouverture.nom}</button>`
    )}</span></div>
    <p class="small" id="nsAide">S'ouvre dans ${OUVERTURES_LIEN.navigateur.aide}.</p>
    <label class="caseACocher"><input type="checkbox" id="nsMenu" checked> Dans le menu « Sites » de la barre du haut</label>
    <label class="caseACocher"><input type="checkbox" id="nsDock"> Garder dans le dock</label>
    <p class="small">L'icône, le micro et la caméra se règlent ensuite dans Réglages › Sites internet.</p>
    <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Créer le site</button></div>`,
    (dialogue, fermer) => {
      // la façon d'ouvrir (le navigateur par défaut) ; les boutons la changent et l'aide en dessous suit
      let ouv = "navigateur";
      dialogue.querySelectorAll("[data-ouv]").forEach(
        bouton =>
          (bouton.onclick = () => {
            ouv = bouton.dataset.ouv;
            dialogue.querySelectorAll("[data-ouv]").forEach(boutonOuverture => {
              boutonOuverture.classList.toggle("on", boutonOuverture === bouton);
              boutonOuverture.setAttribute("aria-pressed", String(boutonOuverture === bouton));
            });
            $("#nsAide", dialogue).textContent = "S'ouvre dans " + OUVERTURES_LIEN[ouv].aide + ".";
          })
      );
      // Entrée dans un champ de texte valide le formulaire
      dialogue.addEventListener("keydown", evenement => {
        evenement.stopPropagation();
        if (evenement.key === "Enter" && evenement.target.matches("input[type=text]")) {
          evenement.preventDefault();
          $("[data-ok]", dialogue).click();
        }
      });
      $("[data-annuler]", dialogue).onclick = () => fermer(null);
      $("[data-ok]", dialogue).onclick = () => {
        // vérifier l'adresse : « https:// » ajouté si absent, un point obligatoire dans le nom du site, pas de doublon
        let adresse = $("#adresseSiteAjoute", dialogue).value.trim();
        if (!adresse) return toast("Écrivez l'adresse du site.", "warn");
        if (!/^https?:\/\//i.test(adresse)) adresse = "https://" + adresse;
        try {
          const x = new URL(adresse);
          if (!/\./.test(x.hostname) || !siteWebPermis(x.href)) throw 0;
          adresse = x.href;
        } catch {
          return toast("Cette adresse n'est pas celle d'un site (exemple : https://www.exemple.fr).", "warn");
        }
        if ((Prefs.lire().liens || []).some(lien => lien.url === adresse))
          return toast("Ce site est déjà enregistré.", "warn");
        const n = $("#nomSiteAjoute", dialogue).value.trim() || new URL(adresse).hostname.replace(/^www\./, "");
        fermer({
          nom: n,
          url: adresse,
          ouverture: ouv,
          barre: $("#nsMenu", dialogue).checked,
          dock: $("#nsDock", dialogue).checked,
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
/** Ouvre un site dans une fenêtre à part (application de bureau ou fenêtre du navigateur). @param {object} lien */
function ouvrirFenetre(lien) {
  if (AppliBureau.actif) return AppliBureau.ouvrirSite(lien); // application : une fenêtre de Glacis
  const nom = MC + "_" + lien.nom.normalize("NFD").replace(/[^a-z0-9]/gi, "");
  let w = fenetresLiens[nom];
  if (!w || w.closed) {
    w = window.open("", nom);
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
 *  d'un autre site) : rend le résultat du geste, ou false s'il est refusé. @param {() => *} geste */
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
    $(".grilleSites", zone).append(bouton);
  });
  /* créer un site directement (14 novembre 2026) ; pas en remplacement */
  if (!modeRestreint()) {
    const n = el(
      "button",
      { class: "boutonLateral spNouveau", type: "button", title: "Enregistrer un nouveau site" },
      html`${html.brut(svg("ajouter"))}<span>Nouveau site</span>`
    );
    n.onclick = () => {
      SitesBarre.fermer();
      creerSite();
    };
    $(".grilleSites", zone).append(n);
  }
}
/** fenêtre des sites, qui s'ouvre sous le bouton « Sites » de la barre du haut */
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
            if (!evenement.target.closest("#sideLiens, #chipSites")) this.fermer();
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
      tuile: String(
        html`<span class="navSite apSite${lien.couleur ? " plein" : ""}">${iconeLien(lien, "iconeSvg iconeLienSiteWeb")}</span>`
      ),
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
  urlCadre,
  Sites,
  OUVERTURES_LIEN,
  modeLien,
  ouvrirLien,
  creerSite,
  ouvrirFenetre,
  rendreLiensBarre,
  SitesBarre,
};
