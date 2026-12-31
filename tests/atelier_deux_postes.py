"""Atelier › Fiches › « Mes fiches » ouvert ici, pendant que l'autre poste enregistre, change ou supprime des fiches :
supprimer, renommer, ranger, dupliquer et ouvrir visent la fiche dont on voit la carte, jamais celle qui a pris son rang. Si
elle n'existe plus, rien ne change, un message le dit et la liste se met à jour. Une fiche changée là-bas ne se supprime pas
d'ici sans avoir été revue ; une fiche sans identifiant, ou deux qui ont le même, se reconnaissent à leur contenu.
« Enregistrer » une fiche ouverte ici et complétée là-bas garde les deux versions, une seule fois, même quand les deux postes
enregistrent dans la même minute, ou quand le brouillon ne sait plus d'où il vient."""

import asyncio

from playwright.async_api import async_playwright

from commun import jusqua, lancer, verifier
from deux_fenetres import (
    attendre_l_enregistrement,
    fermer_les_messages,
    ouvrir_les_deux_fenetres,
    relire_ici,
    verifier_le_message,
)

ERREURS = []
FICHE = "(id, nom, plus = {}) => ({...(id && {id}), nom, format: 'a5', pages: [{elements: []}], ...plus})"
AJOUTER_TROIS = "fiches => { fiches.unshift(fiche('f3', 'Trois')); }"
NOMS = "Store.get('atelier').fiches.map(({nom}) => nom)"
AJOUTER_UNE_PAGE = "#atelierPageAjouter"
LIRE_LA_QUESTION = 800  # ms : le temps que « Supprimer » laisse pour lire sa question
A_ENREGISTRER = "modifiée, à enregistrer"
LISTE = ".atelierFichesFenetre #atelierFichesListe"


def carte(nom):
    """La carte d'une fiche dans « Mes fiches », d'après le nom que montre son champ."""
    return f'{LISTE} .atelierCarte:has(input[value="{nom}"])'


async def ecrire_les_fiches(page, changement):
    """Ce poste relit le dossier, change « Mes fiches » (« fiches », avec « fiche(id, nom) » pour en faire une) et enregistre."""
    await page.evaluate(
        f"""async () => {{ const fiche = {FICHE};
          await Store.relireModifiees();
          const donnees = structuredClone(Store.get('atelier'));
          ({changement})(donnees.fiches);
          Store.set('atelier', donnees); await Store.vider(); }}"""
    )


async def ouvrir_mes_fiches(ici, depart="[fiche('f1', 'Une'), fiche('f2', 'Deux')]"):
    """Les fiches de départ dans le dossier, et la fenêtre « Mes fiches » ouverte ici."""
    await ici.keyboard.press("Escape")
    await ecrire_les_fiches(ici, f"fiches => {{ fiches.splice(0, fiches.length, ...{depart}); }}")
    await ici.evaluate("document.querySelector('#vueAtelier').classList.contains('hidden') && afficherVue('atelier')")
    await ici.wait_for_timeout(400)
    await fermer_les_messages(ici)
    await ici.click("#atelierFiches")
    await ici.wait_for_selector(f"{LISTE} .atelierCarte")


async def changer_labas(ici, labas, changement):
    """L'autre poste change « Mes fiches », puis ce poste le relit, la fenêtre restée ouverte."""
    await ecrire_les_fiches(labas, changement)
    await relire_ici(ici)


async def fiches_d_ici(ici):
    """Les noms des fiches enregistrées, dans leur ordre."""
    await attendre_l_enregistrement(ici)
    return await ici.evaluate(NOMS)


async def supprimer(ici, nom):
    """Les deux clics de « Supprimer », le second une fois la question lue ; rend cette question."""
    bouton = ici.locator(carte(nom)).locator("[data-supprimer-fiche]")
    await bouton.click()
    question = await bouton.inner_text()
    await ici.wait_for_timeout(LIRE_LA_QUESTION)
    await bouton.click()
    return question


