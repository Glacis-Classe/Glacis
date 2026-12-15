/* Empreinte SHA-256 : le seul calcul d'empreinte de Glacis (sauvegardes, conversion des noms, code de protection,
   fichiers téléchargés par les mises à jour).
   Couche : socle (coeur/). N'emploie aucun autre module ; employé par coeur/sauvegardes.js, coeur/conversion-noms.js,
     coeur/code-protection.js et coeur/mises-a-jour.js.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : le navigateur ne calcule l'empreinte (crypto.subtle) que dans une page « sûre » (fichier ouvert sur
     l'ordinateur, site en https, application) ; ailleurs, par exemple une page servie en http sur le réseau de l'école,
     crypto.subtle manque. Le calcul de secours, écrit ici en JavaScript d'après la norme (FIPS 180-4), donne exactement
     la même empreinte : une empreinte enregistrée ne change jamais selon la page qui la calcule. */

/** Les 64 constantes des tours (début de la partie décimale des racines cubiques des 64 premiers nombres premiers). */
const CONSTANTES_DES_TOURS = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98,
  0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8,
  0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819,
  0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7,
  0xc67178f2,
];
/** L'état de départ : huit mots (début de la partie décimale des racines carrées des 8 premiers nombres premiers). */
const ETAT_DE_DEPART = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];

/** Les octets d'un contenu : un texte (encodé en UTF-8), des octets (Uint8Array, autre vue) ou un ArrayBuffer.
 *  @param {string|ArrayBuffer|ArrayBufferView} contenu @returns {Uint8Array} */
function octetsDe(contenu) {
  if (typeof contenu === "string") return new TextEncoder().encode(contenu);
  if (Object.prototype.toString.call(contenu) === "[object ArrayBuffer]")
    return new Uint8Array(/** @type {ArrayBuffer} */ (contenu));
  if (ArrayBuffer.isView(contenu)) return new Uint8Array(contenu.buffer, contenu.byteOffset, contenu.byteLength);
  throw new TypeError("empreinte : un texte ou des octets sont attendus");
}

/** Des octets écrits en hexadécimal, deux chiffres par octet (« 0a1b… »). @param {Uint8Array} octets */
function enHexadecimal(octets) {
  return [...octets].map(octet => octet.toString(16).padStart(2, "0")).join("");
}

/** Un mot de 32 bits tourné vers la droite (les bits qui sortent à droite rentrent à gauche).
 *  @param {number} mot @param {number} decalage @returns {number} */
function rotation(mot, decalage) {
  return (mot >>> decalage) | (mot << (32 - decalage));
}

/** Le message complété comme le veut la norme : un bit à 1, des zéros, puis la longueur du message en bits sur 8
 *  octets ; la longueur totale est un multiple de 64 octets (un bloc). @param {Uint8Array} octets @returns {DataView} */
function completer(octets) {
  const longueur = Math.ceil((octets.length + 9) / 64) * 64,
    complete = new Uint8Array(longueur),
    nombreDeBits = octets.length * 8;
  complete.set(octets);
  complete[octets.length] = 0x80;
  const vue = new DataView(complete.buffer);
  vue.setUint32(longueur - 8, Math.floor(nombreDeBits / 2 ** 32));
  vue.setUint32(longueur - 4, nombreDeBits >>> 0);
  return vue;
}

/** Les 64 mots d'un bloc de 64 octets : ses 16 mots, puis 48 mots tirés des précédents.
 *  @param {DataView} vue @param {number} debut position du bloc @returns {Uint32Array} */
function motsDuBloc(vue, debut) {
  const mots = new Uint32Array(64);
  for (let i = 0; i < 16; i++) mots[i] = vue.getUint32(debut + i * 4);
  for (let i = 16; i < 64; i++) {
    const quinzeAvant = mots[i - 15],
      deuxAvant = mots[i - 2];
    const melange0 = rotation(quinzeAvant, 7) ^ rotation(quinzeAvant, 18) ^ (quinzeAvant >>> 3),
      melange1 = rotation(deuxAvant, 17) ^ rotation(deuxAvant, 19) ^ (deuxAvant >>> 10);
    mots[i] = (mots[i - 16] + melange0 + mots[i - 7] + melange1) | 0;
  }
  return mots;
}

/** Mélange un bloc dans l'état, en 64 tours. Les huit registres de la norme (« a » à « h ») sont les huit cases de
 *  « registres » : à chaque tour, un nouveau registre entre en tête et le dernier sort.
 *  @param {number[]} etat huit mots, changés sur place @param {Uint32Array} mots */
function melangerBloc(etat, mots) {
  const registres = [...etat];
  for (let tour = 0; tour < 64; tour++) {
    const [premier, deuxieme, troisieme, quatrieme, cinquieme, sixieme, septieme, huitieme] = registres;
    const somme1 = rotation(cinquieme, 6) ^ rotation(cinquieme, 11) ^ rotation(cinquieme, 25),
      choix = (cinquieme & sixieme) ^ (~cinquieme & septieme),
      temporaire1 = (huitieme + somme1 + choix + CONSTANTES_DES_TOURS[tour] + mots[tour]) | 0;
    const somme0 = rotation(premier, 2) ^ rotation(premier, 13) ^ rotation(premier, 22),
      majorite = (premier & deuxieme) ^ (premier & troisieme) ^ (deuxieme & troisieme),
      temporaire2 = (somme0 + majorite) | 0;
    registres.pop();
    registres.unshift((temporaire1 + temporaire2) | 0);
    registres[4] = (quatrieme + temporaire1) | 0;
  }
  for (let i = 0; i < 8; i++) etat[i] = (etat[i] + registres[i]) | 0;
}

/** L'empreinte SHA-256 calculée en JavaScript, sans le navigateur (même résultat que crypto.subtle).
 *  @param {Uint8Array} octets @returns {string} 64 chiffres hexadécimaux */
function sha256DeSecours(octets) {
  const vue = completer(octets),
    etat = [...ETAT_DE_DEPART];
  for (let debut = 0; debut < vue.byteLength; debut += 64) melangerBloc(etat, motsDuBloc(vue, debut));
  return etat.map(mot => (mot >>> 0).toString(16).padStart(8, "0")).join("");
}

/** L'empreinte SHA-256 d'un contenu, en hexadécimal minuscule : par le navigateur s'il sait la calculer, sinon par le
 *  calcul de secours (même résultat). @param {string|ArrayBuffer|ArrayBufferView} contenu @returns {Promise<string>} */
async function empreinteSha256(contenu) {
  const octets = octetsDe(contenu);
  if (globalThis.crypto?.subtle) {
    try {
      /* des octets partagés entre fenêtres (SharedArrayBuffer) sont refusés ici : le calcul de secours les prend */
      return enHexadecimal(
        new Uint8Array(
          await globalThis.crypto.subtle.digest("SHA-256", /** @type {Uint8Array<ArrayBuffer>} */ (octets))
        )
      );
    } catch {
      // page qui n'est pas « sûre » ou navigateur qui refuse : le calcul de secours donne la même empreinte
    }
  }
  return sha256DeSecours(octets);
}

/** L'empreinte SHA-256 : sha256(contenu) (asynchrone, par le navigateur ou le secours), secours(octets) (synchrone). */
const Empreinte = {
  sha256: empreinteSha256,
  secours: (/** @type {string|ArrayBuffer|ArrayBufferView} */ octets) => sha256DeSecours(octetsDe(octets)),
};

export { Empreinte };
