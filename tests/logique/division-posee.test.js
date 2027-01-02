// couvre: tableaux/operations-posees-division.js tableaux/operations-posees-base.js
/* La division posée, au hasard : chaque étape et la phrase finale, comparées à une division refaite à part sur des nombres
   entiers exacts (BigInt), jamais avec le code qu'on vérifie. Une fois sur deux, le dividende est plus petit que le diviseur :
   « 1 ÷ 20 » au dixième se posait sans virgule et concluait « 1 = (20 × 0) + 1 » (second audit, M9). */
import "./page-vide.mjs";
import { auHasard } from "./au-hasard.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Poser } from "../../src/tableaux/operations-posees.js";

const RANGS = ["", "dixièmes", "centièmes", "millièmes"],
  PRECISIONS = ["à l'unité", "au dixième", "au centième", "au millième"];

/** « 12,5 » avec ses chiffres, sans zéro inutile devant. @param {bigint} chiffres @param {number} decimales */
const ecrit = (chiffres, decimales) => {
  const texte = String(chiffres).padStart(decimales + 1, "0");
  return decimales ? `${texte.slice(0, -decimales)},${texte.slice(-decimales)}` : texte;
};
/** La division refaite à part : les nombres partagés l'un après l'autre (avec leur rang après la virgule), le quotient, son
 *  nombre de décimales et le reste. @param {{chiffres: bigint, k: number}} dividende @param {bigint} diviseur @param {number} voulues */
function divisionExacte({ chiffres, k }, diviseur, voulues) {
  const decimales = Math.max(k, voulues),
    avant = String(chiffres).padStart(k + 1, "0").length - k,
    complet = String(chiffres * 10n ** BigInt(decimales - k)).padStart(avant + decimales, "0"),
    partages = [];
  let reste = 0n,
    quotient = 0n,
    apres = 0;
  for (let position = 0; position < complet.length; position++) {
    const nombre = reste * 10n + BigInt(complet[position]);
    apres = Math.max(0, position - avant + 1);
    quotient = quotient * 10n + nombre / diviseur;
    reste = nombre % diviseur;
    // les premiers chiffres, trop petits, ne se partagent pas : on en prend un de plus (sauf s'il n'y en a plus)
    if (quotient || position === complet.length - 1)
      partages.push({ nombre, apres, chiffre: nombre / diviseur, reste });
    if (quotient && !reste && position >= avant + k - 1) break;
  }
  return { partages, quotient, decimales: apres, reste, avant };
}
/** Les phrases d'un partage, telles qu'elles doivent être. */
function phrasesDuPartage({ nombre, apres, chiffre, reste }, diviseur) {
  const produit = chiffre * diviseur,
    trop = chiffre < 9n ? ` et ${chiffre + 1n} × ${diviseur} = ${(chiffre + 1n) * diviseur}, c'est trop` : "",
    unite = apres ? ` ${RANGS[apres]}` : "";
  return [
    `Dans ${nombre}${unite}, combien de fois ${diviseur} ? ${chiffre} fois, car ${chiffre} × ${diviseur} = ${produit}${trop}. J'écris ${chiffre} au quotient.`,
    `${nombre} − ${produit} = ${reste}. Le reste ${reste} est bien plus petit que ${diviseur}.`,
  ];
}
/** L'égalité que la division doit conclure, et la phrase qui la porte. */
function conclusion(dividende, diviseur, { quotient, decimales, reste }, euclidienne) {
  const ecriture = ecrit(dividende.chiffres, dividende.k),
    resultat = ecrit(quotient, decimales);
  if (euclidienne) return [`${ecriture} = (${diviseur} × ${resultat}) + ${reste}`, `reste ${reste}.`];
  if (!reste) return [`${ecriture} ÷ ${diviseur} = ${resultat}`, "la division tombe juste"];
  return [
    `${ecriture} ÷ ${diviseur} ≈ ${resultat}`,
    quotient
      ? `le quotient est une valeur approchée ${PRECISIONS[decimales]}`
      : `plus petit qu'un ${RANGS[decimales].slice(0, -1)}. Il faudrait continuer`,
  ];
}
/** Ce qui est écrit sur une ligne de la grille pour une classe de cases, virgule comprise. */
function ecritSurLaLigne(plan, ligne, classe) {
  const virgule = plan.deco.find(trait => trait.type === "virg" && trait.ligne === ligne)?.colonne;
  return Object.entries(plan.lignes[ligne].cases)
    .filter(([, { cls }]) => cls.split(" ").includes(classe) && !cls.split(" ").includes("dv"))
    .map(([colonne, { texte }]) => texte + (+colonne === virgule ? "," : ""))
    .join("");
}
/** Une division posée, contrôlée d'un bout à l'autre. */
function controler(dividende, diviseur, voulues, posees) {
  const plan = Poser.division(ecrit(dividende.chiffres, dividende.k), Number(diviseur), { posees, decimales: voulues }),
    attendue = divisionExacte(dividende, diviseur, voulues),
    euclidienne = !dividende.k && !voulues,
    [egalite, raison] = conclusion(dividende, diviseur, attendue, euclidienne),
    derniere = plan.etapes.at(-1);
  egal(plan.egalite, egalite);
  vrai(derniere.endsWith(`${egalite}.`), derniere);
  egal(ecritSurLaLigne(plan, 1, "quo"), ecrit(attendue.quotient, attendue.decimales), "le quotient sous la potence");
  egal([BigInt(plan.resultat), plan.k, BigInt(plan.reste)], [attendue.quotient, attendue.decimales, attendue.reste]);
  if (euclidienne && !attendue.quotient) return egal(plan.etapes.length, 2, "quotient 0 : rien à partager");
  vrai(derniere.includes(raison), derniere);
  controlerLesPartages(plan, attendue, diviseur);
  controlerLesRestes(plan, attendue.partages);
}
/** La phrase de départ, puis chaque partage, et chaque chiffre abaissé entre deux partages. */
function controlerLesPartages(plan, { partages }, diviseur) {
  const [debut, ...suite] = plan.etapes,
    premier = partages[0],
    attendues = partages.flatMap(partage => phrasesDuPartage(partage, diviseur));
  egal(
    suite.slice(0, -1).filter(phrase => !phrase.includes("J'abaisse")),
    attendues
  );
  const abaisses = suite.filter(phrase => phrase.includes("J'abaisse"));
  egal(abaisses.length, partages.length - 1, "un chiffre abaissé entre deux partages");
  for (const [rang, phrase] of abaisses.entries()) {
    const { nombre, apres } = partages[rang + 1],
      dit = apres ? ` (chiffre des ${RANGS[apres]})` : "";
    vrai(phrase.includes(`J'abaisse le ${nombre % 10n}${dit} : ${nombre}.`), phrase);
  }
  const unite = premier.apres ? ` ${RANGS[premier.apres]}` : "",
    pris = debut.startsWith("Je commence par")
      ? `Je commence par ${premier.nombre} `
      : `${premier.nombre / 10n} est trop petit (plus petit que ${diviseur}), je prends ${premier.nombre}${unite}.`;
  vrai(debut.includes(pris), `${debut} (attendu : ${pris})`);
}
/** Les restes écrits dans la grille, avec le chiffre abaissé à leur droite : ce sont les nombres partagés ensuite. */
function controlerLesRestes(plan, partages) {
  const restes = plan.lignes
      .map((_, ligne) => ecritSurLaLigne(plan, ligne, "reste") + ecritSurLaLigne(plan, ligne, "abs"))
      .filter(Boolean),
    attendus = partages.map(({ reste }, rang) =>
      partages[rang + 1] ? `${reste}${partages[rang + 1].nombre % 10n}` : String(reste)
    );
  egal(
    restes.map(texte => texte.replace(",", "")),
    attendus,
    "les restes de la grille"
  );
}