async def verifier_le_double_clic(ici, labas):
    """Un double-clic, un clic répété ou la touche Entrée tenue posent la question de « Supprimer » : ils n'y répondent pas."""
    await ouvrir_mes_fiches(ici)
    bouton = ici.locator(carte("Deux")).locator("[data-supprimer-fiche]")
    await bouton.dblclick()
    verifier(await fiches_d_ici(ici) == ["Une", "Deux"], "un double-clic sur « Supprimer » a supprimé la fiche")
    verifier("pour de bon" in await bouton.inner_text(), f"la question reste posée : {await bouton.inner_text()}")
    # un second clic du système, compté comme double même s'il est lent
    await ici.wait_for_timeout(LIRE_LA_QUESTION)
    await bouton.evaluate("bouton => bouton.dispatchEvent(new MouseEvent('click', {bubbles: true, detail: 2}))")
    await bouton.focus()
    for _ in range(12):
        await ici.keyboard.down("Enter")
        await ici.wait_for_timeout(90)
    await ici.keyboard.up("Enter")
    verifier(await fiches_d_ici(ici) == ["Une", "Deux"], "Entrée tenue sur « Supprimer » a supprimé la fiche")
    await ici.wait_for_timeout(LIRE_LA_QUESTION)
    await bouton.click()
    verifier(await fiches_d_ici(ici) == ["Une"], "la question lue, un clic supprime")
    print("supprimer : un double-clic pose la question, il n'y répond pas")


async def verifier_supprimer(ici, labas):
    """Une fiche ajoutée en tête là-bas décale les rangs : « Supprimer » retire celle de la carte, et la question la nomme."""
    await ouvrir_mes_fiches(ici)
    await changer_labas(ici, labas, AJOUTER_TROIS)
    question = await supprimer(ici, "Deux")
    noms = await fiches_d_ici(ici)
    verifier(noms == ["Trois", "Une"], f"« Supprimer » a supprimé une autre fiche : {noms}")
    verifier("Deux" in question, f"la question ne nomme pas la fiche : {question}")
    montrees = await ici.evaluate(f"[...document.querySelectorAll('{LISTE} [data-nom]')].map(champ => champ.value)")
    verifier(sorted(montrees) == ["Trois", "Une"], f"la liste ne montre pas les fiches qui restent : {montrees}")
    print("supprimer : la fiche de la carte, nommée dans la question")


async def verifier_l_icone_aimantee(ici, labas):
    """Une consigne et son icône posées à la main, enregistrées, puis la fiche rouverte : l'icône suit encore sa consigne, et
    la fiche ne se dit pas « modifiée »."""
    await ouvrir_mes_fiches(ici)
    await ici.locator(carte("Une")).locator("[data-ouvrir-fiche]").click()
    await ici.wait_for_timeout(300)
    for tuile in ('#atelierBoiteZone [data-type-element="consigne"]', "#atelierIconesZone [data-icone-choisie]"):
        await ici.locator(tuile).first.click()
        await ici.wait_for_timeout(200)
        await ici.keyboard.press("Escape")
        await ici.evaluate("Atelier.choisir(Atelier.P().elements[0].id)")
    suivie = """(() => { const [consigne, icone] = ['consigne', 'icone'].map(sorte => Atelier.P().elements.find(({type}) => type === sorte));
      return !!icone && icone.attache === consigne.id })()"""
    verifier(await ici.evaluate(suivie), "l'icône posée s'aimante à la consigne choisie")
    await ici.click("#atelierEnregistrer")
    await attendre_l_enregistrement(ici)
    await ici.click("#atelierFiches")
    await ici.locator(carte("Une")).locator("[data-ouvrir-fiche]").click()
    await ici.wait_for_timeout(300)
    verifier(await ici.evaluate(suivie), "la fiche rouverte, l'icône ne suit plus sa consigne")
    etat = await ici.locator("#atelierEtatTexte").inner_text()
    verifier(etat == "enregistrée", f"rouverte sans rien changer, la fiche se dit « {etat} »")
    print("icône aimantée : elle suit sa consigne, la fiche rouverte aussi")


