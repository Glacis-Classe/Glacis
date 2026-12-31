"""L'élève témoin : une élève inventée est écrite partout où Glacis garde un prénom, puis change de prénom, part, est
effacée, revient, retrouve une homonyme, passe à la nouvelle année. À chaque étape, le scénario relit tous les fichiers du
dossier de la classe et y cherche son prénom (docs/TESTS.md § 1 undecies).

    python3 tests/eleve_temoin.py             vérifie
    python3 tests/eleve_temoin.py --abaisser  retire de la liste des manques ceux qui ont disparu (jamais d'ajout)
    python3 tests/eleve_temoin.py --champs    retient les champs écrits aujourd'hui, une fois regardés (sans rien jouer)

Il échoue si :
- le navigateur garde une clé que coeur/cles-du-navigateur.js ne range pas ;
- un fichier porte le prénom à un endroit que tests/lieux_des_prenoms.py ne déclare pas, ou si une donnée neuve n'y est
  pas classée ;
- une donnée gagne un champ, ou une fonction se met à écrire un fichier directement (tests/eleve_temoin_ecritures.py) ;
- un lieu déclaré « texte » porte le prénom seul : c'est un élève que Glacis désigne ;
- corriger, retirer, effacer ou reprendre l'élève change quoi que ce soit chez les autres ;
- un lieu déclaré n'est plus écrit, ou si une écriture d'un prénom n'est jouée par aucun geste (tests/eleve_temoin_gestes.py) ;
- il reste après un changement de prénom, un départ, un effacement, un retour ou une rentrée autre chose que les manques connus
  de tests/eleve-temoin-manques.json. Cette liste ne peut que baisser : un manque réparé s'en retire (--abaisser), un
  manque nouveau est une faute."""

import asyncio, base64, json, re, sys

from playwright.async_api import async_playwright

import carte
import eleve_temoin_gestes as gestes
from commun import SORTIES, lancer, url, verifier
from eleve_temoin_autres import changes_chez_les_autres, defauts_de_la_comparaison
from eleve_temoin_classe import TEMOIN, classe_temoin
from eleve_temoin_ecritures import (
    ecritures_jamais_jouees,
    lire_le_programme,
    retenir_les_champs,
    verifier_le_classement,
    verifier_les_champs,
)
from eleve_temoin_manques import MANQUES, en_lieux, par_fichier
from lieux_des_prenoms import (
    HISTORIQUE,
    REGLAGE,
    est_une_copie,
    faux_textes,
    nature,
    texte_de,
    tous_les_lieux,
    traces,
)

NOUVEAU_PRENOM = "Maëlys"
RENTREE = "2027-09-02"
LISTE = "reglages/eleves.json"
POSER = """async fichiers => {
  const racine = await navigator.storage.getDirectory();
  for (const [chemin, contenu] of Object.entries(fichiers)) {
    const morceaux = chemin.split("/"), nom = morceaux.pop();
    let dossier = racine;
    for (const morceau of morceaux) dossier = await dossier.getDirectoryHandle(morceau, { create: true });
    const ecriture = await (await dossier.getFileHandle(nom, { create: true })).createWritable();
    await ecriture.write(Uint8Array.from(atob(contenu), lettre => lettre.charCodeAt(0))); await ecriture.close();
  }
  Store.retablir({ memoire: {}, connus: {} });
  await Dossier.brancher(racine);
}"""
# les clés que cette journée laisse dans le navigateur et dont personne n'a dit si elles peuvent citer un élève
CLES_PAS_RANGEES = """async () => [
  ...Object.keys(localStorage).filter(cle => peutCiterUnEleve(STOCKAGE_LOCAL, cle) === undefined),
  ...(await DossierRetenu.cles()).filter(cle => peutCiterUnEleve(BASE_DU_NAVIGATEUR, cle) === undefined),
]"""
LIRE = """async () => {
  const lus = {};
  const enBase64 = async fichier => new Promise(suite => {
    const lecteur = new FileReader();
    lecteur.onload = () => suite(String(lecteur.result).split(",")[1] || "");
    lecteur.readAsDataURL(fichier);
  });
  const parcourir = async (dossier, chemin) => {
    for await (const [nom, entree] of dossier.entries())
      if (entree.kind === "directory") await parcourir(entree, chemin + nom + "/");
      else lus[chemin + nom] = await enBase64(await entree.getFile());
  };
  await Store.vider();
  await parcourir(await navigator.storage.getDirectory(), "");
  return lus;
}"""


