/* =====================================================================
   MISES À JOUR (Réglages › Mises à jour)
   Une fiche de versions est publiée en ligne (site public de Glacis, glacis-classe.fr) :
     {format:"ma-classe-versions", contenu:"<texte JSON>", signature:"<Ed25519, base64>"}
     contenu = {canaux:{stable:{version, date, notes:[…], fichiers:{classe:{nom, url, taille, sha256},
                                                                    remplacant:{…}}}, essai:{…}}}
   · la fiche n'est acceptée que si sa signature correspond à une clé publique ci-dessous ;
   · le fichier téléchargé doit avoir l'empreinte SHA-256 annoncée par la fiche ;
   · rien ne s'installe sans un clic. Si « Glacis.html » est rangé dans le dossier « Glacis » relié,
     il est remplacé (l'ancien est gardé dans versions/) ; sinon le nouveau fichier est enregistré
     là où l'on veut. « Importer une mise à jour… » fait de même depuis une clé USB.
   · vérification automatique : à chaque ouverture puis une fois par jour au plus, si réglée ; une nouvelle version
     trouvée à l'ouverture s'installe d'un clic depuis l'écran d'accueil (« Installer maintenant », avant la classe).
   · versions bêta : cherchées SEULEMENT si la case « Proposer aussi les
     versions bêta » est cochée, jamais par défaut, même sur une version bêta ; et une version STABLE plus récente
     que celle installée passe toujours en premier (l'essai n'est proposé qu'ensuite, s'il est encore plus récent).
     Seul le nom affiché a changé : le canal « essai » de versions.json, l'adresse appli/essai/, le réglage `essais` et le nom de
     l'installateur gardent « essai » (les applications déjà installées les lisent, et versions.json est signé).
   =====================================================================
   Couche : socle (coeur/). Emploie appli-bureau.js, les dialogues et les préférences ; employé par les Réglages, le démarrage
     et l'assistant.
   Données : écrit la section « maj » des préférences : le seul module qui l'écrit ; lit https://glacis-classe.fr/versions.json.
   Accroches : Cadence (vérification régulière).
   Pourquoi ainsi : verifier lit les versions par candidatsBureau (application) ou candidatsPage (page), un chemin
     court pour chacun. */
import { VERSION_APPLI, VERSION_DATE } from "./version.js";
import { DEMO, DOSSIER_NOM, EDITION } from "./edition.js";
import { demarre } from "./application.js";
import { Cadence } from "./cadence.js";
import { $, esc, html } from "./page.js";
import { toast } from "./messages.js";
import { svg } from "./icones.js";
import { Empreinte } from "./empreinte.js";
import { JournalErreurs } from "./journal-erreurs.js";
import { AppliBureau } from "./appli-bureau.js";
import { Dossier, Store } from "./stockage.js";
import { Prefs } from "./preferences.js";
import { Dialogue } from "./dialogues.js";