async def verifier_nom_et_rangement(ici, labas):
    """Le nom, le niveau et le domaine changés sur une carte vont à sa fiche ; renommée ici, elle se supprime ensuite."""
    await ouvrir_mes_fiches(ici)
    await changer_labas(ici, labas, AJOUTER_TROIS)
    await ici.locator(carte("Une")).locator("[data-nom]").fill("Une bis")
    await ici.keyboard.press("Tab")
    await ici.locator(carte("Deux")).locator("[data-rangement-niveau]").select_option("CE1")
    await attendre_l_enregistrement(ici)
    await ecrire_les_fiches(labas, "fiches => { fiches.unshift(fiche('f4', 'Quatre')); }")
    await relire_ici(ici)
    await ici.locator(carte("Deux")).locator("[data-rangement-domaine]").select_option("ma")
    await attendre_l_enregistrement(ici)
    fiches = await ici.evaluate(
        "Store.get('atelier').fiches.map(({nom, niveau, domaine}) => [nom, niveau, domaine].filter(Boolean).join(' '))"
    )
    verifier(
        fiches == ["Quatre", "Trois", "Une bis", "Deux CE1 ma"],
        f"nom ou rangement allé à une autre fiche : {fiches}",
    )
    await ici.locator(carte("Trois")).locator("[data-nom]").fill("Trois bis")
    # la carte garde son nom d'avant dans le document (attribut) : on la retrouve par lui
    await supprimer(ici, "Trois")
    noms = await fiches_d_ici(ici)
    verifier(noms == ["Quatre", "Une bis", "Deux"], f"une fiche renommée ici ne se supprime plus : {noms}")
    print("nom, niveau et domaine : dans la fiche de la carte")


async def verifier_dupliquer_et_ouvrir(ici, labas):
    """« Dupliquer » et « Ouvrir » : la fiche de la carte."""
    await ouvrir_mes_fiches(ici)
    await changer_labas(ici, labas, AJOUTER_TROIS)
    await ici.locator(carte("Deux")).locator("[data-dupliquer-fiche]").click()
    noms = await fiches_d_ici(ici)
    verifier(noms == ["Trois", "Une", "Deux", "Deux (copie)"], f"« Dupliquer » a copié une autre fiche : {noms}")
    await changer_labas(ici, labas, "fiches => { fiches.unshift(fiche('f4', 'Quatre')); }")
    await ici.locator(carte("Deux")).locator("[data-ouvrir-fiche]").click()
    await ici.wait_for_timeout(400)
    ouverte = await ici.evaluate("Atelier.etat().doc.nom")
    verifier(ouverte == "Deux", f"« Ouvrir » a ouvert une autre fiche : {ouverte}")
    print("dupliquer et ouvrir : la fiche de la carte")


async def verifier_la_fiche_disparue(ici, labas):
    """« Deux » est supprimée là-bas : aucun bouton de sa carte ne touche une autre fiche, l'écran le dit et se met à jour."""
    gestes = {
        "supprimer": lambda la_carte: la_carte.locator("[data-supprimer-fiche]").click(),
        "dupliquer": lambda la_carte: la_carte.locator("[data-dupliquer-fiche]").click(),
        "ouvrir": lambda la_carte: la_carte.locator("[data-ouvrir-fiche]").click(),
        "niveau": lambda la_carte: la_carte.locator("[data-rangement-niveau]").select_option("CE1"),
        "domaine": lambda la_carte: la_carte.locator("[data-rangement-domaine]").select_option("ma"),
        "nom": lambda la_carte: renommer(ici, la_carte),
    }
    for nom, geste in gestes.items():
        await ouvrir_mes_fiches(ici, "[fiche('f1', 'Une'), fiche('f2', 'Deux'), fiche('f3', 'Trois')]")
        await changer_labas(ici, labas, "fiches => { fiches.splice(1, 1); }")
        await fermer_les_messages(ici)
        await geste(ici.locator(carte("Deux")))
        await attendre_l_enregistrement(ici)
        fiches = await ici.evaluate(
            "Store.get('atelier').fiches.map(({nom, niveau, domaine}) => [nom, niveau, domaine].filter(Boolean).join(' '))"
        )
        verifier(fiches == ["Une", "Trois"], f"{nom} une fiche supprimée là-bas en a changé une autre : {fiches}")
        await verifier_le_message(ici, "n'est plus dans", f"{nom} une fiche supprimée là-bas")
        verifier(await ici.locator(carte("Deux")).count() == 0, f"{nom} : la carte de la fiche supprimée reste")
        verifier(await ici.locator(carte("Une")).count() == 1, f"{nom} : la fenêtre « Mes fiches » s'est fermée")
    print("fiche supprimée là-bas : aucun geste n'en touche une autre, et la liste se met à jour")