class Classe:
    """Une page de Glacis reliée à un dossier de classe, et ce qu'on y relit."""

    def __init__(self, page, releves, inconnus):
        """releves, inconnus : les lieux déclarés et les autres vus pendant l'essai, communs à toutes les pages."""
        self.page, self.releves, self.inconnus, self.erreurs = page, releves, inconnus, []
        page.on("pageerror", lambda erreur: self.erreurs.append(str(erreur)))

    async def ouvrir(self, fichiers, moment=f"{gestes.JOUR}T10:20"):
        """Démarre Glacis à ce moment et relie le dossier. fichiers : {chemin: octets}."""
        await self.page.goto(f"{url()}?t={moment}")
        await self.page.click("#btnStart")
        await self.page.wait_for_timeout(400)
        await self.page.evaluate(
            POSER, {chemin: base64.b64encode(octets).decode() for chemin, octets in fichiers.items()}
        )
        await self.page.wait_for_timeout(800)

    async def fichiers(self, attente=600):
        """Tous les fichiers du dossier : {chemin: octets}. attente : ce qui s'écrit un instant après le geste."""
        await self.page.wait_for_timeout(attente)
        lus = await self.page.evaluate(LIRE)
        return {chemin: base64.b64decode(contenu) for chemin, contenu in lus.items()}

    async def lieux(self, prenom=TEMOIN, attente=600):
        """Les lieux déclarés où le prénom est écrit : {lieu: nombre} ; un lieu inconnu est une faute."""
        fichiers = await self.fichiers(attente)
        for chemin, octets in fichiers.items():
            verifier(texte_de(chemin, octets) is not None, f"fichier que l'essai ne sait pas lire : {chemin}")
        declares, autres = traces(fichiers, prenom)
        for lieu in set(autres) - self.inconnus:
            self.inconnus.add(lieu)
            verifier(False, f"« {prenom} » est écrit dans un lieu non déclaré : {lieu} (tests/lieux_des_prenoms.py)")
        for lieu in faux_textes(fichiers, prenom) - self.inconnus:
            self.inconnus.add(lieu)
            verifier(
                False, f"« {prenom} » est écrit seul, ce n'est pas un texte libre : {lieu} (tests/lieux_des_prenoms.py)"
            )
        self.releves.update(declares)
        return declares


def restes(lieux, *natures):
    """Les lieux de ces natures (toutes, si aucune n'est donnée), rangés."""
    return sorted(lieu for lieu in lieux if not natures or nature(lieu) in natures)


async def noms_a_part(classe):
    """Les noms que Glacis donne à l'élève témoin quand une autre prend son prénom : « Zoélie (jusqu'au 09/11/2026) »."""
    connus = (
        "(() => { const { anciens = [], oublies = [] } = Store.get('eleves'); return [...anciens, ...oublies]; })()"
    )
    return [nom for nom in await classe.page.evaluate(connus) if nom.startswith(f"{TEMOIN} (")]


async def rien_ne_change_chez_les_autres(classe, avant, titre):
    """Compare le dossier à ce qu'il était (« avant ») : hors de l'élève témoin, rien n'a disparu ni n'est apparu."""
    siens = [TEMOIN, NOUVEAU_PRENOM, *await noms_a_part(classe)]
    disparues, apparues = changes_chez_les_autres(avant, await classe.fichiers(), siens)
    for quoi, lignes in (("disparu", disparues), ("apparu", apparues)):
        extrait = " ; ".join(ligne[:160] for ligne in lignes[:3])
        verifier(not lignes, f"{titre} touche aux autres : {len(lignes)} {quoi}, {extrait}")