/** Les mises à jour : vérifier (fiche signée de glacis-classe.fr), comparer des numéros, proposer à l'ouverture, installer, la section des Réglages. */
const MiseAJour = {
  ADRESSE: "https://glacis-classe.fr/versions.json",
  /* Clés publiques Ed25519 de l'auteur (les clés privées ne sont pas dans le dépôt). Une liste : pour changer de clé en
     douceur, la nouvelle s'ajoute à côté de l'ancienne, puis l'ancienne se retire quand le site ne signe plus qu'avec la
     nouvelle (docs/AUDIT_SECURITE.md). */
  CLES: ["XlDouwDV9MN5e07NFJk6bSYv+P39r7i1LSvKpYvKgN4="],
  info: null,
  etat: "",
  zone: null,
  _essai: 0,
  _enCours: false,
  /* « essais » : la case « Proposer aussi les versions bêta » (décochée par défaut). L'ancien réglage « canal » n'est
     plus lu (il valait « essai » d'office sur une version d'essai, sans que personne l'ait choisi) : il disparaît au
     premier enregistrement. */
  prefs() {
    const reglages = { auto: true, essais: false, adresse: "", derniere: 0, annoncee: "", ...(Prefs.lire().maj || {}) };
    delete reglages.canal;
    reglages.essais = reglages.essais === true;
    return reglages;
  },
  /* canaux lus, dans l'ordre de priorité : la version stable d'abord */
  canaux() {
    return this.prefs().essais ? ["stable", "essai"] : ["stable"];
  },
  /* la version à proposer parmi celles des canaux lus (c = [{canal, version, …}], stable en premier) :
     une version stable plus récente que celle installée passe toujours en premier ; sinon la plus récente des autres ;
     sinon (rien de plus récent) la première, pour dire « à jour » */
  choisir(candidats) {
    const neuves = candidats.filter(candidat => this.comparer(candidat.version, VERSION_APPLI) > 0);
    return (
      neuves.find(candidat => candidat.canal === "stable") ||
      neuves.sort((premier, second) => this.comparer(second.version, premier.version))[0] ||
      candidats[0] ||
      null
    );
  },
  /** Change les réglages des mises à jour par une petite fonction, puis les enregistre dans les préférences. */
  regler(modifier) {
    const reglages = this.prefs();
    modifier(reglages);
    Prefs.ecrire({ maj: reglages });
  },
  edition() {
    return EDITION === "remplacant" ? "remplacant" : "classe";
  },
  nomFichier() {
    return this.edition() === "remplacant" ? "Glacis - Remplaçant.html" : "Glacis.html";
  },
  adresse() {
    return this.prefs().adresse.trim() || this.ADRESSE;
  },
  /* Numéros façon « versionnage sémantique » (build/numeros.py) : 4.10 > 4.9 (nombre par nombre) ;
     une pré-version passe avant sa version finale : 6.0.0-beta.2 < 6.0.0-beta.10 < 6.0.0-rc.1 < 6.0.0 = 6.0 */
  decouper(numero) {
    const [base, preversion] = String(numero ?? "")
      .trim()
      .split("+")[0]
      .split(/-(.*)/s);
    return {
      n: base.split(".").map(morceau => parseInt(morceau, 10) || 0),
      pre: preversion ? preversion.split(".") : [],
    };
  },
  /** Compare deux numéros de version : rend -1, 0 ou 1 (règles écrites au-dessus de decouper). */
  comparer(premier, second) {
    const premierDecoupe = this.decouper(premier),
      secondDecoupe = this.decouper(second);
    for (let i = 0; i < Math.max(premierDecoupe.n.length, secondDecoupe.n.length); i++) {
      const ecart = (premierDecoupe.n[i] || 0) - (secondDecoupe.n[i] || 0);
      if (ecart) return Math.sign(ecart);
    }
    return this.comparerPreversions(premierDecoupe.pre, secondDecoupe.pre);
  },
  /** Compare deux préversions découpées (la fin du numéro après « - », coupée aux points) : rend -1, 0 ou 1 ; sans
   *  préversion, une version passe AVANT toutes ses préversions (6.0.0 est plus récente que 6.0.0-rc.1).
   *  @param {string[]} premiere @param {string[]} seconde */
  comparerPreversions(premiere, seconde) {
    if (!premiere.length || !seconde.length) return Math.sign(Number(!premiere.length) - Number(!seconde.length));
    for (let i = 0; i < Math.max(premiere.length, seconde.length); i++) {
      const partiePremier = premiere[i],
        partieSecond = seconde[i];
      if (partiePremier === undefined || partieSecond === undefined) return partiePremier === undefined ? -1 : 1;
      const premierEstNombre = /^\d+$/.test(partiePremier),
        secondEstNombre = /^\d+$/.test(partieSecond);
      if (premierEstNombre && secondEstNombre) {
        const ecart = +partiePremier - +partieSecond;
        if (ecart) return Math.sign(ecart);
      } else if (premierEstNombre !== secondEstNombre) return premierEstNombre ? -1 : 1;
      else if (partiePremier !== partieSecond) return partiePremier < partieSecond ? -1 : 1;
    }
    return 0;
  },
  /* numéro lisible : « 6.0.0-beta.3 » → « 6.0 · bêta 3 », « 6.0.0-rc.1 » → « 6.0 · version candidate 1 », « 6.0.0 » → « 6.0 » */
  libelle(numero) {
    const { n: nombres, pre: preversion } = this.decouper(numero);
    if (!nombres.length || !String(numero ?? "").trim()) return String(numero ?? "");
    const court = nombres.length >= 3 && nombres[2] === 0 ? `${nombres[0]}.${nombres[1] || 0}` : nombres.join(".");
    if (!preversion.length) return court;
    const nom = { alpha: "préversion", beta: "bêta", rc: "version candidate" }[preversion[0]] || preversion[0];
    return `${court} · ${nom}${preversion[1] ? " " + preversion.slice(1).join(".") : ""}`;
  },
  b64(texte) {
    return Uint8Array.from(atob(String(texte).trim()), caractere => caractere.charCodeAt(0));
  },
  /** L'empreinte SHA-256 d'un fichier, en hexadécimal, à comparer à celle de la fiche de versions. */
  empreinte(octets) {
    return Empreinte.sha256(octets);
  },
  /** Vrai si la fiche est signée par l'une des clés de l'auteur (CLES). */
  async signatureValide(contenu, signature) {
    if (!globalThis.crypto?.subtle) throw new Error("ce navigateur ne sait pas vérifier une signature");
    const donnees = new TextEncoder().encode(contenu),
      octetsSignature = this.b64(signature);
    for (const cle of this.CLES) {
      try {
        const clePublique = await crypto.subtle.importKey("raw", this.b64(cle), { name: "Ed25519" }, false, ["verify"]);
        if (await crypto.subtle.verify({ name: "Ed25519" }, clePublique, octetsSignature, donnees)) return true;
      } catch (e) {
        if (e.name === "NotSupportedError")
          throw new Error("ce navigateur ne sait pas vérifier une signature (navigateur trop ancien)");
      }
    }
    return false;
  },
  /** Télécharge une adresse (JSON ou octets) et abandonne au bout d'un délai ; absentNul : une page absente rend
   *  null. */
  async telecharger(url, json, { absentNul = false } = {}) {
    const annulation = new AbortController(),
      minuterie = setTimeout(() => annulation.abort(), json ? 10000 : 120000);
    try {
      const reponse = await fetch(url, { cache: "no-store", signal: annulation.signal });
      if (reponse.status === 404 && absentNul) return null; // canal pas encore publié (pas encore de version stable…)
      if (!reponse.ok) throw new Error(`le site répond « ${reponse.status} »`);
      return json ? await reponse.json() : await reponse.arrayBuffer();
    } catch (e) {
      if (e.name === "AbortError") throw new Error("pas de réponse du site (pas de réseau, ou site filtré ?)");
      if (e instanceof TypeError) throw new Error("site injoignable (pas de réseau, ou site filtré ?)");
      throw e;
    } finally {
      clearTimeout(minuterie);
    }
  },
  /* la fiche de versions, vérifiée */
  async lireFiche() {
    const url = this.adresse(),
      fiche = await this.telecharger(url, true);
    if (
      fiche?.format !== "ma-classe-versions" ||
      typeof fiche.contenu !== "string" ||
      typeof fiche.signature !== "string"
    )
      throw new Error("ce n'est pas une fiche de versions « Glacis »");
    if (!(await this.signatureValide(fiche.contenu, fiche.signature)))
      throw new Error("signature invalide : fiche refusée");
    return { url, contenu: JSON.parse(fiche.contenu) };
  },
  neuve() {
    return !!this.info && this.comparer(this.info.version, VERSION_APPLI) > 0;
  },
  /* Les versions proposées à l'application de bureau, canal par canal (verifier). */
  async candidatsBureau(canaux) {
    const candidats = [];
    /* application de bureau : appli/latest.json (versions publiées), et appli/essai/latest.json (versions bêta)
       si la case est cochée, à côté de la fiche, lus par la page (réseau du système : proxy et certificats de l'école
       compris) ; la signature de l'installateur est vérifiée par l'application avant d'installer */
    const cles = await AppliBureau.clesPlateforme();
    for (const canal of canaux) {
      const url = new URL(canal === "essai" ? "appli/essai/latest.json" : "appli/latest.json", this.adresse()).href,
        fiche = await this.telecharger(url, true, { absentNul: true });
      if (!fiche) continue;
      const paquet = AppliBureau.paquetDansLaFiche(fiche, cles);
      if (!paquet) continue;
      candidats.push({
        canal,
        version: String(fiche.version),
        date: String(fiche.pub_date || "").slice(0, 10),
        notes: String(fiche.notes || "")
          .split("\n")
          .map(ligne => ligne.trim())
          .filter(Boolean)
          .slice(0, 20),
        bureau: { url: new URL(paquet.url, url).href, signature: String(paquet.signature) },
      });
    }
    return candidats;
  },
  /* Les versions proposées à la page, canal par canal, d'après la fiche signée (verifier). */
  async candidatsPage(canaux) {
    const candidats = [];
    const { url, contenu } = await this.lireFiche();
    for (const canal of canaux) {
      const versionDuCanal = contenu.canaux?.[canal],
        fichier = versionDuCanal?.fichiers?.[this.edition()];
      if (!versionDuCanal) continue;
      if (!fichier?.url || !/^[0-9a-f]{64}$/i.test(fichier.sha256 || ""))
        throw new Error("la fiche ne propose pas de version pour cette édition");
      candidats.push({
        canal,
        version: String(versionDuCanal.version),
        date: String(versionDuCanal.date || ""),
        notes: Array.isArray(versionDuCanal.notes) ? versionDuCanal.notes.map(String).slice(0, 20) : [],
        fichier: {
          nom: this.nomFichier(),
          url: new URL(fichier.url, url).href,
          taille: +fichier.taille || 0,
          sha256: fichier.sha256.toLowerCase(),
        },
      });
    }
    return candidats;
  },
  /** Cherche une version plus récente, la garde dans info et dit le résultat (bulle, section des Réglages). */
  async verifier({ silencieux = false, accueil = false } = {}) {
    if (this._enCours) return false;
    this._enCours = true;
    this._essai = Date.now();
    this.etat = "Recherche d'une nouvelle version…";
    this.majSection();
    try {
      const reglages = this.prefs(),
        canaux = this.canaux(),
        candidats = AppliBureau.actif ? await this.candidatsBureau(canaux) : await this.candidatsPage(canaux);
      this.info = this.choisir(candidats);
      this.regler(reglages => (reglages.derniere = Date.now()));
      const neuve = this.neuve();
      this.etat = this.etatApresRecherche(neuve, reglages.essais);
      if (neuve && silencieux && !accueil && reglages.annoncee !== this.info.version) {
        toast(
          `Nouvelle version de Glacis : ${esc(this.libelle(this.info.version))}. Elle vous sera proposée à la prochaine ouverture, sur l'écran d'accueil (ou Réglages › Mises à jour).`
        );
        this.regler(reglages => (reglages.annoncee = this.info.version));
      }
      if (!silencieux) toast(esc(this.etat));
      return neuve;
    } catch (e) {
      this.etat = "Vérification impossible : " + (e?.message || e);
      if (!silencieux) toast(esc(this.etat), "warn");
      return false;
    } finally {
      this._enCours = false;
      this.majSection();
    }
  },
  /** Ce que dit la section après une recherche : la version trouvée, ou « à jour » (et pourquoi rien n'est proposé).
   *  @param {boolean} neuve une version plus récente est trouvée @param {boolean} essais les versions bêta sont cherchées */
  etatApresRecherche(neuve, essais) {
    const beta = this.info?.canal === "essai" ? " (version bêta)" : "",
      installee = `Glacis est à jour (version ${this.libelle(VERSION_APPLI)})`;
    if (neuve) return `Version ${this.libelle(this.info.version)}${beta} disponible.`;
    if (!this.info)
      return `${installee} : aucune version stable n'est encore publiée${essais ? "" : " ; les versions bêta ne sont proposées que si la case ci-dessous est cochée"}.`;
    const essaiIci = /-/.test(String(VERSION_APPLI)) && !essais;
    return `${installee}.${essaiIci ? " Vous utilisez une version bêta : la prochaine version stable vous sera proposée." : ""}`;
  },
  /* À l'ouverture (écran d'accueil, avant « Commencer ») : vérification, puis, si une version plus récente existe,
     « Installer maintenant / Plus tard » sur la feuille de l'accueil (rien ne s'installe pendant la classe).
     « Plus tard » : la proposition revient à la prochaine ouverture. */
  async ouverture() {
    if (DEMO || !this.prefs().auto || !navigator.onLine) return;
    if (!(await this.verifier({ silencieux: true, accueil: true })) || demarre) return;
    const bandeau = $("#startMaj"),
      proposee = this.info;
    if (!bandeau) return;
    bandeau.innerHTML = html`<span class="smTxt">${html.brut(svg("exporter", "iconeSvg"))}<span>Nouvelle version <b>${this.libelle(proposee.version)}</b>${proposee.canal === "essai" ? " (version bêta)" : ""} disponible</span></span>
      <span class="boutonsBandeauMiseAJour"><button class="btn" id="smPlusTard">Plus tard</button><button class="btn actionPrincipale" id="smInst">Installer maintenant</button></span>`;
    bandeau.classList.remove("hidden");
    bandeau.title = proposee.notes.join("\n");
    $("#smPlusTard", bandeau).onclick = () => bandeau.classList.add("hidden");
    $("#smInst", bandeau).onclick = async () => {
      /* page dans un navigateur : l'accès au dossier se demande ici, juste après le clic (sinon le navigateur le refuse) */
      if (!AppliBureau.actif && !Store.dir && Dossier.handle) {
        try {
          if ((await Dossier.handle.requestPermission({ mode: "readwrite" })) === "granted")
            await Dossier.brancher(Dossier.handle);
        } catch (e) {
          JournalErreurs.rattrapee(e, "mise à jour : accès au dossier");
        }
      }
      bandeau.querySelectorAll("button").forEach(bouton => (bouton.disabled = true));
      $(".smTxt span", bandeau).textContent = `Installation de la version ${this.libelle(proposee.version)}…`;
      await this.installer({ direct: true });
      if (!bandeau.isConnected) return;
      bandeau.querySelectorAll("button").forEach(bouton => (bouton.disabled = false));
      $(".smTxt span", bandeau).textContent = this.etat;
    };
  },
  /* pendant la journée, une fois par jour au plus ; après un échec (réseau), nouvel essai une heure plus tard */
  auto() {
    if (DEMO) return; // la classe de démonstration ne cherche pas de version : c'est l'affaire de la vraie page
    const reglages = this.prefs();
    if (!reglages.auto || this._enCours || !navigator.onLine) return;
    if (Date.now() - reglages.derniere < 20 * 3600e3 || Date.now() - this._essai < 3600e3) return;
    this.verifier({ silencieux: true });
  },
  /* direct : demandé depuis l'écran d'accueil (« Installer maintenant ») ; pas de seconde confirmation, et la page
     installée dans le dossier se recharge d'elle-même */
  async installer({ direct = false } = {}) {
    const proposee = this.info;
    if (!this.neuve()) return;
    if (proposee.bureau) return this.installerAppli(proposee, { direct });
    this.etat = `Téléchargement de la version ${this.libelle(proposee.version)}…`;
    this.majSection();
    try {
      const octets = await this.telecharger(proposee.fichier.url, false);
      if ((await this.empreinte(octets)) !== proposee.fichier.sha256)
        throw new Error(
          "le fichier reçu ne correspond pas à la fiche de versions (empreinte différente) : rien n'a été changé"
        );
      await this.enregistrer(octets, proposee.version, { direct });
    } catch (e) {
      this.etat = "Mise à jour impossible : " + e.message;
      toast(esc(this.etat), "warn");
    } finally {
      this.majSection();
    }
  },
  /* application de bureau : la page télécharge l'installateur, l'application vérifie sa signature, l'installe et se
     relance (le dossier « Glacis » et les réglages de ce poste ne bougent pas) */
  pageAppli() {
    return new URL("./#appli", this.adresse()).href;
  },
  /** Installe une version de l'application de bureau : la page la télécharge, l'application vérifie sa signature et
   *  l'installe. */
  async installerAppli(proposee, { direct = false } = {}) {
    if (
      !direct &&
      !(await Dialogue.confirmer(
        `Installer la version ${esc(this.libelle(proposee.version))} de l'application ? ${await AppliBureau.questionInstallation()}`,
        { ok: "Mettre à jour" }
      ))
    )
      return;
    this.etat = `Téléchargement de la version ${this.libelle(proposee.version)}…`;
    this.majSection();
    await Store.vider?.();
    try {
      const octets = new Uint8Array(await this.telecharger(proposee.bureau.url, false));
      this.etat = "Installation…";
      this.majSection();
      await AppliBureau.appeler("installer_paquet", octets, {
        headers: {
          signature: encodeURIComponent(proposee.bureau.signature),
          version: encodeURIComponent(proposee.version),
        },
      });
    } catch (e) {
      this.etat = "Mise à jour impossible : " + (e?.message || e);
      this.majSection();
      if (
        await Dialogue.confirmer(
          `${esc(this.etat)}<br>Ouvrir la page de téléchargement dans le navigateur ? (installateur à lancer à la main)`,
          { ok: "Ouvrir" }
        )
      )
        AppliBureau.ouvrirNavigateur(this.pageAppli());
    }
  },
  /** Écrit des données dans un fichier (du dossier de la classe, ou choisi par l'enseignant). */
  async ecrireFichier(fichier, donnees) {
    const ecriture = await fichier.createWritable();
    await ecriture.write(donnees);
    await ecriture.close();
  },
  /* remplace la page rangée dans le dossier « Glacis » (l'ancienne va dans versions/), sinon l'enregistre ailleurs */
  async enregistrer(octets, version, { direct = false } = {}) {
    const nom = this.nomFichier(),
      page = new Blob([octets], { type: "text/html" });
    /* la page de Glacis n'est pas une donnée de la classe : elle se met à jour même dans un dossier ouvert en lecture
       seule (enregistré par une version plus récente, coeur/format-dossier.js), c'est justement ce qu'il demande */
    const dossier = Store.dir?.dossierDOrigine ?? Store.dir,
      // pas de page à ce nom dans le dossier (ou pas de dossier) : null, elle sera enregistrée ailleurs
      fichierPage = dossier ? await dossier.getFileHandle(nom).catch(() => null) : null;
    if (fichierPage) {
      if (
        !direct &&
        !(await Dialogue.confirmer(
          `Installer la version ${esc(this.libelle(version))} ? « ${esc(nom)} » sera remplacé dans le dossier « ${DOSSIER_NOM} » ; la version ${esc(this.libelle(VERSION_APPLI))} est gardée dans le dossier « versions ».`,
          { ok: "Mettre à jour" }
        ))
      )
        return;
      const ancien = await (await fichierPage.getFile()).arrayBuffer(),
        dossierVersions = await dossier.getDirectoryHandle("versions", { create: true });
      await this.ecrireFichier(
        await dossierVersions.getFileHandle(`${nom.replace(/\.html$/i, "")} ${VERSION_APPLI}.html`, { create: true }),
        ancien
      );
      await this.ecrireFichier(fichierPage, page);
      this.etat = `Version ${this.libelle(version)} installée dans le dossier « ${DOSSIER_NOM} ».`;
      this.majSection();
      if (direct) {
        await Store.vider?.();
        return location.reload();
      } // écran d'accueil : rien n'est en cours
      if (
        await Dialogue.confirmer(
          `Version ${esc(this.libelle(version))} installée. Recharger Glacis maintenant ?<br><span class="small">Si cette page n'est pas celle du dossier « ${DOSSIER_NOM} », ouvrez « ${esc(nom)} » depuis ce dossier.</span>`,
          { ok: "Recharger" }
        )
      ) {
        await Store.vider?.();
        location.reload();
      }
      return;
    }
    if (!window.showSaveFilePicker) throw new Error("ce navigateur ne permet pas d'enregistrer le fichier");
    const fichierChoisi = await showSaveFilePicker({
      suggestedName: nom,
      types: [{ description: "Page Glacis", accept: { "text/html": [".html"] } }],
    }).catch(erreur => {
      if (erreur.name === "AbortError") return null;
      throw erreur;
    });
    if (!fichierChoisi) return;
    await this.ecrireFichier(fichierChoisi, page);
    this.etat = `Version ${this.libelle(version)} enregistrée. Fermez cette page, puis ouvrez le nouveau fichier.`;
    toast(esc(this.etat));
  },
  /* mise à jour depuis un fichier (clé USB) : vérifiée avec la fiche en ligne si elle a été lue */
  async importerFichier(fichier) {
    try {
      const octets = await fichier.arrayBuffer(),
        debut = new TextDecoder().decode(octets.slice(0, 4000));
      const version = debut.match(/<meta name="glacis-version" content="([0-9A-Za-z.+-]+)">/)?.[1];
      if (!version)
        return toast(
          "Ce fichier n'est pas une page « Glacis » (ou elle est trop ancienne pour être installée ainsi).",
          "warn"
        );
      if (
        this.comparer(version, VERSION_APPLI) <= 0 &&
        !(await Dialogue.confirmer(
          `Ce fichier contient la version ${esc(this.libelle(version))}, qui n'est pas plus récente que la vôtre (${esc(this.libelle(VERSION_APPLI))}). L'installer quand même ?`,
          { ok: "Installer" }
        ))
      )
        return;
      // une fiche sans empreinte (ou sans fichier) ne vérifie rien : le fichier est alors « non vérifié »
      const empreinteAttendue = this.info?.version === version ? this.info?.fichier?.sha256 : null,
        verifie = !!empreinteAttendue && (await this.empreinte(octets)) === empreinteAttendue;
      if (
        !verifie &&
        !(await Dialogue.confirmer(
          `Ce fichier (version ${esc(this.libelle(version))}) n'a pas pu être vérifié avec la fiche de versions en ligne. Ne l'installez que s'il vient de Franck VARAULT ou du site de Glacis.`,
          { ok: "Installer quand même", danger: true }
        ))
      )
        return;
      await this.enregistrer(octets, version);
    } catch (e) {
      toast("Mise à jour impossible : " + esc(e.message), "warn");
    } finally {
      this.majSection();
    }
  },
  section(zone) {
    this.zone = zone;
    this.majSection();
  },
  /** La version proposée dans la section : numéro, date, notes et bouton « Mettre à jour ». @param {*} proposee */
  propositionHtml(proposee) {
    const date = /^\d{4}-\d\d-\d\d$/.test(proposee.date)
      ? new Date(proposee.date + "T12:00").toLocaleDateString("fr-FR", { dateStyle: "long" })
      : proposee.date;
    return html`<div class="majNeuve"><b>Version ${this.libelle(proposee.version)}</b>${date ? ` · ${date}` : ""}${proposee.notes.length ? html`<ul>${proposee.notes.map(note => html`<li>${note}</li>`)}</ul>` : ""}
        <button class="btn actionPrincipale" id="majInst">${html.brut(svg("exporter", "iconeSvg iconeDansTexte"))}Mettre à jour</button></div>`;
  },
  /** Redessine la section « Mises à jour » des Réglages et branche ses boutons. */
  majSection() {
    const zone = this.zone;
    if (!zone?.isConnected) return;
    const reglages = this.prefs(),
      neuve = this.neuve();
    zone.innerHTML = html`<p class="small" style="margin-top:0">Version installée : <b>${this.libelle(VERSION_APPLI)}</b>${this.libelle(VERSION_APPLI) !== VERSION_APPLI ? ` (n° ${VERSION_APPLI})` : ""} (${VERSION_DATE})${AppliBureau.actif ? `, application ${AppliBureau.nomSysteme()}` : ""}.${reglages.derniere ? ` Dernière vérification : ${new Date(reglages.derniere).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}.` : ""}</p>
      ${this.etat ? html`<p class="small majEtat">${this.etat}</p>` : ""}
      ${neuve ? this.propositionHtml(this.info) : ""}
      <div class="ligne"><button class="btn" id="majVerif"${this._enCours ? html` disabled` : ""}>Vérifier maintenant</button>
        <button class="btn" id="majImp" title="Depuis un fichier « ${this.nomFichier()} » (clé USB, téléchargement)">Importer une mise à jour…</button>
        <input type="file" id="fichierMiseAJour" class="hidden" accept=".html,text/html"></div>
      <label class="caseACocher"><input type="checkbox" id="majAuto"${reglages.auto ? html` checked` : ""}> Vérifier tout seul (au démarrage, une fois par jour au plus)</label>
      <label class="caseACocher"><input type="checkbox" id="majEssais"${reglages.essais ? html` checked` : ""}> Proposer aussi les versions bêta (à tester)</label>
      <p class="small majNote">Sans cette case, seules les versions stables sont cherchées. Avec elle, une version stable plus récente passe toujours en premier.</p>
      <details class="majAdr"><summary class="small">Adresse de la fiche de versions</summary>
        <div class="ligne"><input type="url" id="majAdr" value="${reglages.adresse}" placeholder="${this.ADRESSE}" style="flex:1;min-width:16rem"><button class="btn" id="majAdrOk">Enregistrer</button></div>
        <p class="small">Vide : adresse officielle. Une fiche d'une autre adresse doit quand même porter la signature de l'auteur.</p></details>`;
    $("#majInst", zone)?.addEventListener("click", () => this.installer());
    $("#majVerif", zone).onclick = () => this.verifier();
    $("#majImp", zone).onclick = () => $("#fichierMiseAJour", zone).click();
    if (AppliBureau.actif) $("#majImp", zone).hidden = true; // application : l'installateur vient du site (signé), pas d'un fichier
    $("#fichierMiseAJour", zone).onchange = evenement => {
      const fichier = evenement.target.files[0];
      evenement.target.value = "";
      if (fichier) this.importerFichier(fichier);
    };
    $("#majAuto", zone).onchange = evenement => this.regler(reglages => (reglages.auto = evenement.target.checked));
    $("#majEssais", zone).onchange = evenement =>
      this.changerRecherche(reglages => (reglages.essais = evenement.target.checked));
    $("#majAdrOk", zone).onclick = () => {
      const adresse = $("#majAdr", zone).value.trim();
      if (adresse && !/^https:\/\//i.test(adresse)) return toast("L'adresse doit commencer par https://", "warn");
      toast("Adresse enregistrée.");
      this.changerRecherche(reglages => (reglages.adresse = adresse));
    };
  },
  /** Change un réglage de la recherche (versions bêta, adresse de la fiche) : la version déjà trouvée et son annonce
   *  sont oubliées, la section se redessine. @param {(reglages: *) => void} changer */
  changerRecherche(changer) {
    this.regler(reglages => {
      changer(reglages);
      reglages.annoncee = "";
    });
    this.info = null;
    this.etat = "";
    this.majSection();
  },
};
Cadence.chaque(30, () => {
  if (demarre) MiseAJour.auto();
});

export { MiseAJour };