async def renommer(ici, la_carte):
    """Un nouveau nom dans la carte, puis le champ quitté."""
    await la_carte.locator("[data-nom]").fill("Deux bis")
    await ici.keyboard.press("Tab")


async def verifier_la_fiche_changee(ici, labas):
    """« Deux » est complétée là-bas : elle ne se supprime pas d'ici sans que l'on ait vu ce changement."""
    await ouvrir_mes_fiches(ici)
    await ici.locator(carte("Deux")).locator("[data-supprimer-fiche]").click()
    await changer_labas(ici, labas, "fiches => { fiches[1].pages.push({elements: []}); }")
    await fermer_les_messages(ici)
    await ici.wait_for_timeout(LIRE_LA_QUESTION)
    await ici.locator(carte("Deux")).locator("[data-supprimer-fiche]").click()
    noms = await fiches_d_ici(ici)
    verifier(noms == ["Une", "Deux"], f"une fiche complétée là-bas est supprimée sans avoir été revue : {noms}")
    await verifier_le_message(ici, "vient de changer", "supprimer une fiche complétée là-bas")
    verifier("2 pages" in await ici.locator(carte("Deux")).inner_text(), "la carte ne montre pas la fiche complétée")
    await supprimer(ici, "Deux")
    noms = await fiches_d_ici(ici)
    verifier(noms == ["Une"], f"revue, la fiche ne se supprime pas : {noms}")
    print("fiche complétée là-bas : montrée d'abord, supprimée ensuite")


async def verifier_les_identifiants(ici, labas):
    """Une ancienne fiche sans identifiant, puis deux fiches qui ont le même : reconnues à leur contenu."""
    await ouvrir_mes_fiches(ici, "[fiche(null, 'Ancienne'), fiche(null, 'Autre ancienne')]")
    await changer_labas(ici, labas, AJOUTER_TROIS)
    await supprimer(ici, "Autre ancienne")
    noms = await fiches_d_ici(ici)
    verifier(noms == ["Trois", "Ancienne"], f"fiche sans identifiant : une autre a été supprimée : {noms}")

    await ouvrir_mes_fiches(ici, "[fiche('f1', 'Une'), fiche('f1', 'Sa jumelle')]")
    await changer_labas(ici, labas, AJOUTER_TROIS)
    await supprimer(ici, "Sa jumelle")
    noms = await fiches_d_ici(ici)
    verifier(noms == ["Trois", "Une"], f"deux fiches au même identifiant : la mauvaise a été supprimée : {noms}")
    print("identifiant absent ou en double : la fiche se reconnaît à son contenu")


async def ouvrir_la_fiche(ici, nom):
    """« Une » et « Deux » dans Mes fiches, et l'une d'elles ouverte dans l'Atelier d'ici."""
    await ouvrir_mes_fiches(ici)
    await ici.locator(carte(nom)).locator("[data-ouvrir-fiche]").click()
    await ici.wait_for_timeout(300)
    if await ici.locator(".fenetreDialogue [data-sans]").count():  # la fiche ouverte juste avant n'est pas enregistrée
        await ici.click(".fenetreDialogue [data-sans]")
        await ici.wait_for_timeout(300)


async def ajouter_une_page(ici):
    """La fiche ouverte ici est changée : une page de plus."""
    pages = await ici.evaluate("Atelier.etat().doc.pages.length")
    await ici.click(AJOUTER_UNE_PAGE)
    verifier(await ici.evaluate("Atelier.etat().doc.pages.length") == pages + 1, "la page ne s'ajoute pas (scénario)")


async def enregistrer(ici):
    """« Enregistrer » ; rend les fiches : nom, niveau, nombre de pages."""
    await fermer_les_messages(ici)
    await ici.click("#atelierEnregistrer")
    await attendre_l_enregistrement(ici)
    return await ici.evaluate(
        "Store.get('atelier').fiches.map(({nom, niveau, pages}) => [nom, niveau, pages.length].filter(Boolean).join(' '))"
    )


