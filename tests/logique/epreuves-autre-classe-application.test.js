// couvre: coeur/stockage-autre-classe.js coeur/oubli-de-la-classe.js coeur/appli-bureau.js coeur/stockage.js
/* Changer de dossier de classe dans l'application de bureau : elle retient le dossier dès qu'il est choisi, avant toute réponse de
   l'enseignant. Fermée à cet instant, elle se rouvre sur ce dossier : rien de la première classe n'y entre pour autant. */
import { installerLApplication, retirerLApplication } from "./application-simulee.mjs";
import { baseDuNavigateur, remplirLeNavigateur } from "./base-en-memoire.mjs";
import { choisirLeDossier, navigateurNeuf, ouvrirLaPage } from "./changer-de-classe.mjs";
import { Dossier, Store, finDesSuites, photo, unDossier } from "./dossier-a-pannes.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { AppliBureau } from "../../src/coeur/appli-bureau.js";
import { Dialogue } from "../../src/coeur/dialogues.js";
import { Prefs } from "../../src/coeur/preferences.js";
import { CHEMINS, declarerDonnee } from "../../src/coeur/stockage.js";

if (!CHEMINS.sons) declarerDonnee("sons", "reglages/sons.json", { liste: [] }, { gros: true });
const PREMIER = "C:/Classe A/Glacis",
  SECOND = "D:/Classe B/Glacis",
  VIDE = "D:/Essai";
/** Tout ce qui vient de la première classe porte l'un de ces mots. */
const DE_LA_PREMIERE = /Alice|Bruno|Chloé|de la premiere/;

/** L'application, ouverte sur la première classe ; ces dossiers-ci seront choisis ensuite. @param {...(string|null)} choix */
async function premiereClasse(...choix) {
  navigateurNeuf();
  const dossiers = {
      [PREMIER]: unDossier({
        "reglages/eleves.json": { liste: ["Alice", "Bruno"] },
        "reglages/preferences.json": { codeHash: "code de la premiere" },
        "reglages/sons.json": { liste: ["son de la premiere"] },
      }),
      [SECOND]: unDossier({ "reglages/eleves.json": { liste: ["Zohra"] }, "reglages/preferences.json": {} }),
      [VIDE]: unDossier(),
    },
    application = installerLApplication(dossiers);
  application.choix = [PREMIER, ...choix];
  egal((await choisirLeDossier(null)).issue, true);
  egal([Store.get("eleves").liste, AppliBureau.chemin()], [["Alice", "Bruno"], PREMIER]);
  return { application, dossiers };
}
/** Le dossier ne répond plus ; la liste des élèves, changée, l'attend. */
function travailQuiAttend() {
  Dossier.debrancher(new DOMException("parti", "NotFoundError"));
  Store.set("eleves", { liste: ["Alice", "Bruno", "Chloé"] });
}
/** L'enseignant choisit un dossier, puis l'application se ferme devant cette question. @param {RegExp} question
 *  @param {string} [reponse] aux questions d'avant */
async function fermerDevant(question, reponse) {
  const ouvrir = Dialogue.ouvrir;
  await new Promise(posee => {
    Dialogue.ouvrir = texte => (question.test(texte) ? (posee(), new Promise(() => {})) : Promise.resolve(reponse));
    Dossier.choisir();
  });
  Dialogue.ouvrir = ouvrir;
}
/** Ce qui reste de la première classe : dans ce dossier, le navigateur, sa base et la mémoire. */
async function restesDeLaPremiere(dossier) {
  await finDesSuites();
  await Store.vider();
  const ailleurs = { ...localStorage, ...Object.fromEntries(baseDuNavigateur.contenu), memoire: Store.memoire };
  return Object.entries({ ...(await photo(dossier)), ...ailleurs })
    .filter(([, contenu]) => DE_LA_PREMIERE.test(JSON.stringify(contenu)))
    .map(([nom]) => nom);
}