async def vivre_la_classe(classe):
    """Tous les gestes où un prénom s'écrit ; relit le dossier à mi-parcours (des groupes, un tirage se refont) et à la fin."""
    page = classe.page
    await gestes.confirmer(page)  # « Glacis ne garde plus de motif médical » : le dossier portait un ancien motif
    await gestes.tirer_et_grouper(page)
    await gestes.donner_un_metier(page)
    await gestes.chronometrer_une_lecture(page)
    await gestes.noter_les_resultats(page)
    await gestes.placer_dans_la_classe(page)
    verifier(await gestes.enregistrer_une_seance(page), "un problème de rituels cite un élève de la classe")
    await classe.lieux()
    await gestes.ouvrir(page, "Tirage.ouvrir('groupes')")
    await gestes.regler_les_groupes(page)
    await gestes.ranger_les_prenoms(page)
    await gestes.compter_la_cantine(page)
    await gestes.faire_l_appel(page)
    await gestes.ecrire_le_bilan(page)
    await gestes.regler_dans_la_liste(page)
    await page.evaluate("EdtXlsx.exporter()")
    await page.evaluate("Sauvegarde.faire()")
    await classe.lieux()


async def prenom_corrige(classe, manques):
    """Le prénom change : tout ce que Glacis écrit lui-même suit, sans rien perdre ; les textes libres, non."""
    avant, dossier = await classe.lieux(), await classe.fichiers()
    await gestes.renommer(classe.page, NOUVEAU_PRENOM)
    apres, suivis = await classe.lieux(attente=2800), await classe.lieux(NOUVEAU_PRENOM)
    # une sauvegarde est une copie du passé : elle garde le prénom d'alors
    manques["prénom corrigé, l'ancien reste"] = [lieu for lieu in restes(apres) if not est_une_copie(lieu)]
    perdus = [lieu for lieu in restes(avant, REGLAGE, HISTORIQUE) if suivis[lieu] + apres[lieu] < avant[lieu]]
    verifier(not perdus, f"changer le prénom perd des données : {perdus}")
    await rien_ne_change_chez_les_autres(classe, dossier, "changer le prénom")


async def partie_puis_effacee(classe, manques):
    """L'élève part : les réglages des jours à venir l'oublient. On l'efface : plus rien ne la nomme."""
    dossier = await classe.fichiers()
    await gestes.retirer(classe.page, "2026-11-09")
    manques["partie, encore dans les réglages"] = restes(await classe.lieux(attente=2800), REGLAGE)
    await rien_ne_change_chez_les_autres(classe, dossier, "retirer l'élève")
    await gestes.ouvrir_la_liste(classe.page)
    fenetre = await gestes.effacer(classe.page)
    verifier(
        "C'est fait" in fenetre and "partira vers le" in fenetre, f"la fenêtre, une fois effacée : {fenetre[:300]}"
    )
    await rien_ne_change_chez_les_autres(classe, dossier, "effacer l'élève")
    fenetre = await gestes.effacer_les_copies(classe.page)
    verifier("C'est fait" in fenetre and "Aucune sauvegarde" in fenetre, f"la fenêtre, sans copies : {fenetre[:300]}")
    lieux = await classe.lieux(attente=2800)
    manques["effacée, encore écrite"] = restes(lieux)
    verifier(
        not restes(lieux, REGLAGE, HISTORIQUE), f"effacée, mais encore désignée : {restes(lieux, REGLAGE, HISTORIQUE)}"
    )
    trouves = await classe.page.evaluate(f"chercherDansLesTextes('{TEMOIN}', {{ prenomSeul: true }})")
    # un document (Word, Excel, rapport) compte ici pour un, et la fenêtre en montre chaque passage : seules les données se comparent
    montres = [texte for texte in trouves["textes"] if not re.search("Word|Excel|Rapport", texte["lieu"])]
    ecrits = sum(nombre for lieu, nombre in lieux.items() if re.match(r"\S+\.json |Applis/", lieu))
    verifier(ecrits and len(montres) >= ecrits, f"tout n'est pas montré : {len(montres)} textes sur {ecrits}")
    passages = [" ".join((texte["avant"] + texte["mot"] + texte["apres"]).split()) for texte in trouves["textes"]]
    caches = [passage for passage in passages if passage not in fenetre]
    verifier(not caches, f"la fenêtre ne montre pas tout : {len(caches)}, {caches[:2]}")
    verifier(not trouves["aPart"], f"des copies abîmées restent : {trouves['aPart']}")