async def verifier_les_deux_versions(ici, labas):
    """La même fiche complétée des deux côtés : « Enregistrer » garde les deux, une seule fois, même après une fermeture."""
    await ouvrir_la_fiche(ici, "Une")
    await ajouter_une_page(ici)
    await changer_labas(ici, labas, "fiches => { fiches[0].pages.push({elements: []}, {elements: []}); }")
    avant = await ici.evaluate("Store.get('atelier').fiches[0].id")
    fiches = await enregistrer(ici)
    verifier(fiches == ["Une 2", "Une (autre poste) 3", "Deux 1"], f"les deux versions ne sont pas gardées : {fiches}")
    await verifier_le_message(ici, "« Une (autre poste) »", "les deux versions d'une fiche")
    identifiants = await ici.evaluate("Store.get('atelier').fiches.map(({id}) => id)")
    verifier(identifiants[0] == avant, "la version d'ici a changé d'identifiant")
    verifier(len(set(identifiants)) == 3, f"deux fiches portent le même identifiant : {identifiants}")
    await ajouter_une_page(ici)
    fiches = await enregistrer(ici)
    verifier(fiches == ["Une 3", "Une (autre poste) 3", "Deux 1"], f"un second « Enregistrer » : {fiches}")
    print("Enregistrer : la version de l'autre poste reste à côté de celle d'ici, une seule fois")


async def verifier_ce_qui_se_reunit(ici, labas):
    """Un seul côté a changé la fiche, ou les deux de la même façon : aucun double."""
    await ouvrir_la_fiche(ici, "Une")
    await ajouter_une_page(ici)
    await changer_labas(ici, labas, "fiches => { fiches[0].niveau = 'CE1'; fiches[0].nom = 'Une rangée'; }")
    fiches = await enregistrer(ici)
    verifier(fiches == ["Une rangée CE1 2", "Deux 1"], f"nom et niveau changés là-bas, page ajoutée ici : {fiches}")

    await ouvrir_la_fiche(ici, "Une")
    await ici.fill("#atelierNomFiche", "Une d'ici")
    await ici.keyboard.press("Tab")
    await changer_labas(
        ici, labas, "fiches => { fiches[0].nom = 'Une de là-bas'; fiches[0].pages.push({elements: []}); }"
    )
    fiches = await enregistrer(ici)
    verifier(fiches == ["Une d'ici 2", "Deux 1"], f"renommée ici, complétée là-bas : {fiches}")
    verifier(
        await ici.evaluate("Atelier.etat().doc.pages.length") == 2, "la fiche affichée n'est pas la dernière version"
    )

    await ouvrir_la_fiche(ici, "Une")
    await ajouter_une_page(ici)
    await changer_labas(ici, labas, "fiches => { fiches[0].pages.push({elements: []}); }")
    fiches = await enregistrer(ici)
    verifier(fiches == ["Une 2", "Deux 1"], f"le même changement des deux côtés donne un double : {fiches}")
    print("Enregistrer : ce qui n'a changé que d'un côté se réunit, sans double")


async def verifier_la_fiche_ouverte_supprimee(ici, labas):
    """La fiche ouverte ici est supprimée là-bas : « Enregistrer » la remet, et le dit."""
    await ouvrir_la_fiche(ici, "Une")
    await ajouter_une_page(ici)
    await changer_labas(ici, labas, "fiches => { fiches.splice(0, 1); }")
    fiches = await enregistrer(ici)
    verifier(fiches == ["Une 2", "Deux 1"], f"la fiche ouverte, supprimée là-bas, n'est pas remise : {fiches}")
    await verifier_le_message(ici, "elle y est de nouveau", "enregistrer une fiche supprimée là-bas")
    print("Enregistrer : une fiche supprimée là-bas revient, et l'écran le dit")


async def verifier_la_meme_minute(ici, labas):
    """L'autre poste a enregistré la même fiche, et ce poste ne l'a pas encore relue : celle d'ici n'entre pas dans le
    dossier. L'écran la dit « à enregistrer », et « Enregistrer » garde les deux versions. Une autre fiche : les deux
    entrent."""
    await ouvrir_la_fiche(ici, "Une")
    await ajouter_une_page(ici)
    await ecrire_les_fiches(labas, "fiches => { fiches[0].pages.push({elements: []}, {elements: []}); }")
    await enregistrer(ici)
    verifier(await etat_affiche(ici) == A_ENREGISTRER, "la fiche restée hors du dossier est dite « enregistrée »")
    fiches = await enregistrer(ici)
    verifier(fiches == ["Une 2", "Une (autre poste) 3", "Deux 1"], f"même minute, second « Enregistrer » : {fiches}")
    fiches = await enregistrer(ici)
    verifier(fiches == ["Une 2", "Une (autre poste) 3", "Deux 1"], f"même minute, troisième « Enregistrer » : {fiches}")

    # là-bas, une autre fiche a changé : les deux fiches sont réunies, rien n'est à refaire
    await ouvrir_la_fiche(ici, "Une")
    await ajouter_une_page(ici)
    await ecrire_les_fiches(labas, "fiches => { fiches[1].niveau = 'CE1'; }")
    fiches = await enregistrer(ici)
    verifier(fiches == ["Une 2", "Deux CE1 1"], f"même minute, une autre fiche changée là-bas : {fiches}")
    etat = await etat_affiche(ici)
    verifier(etat == "enregistrée", f"même minute, une autre fiche : celle d'ici est dite « {etat} »")
    print("même minute : la fiche restée hors du dossier est « à enregistrer », puis les deux versions sont gardées")


