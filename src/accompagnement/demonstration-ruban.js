/* Le ruban de la démonstration, en bas de l'écran : les cinq jours de la semaine et la classe à deux niveaux, chacun à son heure et avec ses gestes à
   faire, « à neuf », et la sortie. Il change le jour de la classe de démonstration sans recharger la page : ce que le
   visiteur a préparé ou noté reste. Au-dessus de lui, la bulle du tutoriel vivant.
   · poserLeRuban({ quitter }) : pose le ruban et le tutoriel, une fois, dans la page de démonstration.
   Couche : haut (accompagnement/). Emploie tutoriel-vivant.js (les jours, leurs heures, leurs gestes), la classe de
     démonstration (les fichiers d'un moment), Préparer (revenir au jour), le stockage (relire le dossier) et l'horloge du socle ; employé par
     demonstration.js.
   Données : aucune en propre ; fait avancer le dossier en mémoire de la classe.
   Accroches : aucune.
   Pourquoi ainsi : à part de demonstration.js, qui ouvre et ferme la démonstration dans la vraie page ; ce module-ci ne vit
     que dans la page de démonstration. */
import { ClasseDeDemonstration } from "./classe-de-demonstration.js";
import { ClassesQuittees, rouvrirSur, TUTO_VIVANT } from "./classes-quittees.js";
import { fermerLesFenetres } from "./tutoriel-vivant-guide.js";
import { TutorielVivant } from "./tutoriel-vivant.js";
import { Dialogue } from "../coeur/dialogues.js";
import { EN_LIGNE } from "../coeur/edition.js";
import { ADRESSE_VERSION_INSTALLEE } from "../coeur/en-ligne.js";
import { svg } from "../coeur/icones.js";
import { decouperNumero, libelleDuNumero } from "../coeur/numeros-de-version.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Dossier, Store } from "../coeur/stockage.js";
import {
  dateTexte,
  heureTexte,
  maintenant,
  minutesDepuisMinuit,
  reglerLHorloge,
  texteDeLaDate,
} from "../coeur/temps.js";
import { VERSION_APPLI } from "../coeur/version.js";
import { Volet } from "../coeur/volet.js";
import { montrerJournee } from "../coeur/vues.js";
import { Preparer } from "../preparer/preparer.js";

/** @typedef {import("./tutoriel-vivant-bulle.js").JourDuTutoriel} JourDuTutoriel */

/** Vrai si la classe en est à ce jour, à son heure. @param {JourDuTutoriel} jour */
const estLeMoment = ({ date, heure }) =>
  +maintenant() >= +new Date(`${date}T${heure}`) && texteDeLaDate(maintenant()) === date;

/** Le dossier en mémoire de la classe ouverte. */
const dossierDeLaClasse = () =>
  /** @type {import("./dossier-en-memoire.js").DossierMemoire} */ (/** @type {unknown} */ (Dossier.handle));

/** Le dossier avance (ou recule) jusqu'à ce jour, l'horloge avec lui ; puis Glacis relit tout, sur l'Accueil.
 *  @param {JourDuTutoriel} jour */
async function allerA({ date, heure }) {
  const instant = new Date(`${date}T${heure}`);
  fermerLesFenetres();
  Volet.fermer(); // les consignes affichées à côté sont celles du jour que l'on quitte
  await Store.vider(); // ce que le visiteur vient de changer est écrit dans le dossier avant d'y toucher
  await ClasseDeDemonstration.allerA(dossierDeLaClasse(), instant, { garder: instant > maintenant() });
  reglerLHorloge(instant);
  Store.oublierLesJours();
  Preparer.oublierLeJour(); // « Le jour » s'ouvre sur la nouvelle date, pas sur celle que le visiteur vient de quitter
  await Dossier.recharger({ enSilence: true });
  montrerJournee();
}

/** La question posée quand le navigateur refuse de garder la classe quittée : l'accueil promet qu'on n'y perd rien. */
const demanderSansGarder = () =>
  Dialogue.confirmer(
    "<b>Votre navigateur ne peut pas garder cette classe.</b> Si vous en changez maintenant, elle reviendra à neuf à votre retour.",
    { ok: "Changer quand même" }
  );

/** Garde la classe ouverte comme le visiteur la laisse, puis rouvre la page sur une autre. @param {string} classe */
async function changerDeClasse(classe) {
  const { tutoriel, avancement, enCours } = TutorielVivant;
  await Store.vider();
  const gardee = ClassesQuittees.garder(tutoriel?.classe ?? "", {
    instant: maintenant().toISOString(),
    changes: await ClasseDeDemonstration.changements(dossierDeLaClasse()),
    faits: [...avancement.faits],
    enCours: enCours?.id,
  });
  if (gardee || (await demanderSansGarder())) rouvrirSur(classe, TUTO_VIVANT);
}

/** Le bouton d'un jour : son nom, son heure et un cran par geste ; enfoncé si c'est aujourd'hui dans la classe.
 *  @param {JourDuTutoriel} jour */