bloc("3 000 divisions au hasard : chaque étape, la grille et la phrase finale sont justes", () => {
  let petits = 0;
  auHasard(3000, ({ entier, hasard }) => {
    const diviseur = BigInt(hasard() < 0.7 ? entier(1, 99) : entier(100, 9999)),
      k = entier(0, 3),
      plusPetit = hasard() < 0.5,
      borne = plusPetit ? Number(diviseur) * 10 ** k - 1 : 10 ** entier(1, 9 + k) - 1,
      dividende = { chiffres: BigInt(entier(1, Math.max(1, borne))), k },
      voulues = entier(0, 3);
    petits += dividende.chiffres < diviseur * 10n ** BigInt(k) ? 1 : 0;
    try {
      controler(dividende, diviseur, voulues, hasard() < 0.5);
    } catch (erreur) {
      throw new Error(`${ecrit(dividende.chiffres, k)} ÷ ${diviseur}, ${voulues} décimales : ${erreur.message}`, {
        cause: erreur,
      });
    }
  });
  if (!process.env.HASARD_TIRAGES) vrai(petits > 1000, `${petits} dividendes plus petits que le diviseur`);
});
bloc("les deux divisions de l'audit gardent leur virgule", () => {
  egal(Poser.division("1", 20, { decimales: 1 }).egalite, "1 ÷ 20 ≈ 0,0");
  egal(Poser.division("1", 20, { decimales: 2 }).egalite, "1 ÷ 20 = 0,05");
  egal(Poser.division("0,05", 6, { decimales: 3 }).egalite, "0,05 ÷ 6 ≈ 0,008");
  egal(Poser.division("1", 20).egalite, "1 = (20 × 0) + 1", "division entière : inchangée");
});