bloc("une autre classe : la page se rouvre sur elle, et l'application aussi la fois suivante", async () => {
  const { dossiers } = await premiereClasse(SECOND),
    { issue, questions } = await choisirLeDossier(null);
  egal([issue, questions, Store.get("eleves").liste], ["rouverte", [], ["Zohra"]]);
  egal([AppliBureau.chemin(), await restesDeLaPremiere(dossiers[SECOND])], [SECOND, []]);
  egal((await ouvrirLaPage()).issue, true, "sans se rouvrir encore");
});

bloc("fermée devant « Ouvrir une classe neuve » : rien de la première n'entre dans le dossier vide", async () => {
  for (const attend of [false, true]) {
    const { dossiers } = await premiereClasse(VIDE);
    if (attend) travailQuiAttend();
    await fermerDevant(/pas encore de classe/, "oublier");
    const { issue, questions } = await ouvrirLaPage(question =>
      /pas encore de classe/.test(question) ? "neuve" : "oublier"
    );
    egal([issue, questions.length], ["rouverte", attend ? 2 : 1], "la question se pose de nouveau");
    egal([Store.get("eleves").liste, Prefs.lire().codeHash], [[], undefined]);
    egal(await restesDeLaPremiere(dossiers[VIDE]), []);
  }
});

bloc("fermée à l'instant où le dossier est choisi : la seconde classe s'ouvre seule", async () => {
  const { application, dossiers } = await premiereClasse();
  application.retenu = SECOND;
  egal((await ouvrirLaPage()).issue, "rouverte");
  egal([Store.get("eleves").liste, await restesDeLaPremiere(dossiers[SECOND])], [["Zohra"], []]);
});

bloc("choisi par erreur : un autre dossier se choisit, celui d'avant reprend tout son travail", async () => {
  const { dossiers } = await premiereClasse(VIDE, null, PREMIER);
  travailQuiAttend();
  const { issue, questions } = await choisirLeDossier(null, "verser", { neuve: "annuler" });
  egal([issue, questions.length], [true, 3], "la fenêtre refermée sans rien choisir : la question revient");
  vrai(questions[1].includes("Choisir un autre dossier"), questions[1]);
  egal([AppliBureau.chemin(), Store.get("eleves").liste], [PREMIER, ["Alice", "Bruno", "Chloé"]]);
  vrai((await photo(dossiers[PREMIER]))["reglages/eleves.json"].includes("Chloé"));
  egal(Object.keys(await photo(dossiers[VIDE])), []);
});

bloc(
  "un travail que seule cette fenêtre garde : la classe se branche ici, et l'application retient son dossier",
  async () => {
    const { dossiers } = await premiereClasse(SECOND);
    remplirLeNavigateur(1000);
    Dossier.debrancher(new DOMException("parti", "NotFoundError"));
    Store.set("eleves", { liste: Array.from({ length: 200 }, (_, rang) => "Élève " + rang) });
    const { issue, questions } = await choisirLeDossier(null, "verser");
    remplirLeNavigateur();
    egal([issue, questions.length], [true, 1], "une seule question");
    vrai((await photo(dossiers[SECOND]))["reglages/eleves.json"].includes("Élève 199"));
    egal(
      [AppliBureau.chemin(), (await ouvrirLaPage()).issue],
      [SECOND, true],
      "la fois suivante, sans se rouvrir encore"
    );
  }
);

bloc("le dossier retenu n'est pas joignable : aucune question, il reste à retrouver", async () => {
  const { application, dossiers } = await premiereClasse();
  application.retenu = SECOND;
  const { [SECOND]: seconde } = dossiers;
  delete dossiers[SECOND];
  egal(await ouvrirLaPage().catch(erreur => erreur.name), "NotFoundError");
  egal(AppliBureau.chemin(), PREMIER, "ce navigateur garde encore les copies de la première");
  dossiers[SECOND] = seconde;
  egal((await ouvrirLaPage()).issue, "rouverte");
  egal(await restesDeLaPremiere(seconde), []);
  retirerLApplication();
});