async def verifier_un_conflit_sur_une_autre_fiche(ici, labas):
    """Même minute, mais la fiche ouverte, un élément posé à la main, était déjà dans le dossier : elle reste « enregistrée »."""
    await ouvrir_la_fiche(ici, "Une")
    await ici.click('#atelierBoiteZone [data-type-element="consigne"]')
    await ici.keyboard.press("Escape")
    await enregistrer(ici)
    await ecrire_les_fiches(labas, "fiches => { fiches[1].niveau = 'CE1'; }")
    await ici.evaluate(
        """async () => { const donnees = structuredClone(Store.get('atelier')); donnees.fiches[1].nom = 'Deux bis';
          Store.set('atelier', donnees); await Store.vider(); }"""
    )
    await attendre_l_enregistrement(ici)
    noms = await ici.evaluate(NOMS)
    verifier(noms == ["Une", "Deux"], f"le conflit attendu n'a pas eu lieu (scénario) : {noms}")
    etat = await etat_affiche(ici)
    verifier(etat == "enregistrée", f"un conflit sur une autre fiche : celle d'ici est dite « {etat} »")
    print("même minute, une autre fiche en conflit : la fiche ouverte reste « enregistrée »")


async def verifier_la_fermeture_apres_un_conflit(ici, labas):
    """Glacis fermé dès que la fiche est restée hors du dossier : rouvert, il la dit encore « à enregistrer »."""
    await ouvrir_la_fiche(ici, "Une")
    await ajouter_une_page(ici)
    await ecrire_les_fiches(labas, "fiches => { fiches[0].pages.push({elements: []}, {elements: []}); }")
    await ici.click("#atelierEnregistrer")
    verifier(
        await jusqua(ici, f"document.querySelector('#atelierEtatTexte').textContent === '{A_ENREGISTRER}'", 4000),
        "la fiche restée hors du dossier est dite « enregistrée »",
    )
    await rouvrir_glacis(ici)
    verifier(
        await jusqua(ici, "Atelier.etat().doc.nom === 'Une' && Atelier.etat().doc.pages.length === 2", 4000),
        "la fiche d'ici n'est pas reprise",
    )
    etat = await etat_affiche(ici)
    verifier(etat == A_ENREGISTRER, f"Glacis fermé juste après un conflit, puis rouvert : la fiche est dite « {etat} »")
    print("même minute, puis Glacis fermé aussitôt : la fiche est encore « à enregistrer »")


async def etat_affiche(ici):
    """Ce que l'Atelier dit de la fiche ouverte, à côté de son nom."""
    return await ici.inner_text("#atelierEtatTexte")


async def rouvrir_glacis(ici):
    """Glacis fermé puis rouvert sur le même dossier, l'Atelier à l'écran avec son brouillon."""
    await ici.reload()
    await ici.click("#btnStart")
    await ici.evaluate("navigator.storage.getDirectory().then(dossier => Dossier.brancher(dossier))")
    await ici.evaluate("afficherVue('atelier')")


