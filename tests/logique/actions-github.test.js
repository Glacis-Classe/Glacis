/* Les actions GitHub se lisent : un fichier mal écrit ne se voit sinon qu'après l'envoi, par une exécution rouge où aucun
   travail n'a démarré. Contrôle la syntaxe YAML et la forme attendue, pas ce que font les étapes. */
import fs from "node:fs";
import { load } from "js-yaml";
import { bloc, egal, vrai } from "./verifications.mjs";

const RACINE = new URL("../../", import.meta.url);
/* les actions de ce dépôt et, dans l'atelier, celles qui partent dans le dépôt public */
const DOSSIERS = [".github/workflows/", ".github/workflows/"].filter(dossier =>
  fs.existsSync(new URL(dossier, RACINE))
);

/** Une action du dépôt public, lue dans l'atelier ou dans ce dépôt. */
function actionPublique(nom) {
  const dossier = DOSSIERS.at(-1);
  return load(fs.readFileSync(new URL(dossier + nom, RACINE), "utf8"));
}

/** Ce qui empêcherait GitHub de lancer cette action, ou une chaîne vide. */
function defautDe(texte) {
  let action;
  try {
    action = load(texte);
  } catch (erreur) {
    return `ligne ${(erreur.mark?.line ?? 0) + 1} : ${erreur.reason ?? erreur.message}`;
  }
  if (!action?.on) return "aucun déclencheur (on:)";
  const travaux = Object.entries(action.jobs ?? {});
  if (!travaux.length) return "aucun travail (jobs:)";
  for (const [nom, travail] of travaux) {
    if (travail.uses) continue;
    if (!travail["runs-on"]) return `${nom} : machine manquante (runs-on:)`;
    if (!travail.steps?.length) return `${nom} : aucune étape (steps:)`;
    if (/-latest$/.test(travail["runs-on"])) return `${nom} : machine mouvante (docs/PUBLICATION.md § 6)`;
    const vide = travail.steps.findIndex(etape => !etape?.run === !etape?.uses);
    if (vide >= 0) return `${nom}, étape ${vide + 1} : il faut run: ou uses:, et un seul des deux`;
  }
  return "";
}

bloc("actions GitHub : chaque fichier se lit et a la forme attendue", () => {
  vrai(DOSSIERS.length > 0, "aucun dossier d'actions trouvé");
  for (const dossier of DOSSIERS)
    for (const nom of fs.readdirSync(new URL(dossier, RACINE)).filter(fichier => /\.ya?ml$/.test(fichier)))
      egal(defautDe(fs.readFileSync(new URL(dossier + nom, RACINE), "utf8")), "", dossier + nom);
});

bloc("actions GitHub : un travail qui écrit lui-même sa condition nomme tous ceux qu'il attend", () => {
  // avec « !cancelled() », GitHub n'arrête plus un travail dont un contrôle a échoué : la condition doit tous les citer
  const travaux = actionPublique("publier.yml").jobs;
  for (const nom of ["essai", "publier"])
    for (const attendu of travaux[nom].needs)
      vrai(travaux[nom].if.includes(`needs.${attendu}.result == 'success'`), `${nom} n'exige pas ${attendu}`);
});

bloc("actions GitHub : le site publié vient toujours de main, même pour une bêta", () => {
  const { publier, republier } = actionPublique("publier.yml").jobs,
    lancees = publier.steps.map(etape => etape.run ?? "").join("\n"),
    depots = publier.steps.filter(etape => etape.uses?.startsWith("actions/checkout@"));
  egal(depots.map(etape => etape.with?.ref ?? "étiquette").join(), "étiquette,main");
  for (const outil of ["releases", "assembler", "signer", "chiffres", "relire-en-ligne"]) {
    vrai(lancees.includes(`python main/site/outils/${outil}.py`), `${outil} absent`);
    egal(lancees.split(`${outil}.py`).length, lancees.split(`python main/site/outils/${outil}.py`).length, outil);
  }
  // la politique se contrôle avant la Release (à blanc), puis avant la mise en ligne
  const controle = "controler-politique.py",
    ordre = [lancees.indexOf(controle), lancees.indexOf("deposer.py"), lancees.lastIndexOf(controle)];
  vrai(ordre[0] >= 0 && ordre[0] < ordre[1] && ordre[1] < ordre[2], `contrôle mal placé : ${ordre}`);
  vrai(ordre[2] < lancees.indexOf("wrangler"), "contrôle après la mise en ligne");
  egal(republier.steps.find(etape => etape.uses?.startsWith("actions/checkout@")).with.ref, "main");
});

bloc("actions GitHub : la Forge reçoit une version stable publiée, jamais une bêta ni un échec", () => {
  const condition = actionPublique("forge.yml").jobs.envoyer.if.replace(/^\$\{\{|\}\}$/g, "");
  const dit = new Function("github", "startsWith", "contains", `return ${condition.replace(/\s+/g, " ")}`);
  /** La réponse de la condition, lue comme du JavaScript, pour ce déclencheur. */
  function repond(event_name, workflow_run, ref = "refs/heads/main") {
    const commence = (texte, debut) => texte.startsWith(debut),
      contient = (texte, morceau) => texte.includes(morceau);
    return dit({ event_name, ref, event: { workflow_run } }, commence, contient);
  }
  const publiee = { conclusion: "success", event: "push", head_branch: "v6.2.2" };
  egal(repond("workflow_run", publiee), true);
  egal(repond("workflow_dispatch"), true);
  egal(repond("workflow_dispatch", undefined, "refs/heads/essai"), false);
  egal(repond("workflow_run", { ...publiee, head_branch: "v6.3.0-beta.1" }), false);
  egal(repond("workflow_run", { ...publiee, head_branch: "fabrication" }), false);
  egal(repond("workflow_run", { ...publiee, conclusion: "failure" }), false);
  egal(repond("workflow_run", { ...publiee, event: "workflow_dispatch", head_branch: "main" }), false);
});

bloc("actions GitHub : une action mal écrite est refusée, avec la ligne", () => {
  const action = etape => `on: push\njobs:\n  essai:\n    runs-on: ubuntu-24.04\n    steps:\n      - ${etape}\n`;
  egal(defautDe(action("run: echo bon")), "");
  // « : » au milieu d'un texte sans guillemets : il faut un bloc « run: | »
  vrai(defautDe(action("run: printf '.a { color: #123456; }' >> a.css")).startsWith("ligne 6"), "deux-points nus");
  egal(defautDe(action("name: Rien")), "essai, étape 1 : il faut run: ou uses:, et un seul des deux");
  egal(defautDe("on: push\n"), "aucun travail (jobs:)");
  const mouvante = action("run: echo bon").replace("ubuntu-24.04", "windows-latest");
  egal(defautDe(mouvante), "essai : machine mouvante (docs/PUBLICATION.md § 6)");
});