function boutonDuJourHtml({ date, heure, nom, titre }) {
  const jour = dateTexte(new Date(`${date}T12:00`)),
    heureLisible = heureTexte(minutesDepuisMinuit(heure)),
    choisi = date === texteDeLaDate(maintenant());
  return html`<button type="button" class="btn surSombre enEtages${choisi ? " on" : ""}" data-jour="${date}" aria-pressed="${choisi}"
    title="${titre} (${jour}, ${heureLisible})"><b>${nom}</b><span>${heureLisible}</span>${TutorielVivant.cransDuJourHtml(date)}</button>`;
}

/** Le titre du ruban. En ligne, la version montrée : une version pas encore publiée se dit « en préparation ». */
function titreDuRuban() {
  if (!EN_LIGNE) return "Classe de démonstration";
  const numero = libelleDuNumero(VERSION_APPLI).split(" · ")[0];
  return `Glacis ${numero} ${decouperNumero(VERSION_APPLI).pre.length ? "en préparation" : "en ligne"}`;
}

/** Le bouton de la classe ouverte, quand la page en a plusieurs : il mène au choix. */
function boutonDeLaClasseHtml() {
  const { tutoriel, parcours } = TutorielVivant;
  if (parcours.length < 2) return "";
  return html`<button type="button" class="btn surSombre" id="demoClasse" title="Changer de classe">
    <b>${tutoriel?.nom}</b>${svg("haut")}</button>`;
}

/** Le contenu du ruban, le jour qu'il est dans la classe. */
function rubanHtml() {
  const { faits, total } = TutorielVivant.compte();
  /* version en ligne : pas de vraie page derrière à retrouver, « Quitter » devient le lien vers la version installée */
  const sortie = EN_LIGNE
    ? html`<a class="btn surSombre" id="demoInstaller" href="${ADRESSE_VERSION_INSTALLEE}" target="_blank" rel="noopener">Installer Glacis</a>`
    : html`<button type="button" class="btn surSombre" id="demoQuitter">Quitter</button>`;
  return html`<button type="button" class="demoTitre" id="demoInventee" title="Qui sont ces élèves ?"><b>${titreDuRuban()}</b><span>classe inventée, rien n’est enregistré</span></button>
    ${boutonDeLaClasseHtml()}
    <span class="demoJours" role="group" aria-label="Jour de la semaine">${TutorielVivant.jours.map(boutonDuJourHtml)}</span>
    <button type="button" class="btn surSombre" id="demoTutoriel" title="Ouvrir ou replier le tutoriel">${svg("cible")}<span>${faits} sur ${total}</span></button>
    <button type="button" class="btn surSombre boutonPictogramme" id="demoNeuf" title="Remettre la classe à neuf" aria-label="Remettre la classe à neuf">${svg("actualiser")}</button>${sortie}`;
}

/** Pose le ruban et le tutoriel vivant, et branche leurs boutons ; reprise : la classe ouverte, et où le visiteur en était.
 *  @param {{quitter: () => void, reprise?: Parameters<typeof TutorielVivant.installer>[1]}} options */
async function poserLeRuban({ quitter, reprise }) {
  const ruban = el("div", { id: "demoRuban", class: "demoRuban", role: "region", "aria-label": "Démonstration" }),
    pied = el("div", { class: "demoPied" }),
    remettreANeuf = (/** @type {string} */ tuto = "") => rouvrirSur(TutorielVivant.tutoriel?.classe ?? "", tuto);
  const dessiner = () => (ruban.innerHTML = html`${rubanHtml()}`);
  /** Un seul changement à la fois : le ruban attend que la classe soit relue. @param {() => Promise<void>} changer */
  const attendre = async changer => {
    pied.inert = true;
    try {
      await changer();
    } finally {
      pied.inert = false;
    }
  };
  /** @param {string} date */
  const allerAuJour = async date => {
    const jour = TutorielVivant.jours.find(jourDuTutoriel => jourDuTutoriel.date === date);
    if (!jour) return;
    if (!estLeMoment(jour)) await attendre(() => allerA(jour));
    TutorielVivant.montrerLeJour(date);
    dessiner();
  };
  ruban.addEventListener("click", async evenement => {
    const bouton = /** @type {HTMLElement | null} */ (/** @type {Element} */ (evenement.target).closest("button"));
    if (bouton?.dataset.jour) {
      await allerAuJour(bouton.dataset.jour);
      elementExige(`[data-jour="${bouton.dataset.jour}"]`, ruban).focus({ preventScroll: true });
    } else if (bouton?.id === "demoTutoriel") TutorielVivant.basculer();
    else if (bouton?.id === "demoClasse") TutorielVivant.montrerLesClasses();
    else if (bouton?.id === "demoInventee") TutorielVivant.montrer("inventee");
    else if (bouton?.id === "demoNeuf") remettreANeuf();
    else if (bouton?.id === "demoQuitter") quitter();
  });
  const gestes = {
    allerAuJour,
    changerDeClasse: (/** @type {string} */ classe) => attendre(() => changerDeClasse(classe)),
    redessiner: dessiner,
    quitter,
    remettreANeuf,
  };
  const bulle = await TutorielVivant.installer(gestes, reprise);
  dessiner();
  pied.append(bulle, ruban);
  if (!$("#demoRuban")) document.body.append(pied);
}

export { poserLeRuban };