async def ouvrir_un_brouillon_sans_repere(ici, pages, identifiant="f1"):
    """Glacis rouvert sur le brouillon de « Une », tel qu'une très ancienne version l'aurait laissé : sans dire à quoi
    ressemblait la fiche à son dernier enregistrement."""
    await ouvrir_la_fiche(ici, "Une")
    await ici.wait_for_timeout(700)  # le brouillon de la fiche ouverte part d'abord
    await ici.evaluate(
        f"""async ([pages, identifiant]) => {{ const fiche = {FICHE};
          await DossierRetenu.set('atelier:brouillon', {{pageCourante: 0,
            doc: {{...fiche(identifiant, 'Une'), grille: true, pages: Array.from({{length: pages}}, () => ({{elements: []}}))}}}}); }}""",
        [pages, identifiant],
    )
    await rouvrir_glacis(ici)
    verifier(
        await jusqua(ici, f"Atelier.etat().doc.nom === 'Une' && Atelier.etat().doc.pages.length === {pages}", 4000),
        "le brouillon sans repère n'est pas repris",
    )


async def verifier_le_brouillon_sans_repere(ici, labas):
    """Un seul poste, un brouillon qui ne dit pas d'où il vient : dans le doute, rien ne se remplace en silence."""
    await ouvrir_un_brouillon_sans_repere(ici, 1)
    verifier(await etat_affiche(ici) == A_ENREGISTRER, "brouillon sans repère : l'écran le dit enregistré")
    fiches = await enregistrer(ici)
    verifier(fiches == ["Une 1", "Deux 1"], f"brouillon sans repère, pareil au dossier : {fiches}")

    await ouvrir_un_brouillon_sans_repere(ici, 3)
    for essai in ("premier", "second"):
        fiches = await enregistrer(ici)
        verifier(
            fiches == ["Une 3", "Une (autre version) 1", "Deux 1"],
            f"brouillon sans repère, autre que le dossier, {essai} « Enregistrer » : {fiches}",
        )
        messages = " | ".join(await ici.locator(".toast").all_inner_texts())
        verifier("autre poste" not in messages, f"brouillon sans repère : un autre poste est accusé : {messages}")

    await ouvrir_un_brouillon_sans_repere(ici, 2, None)
    verifier(await etat_affiche(ici) == "pas encore enregistrée", "brouillon jamais enregistré : mal annoncé")
    fiches = await enregistrer(ici)
    verifier(fiches == ["Une 2", "Une 1", "Deux 1"], f"brouillon jamais enregistré : {fiches}")
    print("brouillon sans repère : pareil au dossier, aucun double ; différent, les deux versions, une seule fois")


async def verifier_le_brouillon(ici, labas):
    """Glacis fermé ici avec une fiche changée et pas enregistrée ; elle est complétée là-bas ; Glacis rouvert ici."""
    await ouvrir_la_fiche(ici, "Une")
    await ajouter_une_page(ici)
    await ici.wait_for_timeout(700)  # le brouillon part dans le navigateur
    await ecrire_les_fiches(labas, "fiches => { fiches[0].pages.push({elements: []}, {elements: []}); }")
    await rouvrir_glacis(ici)
    verifier(
        await jusqua(ici, "Atelier.etat().doc.nom === 'Une' && Atelier.etat().doc.pages.length === 2", 4000),
        "le brouillon n'est pas repris",
    )
    fiches = await enregistrer(ici)
    verifier(
        fiches == ["Une 2", "Une (autre poste) 3", "Deux 1"], f"le repère n'a pas survécu à la fermeture : {fiches}"
    )
    print("brouillon : Glacis fermé puis rouvert, les deux versions sont encore gardées")


async def main():
    """Deux fenêtres sur le même dossier : « Mes fiches » ouvert ici, des fiches enregistrées là-bas."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        ici, labas = await ouvrir_les_deux_fenetres(navigateur, ERREURS)
        await ici.bring_to_front()
        for etape in (
            verifier_supprimer,
            verifier_le_double_clic,
            verifier_l_icone_aimantee,
            verifier_nom_et_rangement,
            verifier_dupliquer_et_ouvrir,
            verifier_la_fiche_disparue,
            verifier_la_fiche_changee,
            verifier_les_identifiants,
            verifier_les_deux_versions,
            verifier_ce_qui_se_reunit,
            verifier_la_fiche_ouverte_supprimee,
            verifier_la_meme_minute,
            verifier_un_conflit_sur_une_autre_fiche,
            verifier_la_fermeture_apres_un_conflit,
            verifier_le_brouillon,
            verifier_le_brouillon_sans_repere,
        ):
            await etape(ici, labas)
        await navigateur.close()
    print("erreurs:", "; ".join(ERREURS) if ERREURS else "aucune")


asyncio.run(main())
