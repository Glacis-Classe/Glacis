// Écrit build/geo/capitales-natural-earth.json : les capitales des pays tirées de Natural Earth (domaine public),
// lieux habités 1:10m, version 5.1.2 (fichier vérifié par son empreinte SHA-256).
// À relancer seulement pour changer de version de Natural Earth : node capitales.mjs
// Le fichier écrit est gardé dans le dépôt : donnees.mjs le lit sans réseau.
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import path from "node:path";

const ICI = path.dirname(new URL(import.meta.url).pathname);
const VERSION = "v5.1.2";
const ADRESSE = `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/${VERSION}/geojson/ne_10m_populated_places_simple.geojson`;
const EMPREINTE = "fd3fa867a320cbd5c5b6bb5bc550afeec2939fb2cef688e508007282a55ac42f";
const SORTIE = path.join(ICI, "capitales-natural-earth.json");

/** Télécharge le fichier de Natural Earth et refuse un fichier dont l'empreinte a changé. */
async function telecharger() {
  const reponse = await fetch(ADRESSE);
  if (!reponse.ok) throw new Error(`Téléchargement refusé (${reponse.status}) : ${ADRESSE}`);
  const octets = Buffer.from(await reponse.arrayBuffer());
  const empreinte = createHash("sha256").update(octets).digest("hex");
  if (empreinte !== EMPREINTE) throw new Error(`Empreinte inattendue : ${empreinte}`);
  return JSON.parse(octets.toString("utf8"));
}

/** Garde les capitales (et capitales alternatives) : nom, code du pays, longitude, latitude (4 décimales). */
function extraire(donnees) {
  return donnees.features
    .map(lieu => lieu.properties)
    .filter(lieu => lieu.adm0cap === 1 || lieu.capalt === 1)
    .map(lieu => ({
      nom: lieu.name,
      pays: lieu.adm0_a3,
      iso2: lieu.iso_a2,
      principale: lieu.adm0cap === 1,
      lon: +lieu.longitude.toFixed(4),
      lat: +lieu.latitude.toFixed(4),
    }))
    .sort((premier, second) => premier.pays.localeCompare(second.pays) || premier.nom.localeCompare(second.nom));
}

const capitales = extraire(await telecharger());
writeFileSync(
  SORTIE,
  JSON.stringify(
    {
      source: `Natural Earth ${VERSION}, ne_10m_populated_places_simple (domaine public) : ${ADRESSE}`,
      empreinte: EMPREINTE,
      capitales,
    },
    null,
    1
  ) + "\n"
);
console.log("build/geo/capitales-natural-earth.json :", capitales.length, "lieux");