async def laissee_de_cote_puis_effacee(classe, _):
    """La liste a perdu son prénom, pas les autres données (une ancienne version de Glacis) : « Laisser de côté » les garde,
    et elles s'effacent encore, repliées sous la liste."""
    page = classe.page
    await gestes.laisser_de_cote(page)
    verifier(await classe.lieux(), "laissée de côté, ses données restent")
    await gestes.ouvrir_la_liste(page)
    await page.click("#prenomsLaissesDeCote summary")
    await gestes.effacer(page, f'[data-prenom-sans-eleve="{TEMOIN}"] [data-effacer-les-donnees]')
    lieux = await classe.lieux(attente=2800)
    verifier(
        not restes(lieux, REGLAGE, HISTORIQUE), f"laissée de côté puis effacée : {restes(lieux, REGLAGE, HISTORIQUE)}"
    )


async def homonyme(classe, manques):
    """Une nouvelle élève porte le prénom d'une ancienne : elle ne reçoit rien d'elle."""
    page, dossier = classe.page, await classe.fichiers()
    await gestes.retirer(page, "2026-11-09")
    avant = await page.evaluate("eleves()")
    await gestes.renommer(page, TEMOIN, ancien="Bruno")
    verifier(await page.evaluate("eleves()") == avant, "donner à un élève le prénom d'une ancienne est refusé")
    manques["homonyme d'une ancienne, reçoit"] = await ce_que_recoit_une_nouvelle(classe)
    avant = await page.evaluate("eleves()")
    await gestes.ajouter(page, TEMOIN.lower())
    verifier(await page.evaluate("eleves()") == avant or TEMOIN not in avant, "deux élèves du même prénom : refusé")
    await rien_ne_change_chez_les_autres(classe, dossier, "ajouter une élève du même prénom")


async def ce_que_recoit_une_nouvelle(classe):
    """Ajoute une élève du prénom témoin (« Non, un nouvel élève ») ; rend ce qui, d'une autre, est maintenant à elle."""
    avant = await classe.lieux()
    await gestes.ajouter(classe.page, TEMOIN)
    verifier(await classe.page.evaluate(f"eleves().includes('{TEMOIN}')"), "la nouvelle élève est dans la classe")
    ensemble, a_part = await classe.lieux(), await noms_a_part(classe)
    verifier(len(a_part) == 1, f"l'ancienne a un nom à part, un seul : {a_part}")
    les_siens = await classe.lieux(a_part[0]) if a_part else {}
    perdus = [lieu for lieu in restes(avant, HISTORIQUE) if les_siens[lieu] < avant[lieu]]
    verifier(not perdus, f"l'ancienne a perdu des données : {perdus}")
    a_elle = {"reglages/eleves.json › .liste[]", "reglages/eleves.json › .dates.{prénom}"}
    recus = [lieu for lieu in restes(ensemble, REGLAGE, HISTORIQUE) if ensemble[lieu] > les_siens[lieu]]
    return [lieu for lieu in recus if lieu not in a_elle]


async def retour(classe, manques):
    """Partie le 2 octobre, revenue le 10 novembre : elle retrouve tout, et son absence de l'école reste connue."""
    avant, dossier = await classe.lieux(), await classe.fichiers()
    await gestes.retirer(classe.page, "2026-10-02")
    await gestes.reintegrer(classe.page)
    apres = await classe.lieux()
    perdus = [lieu for lieu in restes(avant, REGLAGE, HISTORIQUE) if apres[lieu] < avant[lieu]]
    dates = await classe.page.evaluate(f"JSON.stringify(Store.get('eleves').dates['{TEMOIN}'])")
    if "2026-10-02" not in dates:
        perdus.append("les dates de son absence de l'école")
    manques["revenue, a perdu"] = perdus
    await rien_ne_change_chez_les_autres(classe, dossier, "retirer puis reprendre l'élève")


async def nouvelle_annee(classe, manques):
    """La liste est remplacée à la rentrée : les réglages oublient l'ancienne classe, et une nouvelle élève du même prénom
    commence sans rien."""
    await gestes.coller_une_nouvelle_liste(classe.page, ["Adam", "Basile", "Iris", "Céleste", "Sacha"])
    manques["nouvelle année, l'ancienne classe reste"] = restes(await classe.lieux(), REGLAGE)
    manques["nouvelle année, une homonyme reçoit"] = await ce_que_recoit_une_nouvelle(classe)


def sans_l_eleve_temoin(octets):
    """La liste des élèves, comme si elle n'avait jamais porté l'élève témoin."""
    liste = json.loads(octets)
    for champ, valeur in liste.items():
        if isinstance(valeur, list):
            liste[champ] = [prenom for prenom in valeur if prenom != TEMOIN]
        elif isinstance(valeur, dict):
            liste[champ] = {prenom: contenu for prenom, contenu in valeur.items() if prenom != TEMOIN}
    return json.dumps(liste, ensure_ascii=False).encode("utf-8")


