/* Fiche de versions : télécharger une adresse, vérifier la signature d'une fiche publiée par l'auteur, lire les versions
   qu'elle propose.
   Couche : socle (coeur/). Emploie le réseau et la cryptographie du navigateur et appli-bureau.js ; offerte à mises-a-jour.js.
   Données : aucune ; rien n'est écrit.
   Accroches : aucune.
   Pourquoi ainsi : la page n'installe que ce qu'une fiche signée par l'une des clés de l'auteur annonce ; ce contrôle,
     sans état, se lit à part du reste des mises à jour (mises-a-jour.js). */

import { AppliBureau } from "./appli-bureau.js";

/** Décode un texte en base64 en octets. @param {unknown} texte @returns {Uint8Array<ArrayBuffer>} */
function octetsDeBase64(texte) {
  return Uint8Array.from(atob(String(texte).trim()), caractere => caractere.charCodeAt(0));
}

/** Vrai si la fiche est signée (Ed25519) par l'une des clés données.
 *  @param {string} contenu le texte signé @param {string} signature la signature, en base64
 *  @param {string[]} cles les clés publiques de l'auteur, en base64 @returns {Promise<boolean>} */
async function signatureValide(contenu, signature, cles) {
  if (!globalThis.crypto?.subtle) throw new Error("ce navigateur ne sait pas vérifier une signature");
  const donnees = new TextEncoder().encode(contenu),
    octetsSignature = octetsDeBase64(signature);
  for (const cle of cles) {
    try {
      const clePublique = await crypto.subtle.importKey("raw", octetsDeBase64(cle), { name: "Ed25519" }, false, [
        "verify",
      ]);
      if (await crypto.subtle.verify({ name: "Ed25519" }, clePublique, octetsSignature, donnees)) return true;
    } catch (erreur) {
      if (erreur instanceof Error && erreur.name === "NotSupportedError")
        throw new Error("ce navigateur ne sait pas vérifier une signature (navigateur trop ancien)");
    }
  }
  return false;
}

/** Télécharge une adresse (JSON ou octets) et abandonne au bout d'un délai.
 *  @param {string} url @param {boolean} json vrai pour lire du JSON, faux pour des octets
 *  @param {{ absentNul?: boolean }} [options] absentNul : une page absente rend null
 *  @returns {Promise<any>} le JSON du site (l'appelant en dit la forme) ou les octets */
async function telechargerAdresse(url, json, { absentNul = false } = {}) {
  const annulation = new AbortController(),
    minuterie = setTimeout(() => annulation.abort(), json ? 10000 : 120000);
  try {
    const reponse = await fetch(url, { cache: "no-store", signal: annulation.signal });
    if (reponse.status === 404 && absentNul) return null; // canal pas encore publié (pas encore de version stable…)
    if (!reponse.ok) throw new Error(`le site répond « ${reponse.status} »`);
    return json ? await reponse.json() : await reponse.arrayBuffer();
  } catch (erreur) {
    if (erreur instanceof Error && erreur.name === "AbortError")
      throw new Error("pas de réponse du site (pas de réseau, ou site filtré ?)");
    if (erreur instanceof TypeError) throw new Error("site injoignable (pas de réseau, ou site filtré ?)");
    throw erreur;
  } finally {
    clearTimeout(minuterie);
  }
}

/** La fiche signée du site (versions.json), telle qu'elle est lue : par canal, la version et ses fichiers par édition.
 *  @typedef {{canaux?: Record<string, {version: string, date?: string, notes?: unknown, fichiers?: Record<string,
 *    {url: string, sha256: string, taille?: number | string}>}>}} FicheDeVersions */
/** Une version proposée à l'installation : son canal (« stable » ou « essai »), son numéro, sa date, ses notes et ce qu'il
 *  faut télécharger (« bureau » pour l'application, « fichier » pour la page).
 *  @typedef {{ canal: string, version: string, date: string, notes: string[],
 *              bureau?: { url: string, signature: string },
 *              fichier?: { nom: string, url: string, taille: number, sha256: string } }} VersionProposee */

/** Les versions proposées à l'application de bureau, canal par canal : appli/latest.json (versions publiées) et
 *  appli/essai/latest.json (versions bêta) si la case est cochée, à côté de la fiche, lus par la page (réseau du système :
 *  proxy et certificats de l'école compris) ; la signature de l'installateur est vérifiée par l'application avant d'installer.
 *  @param {string[]} canaux @param {string} adresseDeLaFiche @returns {Promise<VersionProposee[]>} */
async function versionsDeLApplication(canaux, adresseDeLaFiche) {
  /** @type {VersionProposee[]} */
  const candidats = [];
  const cles = await AppliBureau.clesPlateforme();
  for (const canal of canaux) {
    const url = new URL(canal === "essai" ? "appli/essai/latest.json" : "appli/latest.json", adresseDeLaFiche).href,
      fiche = await telechargerAdresse(url, true, { absentNul: true });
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
}

/** Les versions proposées à la page, canal par canal, d'après la fiche signée déjà lue.
 *  @param {{ url: string, contenu: FicheDeVersions }} fiche l'adresse de la fiche et son contenu @param {string[]} canaux
 *  @param {string} edition « classe » ou « remplacant » @param {string} nomFichier le nom de la page de cette édition
 *  @returns {VersionProposee[]} */
function versionsDeLaPage({ url, contenu }, canaux, edition, nomFichier) {
  /** @type {VersionProposee[]} */
  const candidats = [];
  for (const canal of canaux) {
    const versionDuCanal = contenu.canaux?.[canal],
      fichier = versionDuCanal?.fichiers?.[edition];
    if (!versionDuCanal) continue;
    if (!fichier?.url || !/^[0-9a-f]{64}$/i.test(fichier.sha256 || ""))
      throw new Error("la fiche ne propose pas de version pour cette édition");
    candidats.push({
      canal,
      version: String(versionDuCanal.version),
      date: String(versionDuCanal.date || ""),
      notes: Array.isArray(versionDuCanal.notes) ? versionDuCanal.notes.map(String).slice(0, 20) : [],
      fichier: {
        nom: nomFichier,
        url: new URL(fichier.url, url).href,
        taille: +(/** @type {number} */ (fichier.taille)) || 0,
        sha256: fichier.sha256.toLowerCase(),
      },
    });
  }
  return candidats;
}

export { signatureValide, telechargerAdresse, versionsDeLApplication, versionsDeLaPage };
