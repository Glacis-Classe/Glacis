// couvre: coeur/empreinte.js
/* Empreinte SHA-256 (coeur/empreinte.js) : le seul calcul d'empreinte de Glacis. Valeurs de référence de la norme
   (FIPS 180-4, exemples du NIST) ; le calcul de secours en JavaScript donne la même empreinte que le navigateur
   (crypto.subtle de Node) pour toutes les longueurs autour d'un bloc de 64 octets ; textes, octets et ArrayBuffer
   donnent la même empreinte ; les empreintes déjà enregistrées par Glacis (code de protection, sauvegardes) ne changent
   pas. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Empreinte } from "../../src/coeur/empreinte.js";

const NORME = [
  ["", "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"],
  ["abc", "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"],
  [
    "abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq",
    "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1",
  ],
  [
    "abcdefghbcdefghicdefghijdefghijkefghijklfghijklmghijklmnhijklmnoijklmnopjklmnopqklmnopqrlmnopqrsmnopqrstnopqrstu",
    "cf5b16a778af8380036ce59e7b0492370b249b11e8f07a51afac45037afee9d1",
  ],
];

bloc("valeurs de référence de la norme, par le navigateur et par le secours", async () => {
  for (const [texte, attendue] of NORME) {
    egal(await Empreinte.sha256(texte), attendue, `navigateur : « ${texte.slice(0, 12)}… »`);
    egal(Empreinte.secours(texte), attendue, `secours : « ${texte.slice(0, 12)}… »`);
  }
});

bloc("un million de « a » (exemple long de la norme), par le secours", () => {
  egal(
    Empreinte.secours("a".repeat(1_000_000)),
    "cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0",
    "plusieurs milliers de blocs"
  );
});

bloc("le secours rend la même empreinte que le navigateur, de 0 à 200 octets", async () => {
  let graine = 7;
  const octetAuHasard = () => (graine = (graine * 1103515245 + 12345) % 2147483648) % 256;
  for (let longueur = 0; longueur <= 200; longueur++) {
    const octets = Uint8Array.from({ length: longueur }, octetAuHasard);
    egal(Empreinte.secours(octets), await Empreinte.sha256(octets), `${longueur} octets`);
  }
});

bloc("texte, octets et ArrayBuffer : même empreinte ; texte encodé en UTF-8", async () => {
  const texte = "Élèves : Zoé, Noël ✓",
    octets = new TextEncoder().encode(texte),
    attendue = await Empreinte.sha256(texte);
  egal(await Empreinte.sha256(octets), attendue, "octets");
  egal(await Empreinte.sha256(octets.buffer), attendue, "ArrayBuffer");
  const decale = new Uint8Array(octets.length + 4);
  decale.set(octets, 4);
  egal(await Empreinte.sha256(decale.subarray(4)), attendue, "vue décalée dans un plus grand tableau");
  egal(Empreinte.secours(texte), attendue, "secours sur le texte");
  vrai(/^[0-9a-f]{64}$/.test(attendue), "64 chiffres hexadécimaux minuscules");
});

bloc("sans crypto.subtle, le secours prend la relève avec le même résultat", async () => {
  const avant = Object.getOwnPropertyDescriptor(globalThis, "crypto");
  Object.defineProperty(globalThis, "crypto", { value: {}, configurable: true });
  try {
    egal(await Empreinte.sha256("abc"), NORME[1][1], "même empreinte sans le navigateur");
  } finally {
    Object.defineProperty(globalThis, "crypto", avant);
  }
});

bloc("empreintes déjà enregistrées par Glacis : inchangées (valeurs calculées par Python, hashlib)", async () => {
  // le code « 1234 » de la page de classe (PREFIXE_DES_CLES = « glacis »), tel que Glacis l'enregistre dans reglages/preferences.json
  const code = "ecad7b39ad491a911cbc040b570bc35733d164fe876aaf68b43828fa33e0d96f";
  egal(await Empreinte.sha256("glacis:1234"), code, "code de protection, par le navigateur");
  egal(Empreinte.secours("glacis:1234"), code, "code de protection, par le secours");
});

bloc("un contenu qui n'est ni texte ni octets est refusé", async () => {
  let refuse = false;
  try {
    await Empreinte.sha256({ objet: true });
  } catch (e) {
    refuse = e instanceof TypeError;
  }
  vrai(refuse, "TypeError");
});