def comparer_aux_manques(trouves, abaisser):
    """Compare ce qui manque à la liste connue : un manque nouveau est une faute ; un manque réparé quitte la liste."""
    (SORTIES / MANQUES.name).write_text(
        json.dumps(
            {situation: par_fichier(lieux) for situation, lieux in trouves.items()}, ensure_ascii=False, indent=2
        ),
        encoding="utf-8",
    )
    liste, nouveaux, repares = json.loads(MANQUES.read_text(encoding="utf-8")), [], []
    for situation, lieux in trouves.items():
        connus = en_lieux(liste["manques"].get(situation, {}))
        nouveaux += [f"{situation} : {lieu}" for lieu in sorted(set(lieux) - connus)]
        repares += [f"{situation} : {lieu}" for lieu in sorted(connus - set(lieux))]
        liste["manques"][situation] = par_fichier(connus & set(lieux))
        print(f"{situation} : {len(lieux)}")
    for manque in nouveaux:
        verifier(False, f"manque nouveau, {manque}")
    # un manque disparu en même temps qu'un autre paraît est peut-être le même, déplacé : d'abord corriger
    conseil = "corriger d'abord les manques nouveaux" if nouveaux else "python3 tests/eleve_temoin.py --abaisser"
    verifier(abaisser or not repares, f"ne manque plus : {repares} ; {conseil}")
    if abaisser and not nouveaux:
        MANQUES.write_text(json.dumps(liste, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


async def main():
    """Fait vivre la classe, puis joue chaque situation sur une copie de son dossier, plusieurs à la fois."""
    programme = lire_le_programme()
    if "--champs" in sys.argv:
        return retenir_les_champs(programme)
    verifier_le_classement(programme)
    verifier_les_champs(programme)
    for defaut in defauts_de_la_comparaison():
        verifier(False, f"la comparaison des autres élèves se trompe : {defaut}")
    manques, releves, inconnus, erreurs = {}, set(), set(), []
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])

        async def jouer(situation, fichiers, **options):
            """Une page et un dossier neufs pour cette situation ; rend les fichiers du dossier à la fin."""
            contexte = await navigateur.new_context(viewport={"width": 1366, "height": 860}, accept_downloads=True)
            page = await contexte.new_page()
            if not carte.DOSSIER:  # sinon tests/commun.py l'a déjà fait
                await carte.suivre(page)
            classe = Classe(page, releves, inconnus)
            await classe.ouvrir(fichiers, **options)
            await situation(classe, manques) if situation is not vivre_la_classe else await situation(classe)
            lus = await classe.fichiers()
            erreurs.extend(classe.erreurs)
            for cle in await page.evaluate(CLES_PAS_RANGEES):
                verifier(False, f"clé du navigateur pas rangée dans coeur/cles-du-navigateur.js : {cle}")
            await page.close()
            await contexte.close()
            return lus

        depart = {chemin: texte.encode("utf-8") for chemin, texte in classe_temoin().items()}
        vecue = await jouer(vivre_la_classe, depart)
        perdue = {**vecue, LISTE: sans_l_eleve_temoin(vecue[LISTE])}
        await asyncio.gather(
            *(jouer(situation, vecue) for situation in (prenom_corrige, partie_puis_effacee, homonyme, retour)),
            jouer(laissee_de_cote_puis_effacee, perdue),
            jouer(nouvelle_annee, vecue, moment=f"{RENTREE}T10:20"),
        )
        await navigateur.close()
    for lieu in sorted(tous_les_lieux() - releves):
        verifier(False, f"lieu déclaré que l'essai n'écrit pas : {lieu} (un geste manque, ou le lieu n'existe plus)")
    verifier(carte.bornes(), "page construite avant la dernière modification de src/ : python3 build/construire.py")
    manques["écritures d'un prénom qu'aucun geste ne joue"] = ecritures_jamais_jouees(programme)
    comparer_aux_manques(manques, "--abaisser" in sys.argv)
    print("erreurs:", erreurs or "aucune")


if __name__ == "__main__":
    asyncio.run(main())
