"""Préparer › Le jour, et ce qui entoure l'emploi du temps, sur deux postes : la phrase tapée dans « Séance du jour » pendant
que l'autre poste change ce jour reste dans son activité (ou est rendue, si l'activité a été retirée là-bas) ; le clic, le
glisser et « Retirer » un document visent l'activité que l'on voit ; un emploi du temps changé là-bas pendant qu'on tape le
code n'est pas écrasé ; « Annuler » ne remet pas un état d'avant la reprise ; une fiche de préparation ne réécrit que ce que
l'on a changé ; l'Accueil caché n'est plus redessiné à chaque geste. Voir journee/activite-affichee.js et Preparer.plusTard."""

import asyncio

from playwright.async_api import async_playwright

from commun import jusqua, lancer, verifier
from deux_fenetres import (
    POESIE,
    appuyer_et_bouger,
    attendre_l_enregistrement,
    carte,
    centre_de,
    changer_labas,
    emploi_du_temps,
    fermer_les_messages,
    lacher_a,
    ouvrir_les_deux_fenetres,
    relire_ici,
    verifier_le_message,
)

ERREURS = []
VENDREDI = "new Date(2026, 10, 6)"
AJOUTER_POESIE = f"plan => [{POESIE}, ...plan]"
RETIRER_MATHS = "plan => plan.filter(({titre}) => titre !== 'Maths')"
SEANCES = (
    """planComplet(new Date(2026, 10, 6)).map(({titre, contenu, debut}) => contenu ? `${titre} : ${contenu}` : titre)"""
)


def ligne(titre):
    """La ligne d'une activité dans Le jour."""
    return f'#apresClassePreparation .ligneDePreparation:has(.creneauTitre:text-is("{titre}"))'


async def changer_le_jour_labas(labas, changement):
    """L'autre poste prépare le vendredi : « changement » reçoit les activités du jour et rend la nouvelle liste."""
    await labas.evaluate(
        f"""async () => {{ await Store.relireModifiees();
          CahierJournal.enregistrerPlan({VENDREDI}, ({changement})(structuredClone(planComplet({VENDREDI}))), true);
          await Store.vider(); }}"""
    )


async def repartir(ici, labas):
    """Le vendredi suit de nouveau l'emploi du temps, dans les deux fenêtres ; « Le jour » est rouvert ici."""
    await ici.evaluate("EdtGrille.fermer()")
    await labas.evaluate(
        """async () => { await Store.relireModifiees(); Store.set('cj', {jours: {}, imports: {}, bilans: {}});
          const depart = window.__edtDeDepart ??= structuredClone(Store.get('edt'));
          Store.set('edt', structuredClone(depart)); await Store.vider(); }"""
    )
    await relire_ici(ici)
    await ici.evaluate(f"Preparer.ouvrir('jour', {VENDREDI})")
    await ici.wait_for_selector(ligne("Maths"))
    await ici.wait_for_timeout(200)
    await fermer_les_messages(ici)


async def seances(page):
    """Les activités du vendredi, avec leur « Séance du jour »."""
    return await page.evaluate(SEANCES)


async def verifier_la_phrase_du_jour(ici, labas):
    """Une phrase commencée dans « Séance du jour » pendant que l'autre poste ajoute une activité ce jour-là."""
    await repartir(ici, labas)
    await ici.click(ligne("Maths") + " .journeeContenu")
    await ici.keyboard.type("Compter")
    await changer_le_jour_labas(labas, AJOUTER_POESIE)
    await relire_ici(ici)
    await ici.wait_for_timeout(400)
    await ici.keyboard.type(" par dix")
    verifier(
        await ici.evaluate("document.activeElement?.value") == "Compter par dix",
        "Le jour : la phrase commencée est coupée par la relecture",
    )
    await ici.keyboard.press("Tab")
    await ici.evaluate("document.activeElement?.blur()")
    await attendre_l_enregistrement(ici)
    lues = await seances(ici)
    verifier(
        lues == ["Poésie", "Rituels", "Lecture", "Récréation", "Maths : Compter par dix", "Anglais", "Sport"],
        f"Le jour : la phrase est partie dans une autre activité, ou l'ajout là-bas est perdu : {lues}",
    )
    verifier(
        await jusqua(
            ici,
            "[...document.querySelectorAll('#apresClassePreparation .creneauTitre')].some(titre => titre.textContent === 'Poésie')",
            3000,
        ),
        "Le jour ne montre pas l'activité ajoutée là-bas une fois la phrase finie",
    )
    print("Le jour : la phrase commencée s'enregistre dans son activité, puis l'écran suit")


async def verifier_la_phrase_rendue(ici, labas):
    """L'activité est retirée là-bas pendant qu'on écrit sa séance : la phrase est rendue, elle ne va nulle part ailleurs."""
    await repartir(ici, labas)
    await ici.click(ligne("Maths") + " .journeeContenu")
    await ici.keyboard.type("Compter par dix")
    await changer_le_jour_labas(labas, RETIRER_MATHS)
    await relire_ici(ici)
    # le champ se quitte parce qu'une autre fenêtre s'ouvre (joindre un site) : elle ne doit pas emporter le texte rendu
    await ici.locator(ligne("Lecture") + ' [data-ressource-joindre="site"]').evaluate("bouton => bouton.click()")
    await ici.wait_for_timeout(600)
    # Échap ferme cette fenêtre, pas le texte qu'elle cache
    await ici.keyboard.press("Escape")
    await verifier_le_texte_montre(ici, "Compter par dix", "Le jour, une activité retirée là-bas")
    lues = await seances(ici)
    verifier(
        lues == ["Rituels", "Lecture", "Récréation", "Anglais", "Sport"],
        f"Le jour : la phrase d'une activité retirée est partie ailleurs : {lues}",
    )
    print("Le jour : l'activité retirée là-bas, la phrase est rendue dans une fenêtre")


async def verifier_la_phrase_ecrite_deux_fois(ici, labas):
    """La séance de Maths écrite des deux côtés : celle d'ici est enregistrée, celle de l'autre poste est montrée."""
    await repartir(ici, labas)
    await ici.click(ligne("Maths") + " .journeeContenu")
    await ici.keyboard.type("Compter par dix")
    await changer_le_jour_labas(
        labas, "plan => plan.map(seance => seance.titre === 'Maths' ? {...seance, contenu: 'Les doubles'} : seance)"
    )
    await relire_ici(ici)
    await ici.keyboard.press("Tab")
    await verifier_le_texte_montre(ici, "Les doubles", "Le jour, la même séance écrite des deux côtés")
    verifier("Maths : Compter par dix" in await seances(ici), "Le jour : la phrase d'ici n'est pas enregistrée")
    # la phrase reprise ici, sans rien de neuf là-bas : aucune fenêtre
    await ici.click(ligne("Maths") + " .journeeContenu")
    await ici.keyboard.press("End")
    await ici.keyboard.type(", puis par cinq")
    await ici.keyboard.press("Tab")
    await ici.wait_for_timeout(600)
    verifier(await ici.locator(".fenetreDialogue").count() == 0, "Le jour : ma propre phrase est prise pour une autre")
    print("Le jour : la même séance écrite des deux côtés, aucune phrase ne disparaît en silence")


async def verifier_le_clic_et_le_glisser(ici, labas):
    """Le curseur est dans un champ : l'écran attend pour se redessiner. Le clic et le glisser visent quand même juste."""
    await repartir(ici, labas)
    await ici.click(ligne("Lecture") + " .journeeMateriel")
    await changer_le_jour_labas(labas, AJOUTER_POESIE)
    await relire_ici(ici)
    await ici.click(ligne("Maths") + " .creneauTitre")
    await ici.wait_for_selector("#panneauEdit #grilleTitre")
    await ici.wait_for_timeout(300)
    titre = await ici.input_value("#panneauEdit #grilleTitre")
    verifier(titre == "Maths", f"Le jour : le clic sur « Maths » ouvre « {titre} »")

    await repartir(ici, labas)
    x, y = await centre_de(ici, ligne("Maths") + " .heureDeLigne")
    await ici.mouse.move(x, y)
    await ici.mouse.down()
    # assez loin pour que le glisser commence : les places où lâcher apparaissent, et les lignes descendent
    await ici.mouse.move(x, y + 30, steps=4)
    await changer_le_jour_labas(labas, AJOUTER_POESIE)
    await relire_ici(ici)
    await ici.wait_for_timeout(300)
    vers = await ici.locator(ligne("Anglais") + " .creneauTitre").bounding_box()
    await ici.mouse.move(vers["x"] + 20, vers["y"] + vers["height"] / 2, steps=6)
    await ici.mouse.up()
    await attendre_l_enregistrement(ici)
    jour = await ici.evaluate(f"planComplet({VENDREDI}).map(({{titre, debut}}) => `${{titre}} ${{debut}}`)")
    verifier(
        jour
        == [
            "Poésie 08:00",
            "Rituels 08:30",
            "Lecture 09:00",
            "Récréation 10:00",
            "Anglais 10:15",
            "Maths 11:00",
            "Sport 13:30",
        ],
        f"Le jour : le glisser a échangé d'autres activités : {jour}",
    )
    print("Le jour : le clic ouvre, et le glisser échange, les activités que l'on voit")


async def verifier_les_documents_joints(ici, labas):
    """« Retirer » un site joint sur un écran en retard : celui de cette activité, jamais celui d'une autre."""
    await repartir(ici, labas)
    joindre = """plan => { for (const activite of plan) if (['Lecture', 'Récréation', 'Maths'].includes(activite.titre))
      activite.ressources = [{type: 'site', url: 'https://exemple.fr/' + activite.id, nom: activite.titre}]; return plan; }"""
    await changer_le_jour_labas(labas, joindre)
    await relire_ici(ici)
    await ici.evaluate("Preparer.rendre()")
    await ici.wait_for_selector(ligne("Maths") + " [data-ressource-enlever]")
    await ici.click(ligne("Lecture") + " .journeeMateriel")
    await changer_le_jour_labas(labas, AJOUTER_POESIE)
    await relire_ici(ici)
    await ici.click(ligne("Maths") + " [data-ressource-enlever]")
    await attendre_l_enregistrement(ici)
    joints = await ici.evaluate(
        f"planComplet({VENDREDI}).filter(({{ressources}}) => ressources).map(({{titre}}) => titre)"
    )
    verifier(joints == ["Lecture", "Récréation"], f"« Retirer » a retiré le document d'une autre activité : {joints}")
    print("documents joints : « Retirer » vise l'activité que l'on voit")


async def verifier_le_code_demande(ici, labas):
    """L'emploi du temps change là-bas pendant que le code est demandé ici : ce changement n'est pas écrasé."""
    await repartir(ici, labas)
    await ici.evaluate(
        "async () => { Store.set('prefs', {...Store.get('prefs'), codeHash: await Code.empreinte('1234')}); await Store.vider(); }"
    )
    await ici.evaluate("Preparer.ouvrir('type')")
    await ici.wait_for_timeout(300)
    prise = await appuyer_et_bouger(ici, carte("lundi", "Maths"))
    await lacher_a(ici, prise, "lundi", "10:15", "14:45")
    verifier(await jusqua(ici, "!!document.querySelector('.fenetreDialogue')", 3000), "le code n'est pas demandé")
    await changer_labas(labas, f"e => e.jours.lundi.unshift({POESIE})")
    await relire_ici(ici)
    await ici.keyboard.type("1234")
    await attendre_l_enregistrement(ici)
    lundi = await emploi_du_temps(ici, "lundi")
    verifier("Poésie 08:00-08:30" in lundi, f"changement fait là-bas pendant la saisie du code, écrasé : {lundi}")
    verifier("Maths 14:45-15:30" in lundi, f"le geste d'avant le code ne s'est pas fait : {lundi}")
    await verifier_la_garde_du_code(ici, labas)
    await ici.evaluate(
        "async () => { Store.set('prefs', {...Store.get('prefs'), codeHash: ''}); await Store.vider(); }"
    )
    print("code demandé : ce que l'autre poste a changé pendant ce temps n'est pas écrasé")


async def verifier_la_garde_du_code(ici, labas):
    """Un plan déjà calculé quand le code est demandé (copie d'un jour vers d'autres) : périmé, il ne s'écrit pas."""
    await ici.evaluate("Code.verrouiller()")
    await ici.evaluate(
        """() => { const mardi = structuredClone(Store.get('edt').jours.mardi); mardi[0].titre = 'Accueil';
          EdtGrille.colonnes.find(({cle}) => cle === 'mardi').ecrire(mardi, 'essai'); }"""
    )
    verifier(await jusqua(ici, "!!document.querySelector('.fenetreDialogue')", 3000), "le code n'est pas redemandé")
    await changer_labas(labas, f"e => e.jours.mardi.unshift({POESIE})")
    await relire_ici(ici)
    await ici.keyboard.type("1234")
    await attendre_l_enregistrement(ici)
    mardi = await emploi_du_temps(ici, "mardi")
    verifier(mardi[:2] == ["Poésie 08:00-08:30", "Rituels 08:30-09:00"], f"plan périmé écrit après le code : {mardi}")
    await verifier_le_message(ici, "a changé", "plan périmé après le code")


async def verifier_ce_qui_s_annule_encore(ici, labas):
    """L'autre poste change le vendredi : le geste fait ici le vendredi ne s'annule plus, celui du jeudi oui, et c'est dit."""
    await fermer_les_messages(ici)
    await ici.evaluate(
        """async () => { for (const [jour, titre] of [[5, 'Sport'], [6, 'Sport'], [5, 'Lecture']])
          await Annuler.lot(`Retirer ${titre}, le ${jour}`, () => CahierJournal.enregistrerPlan(new Date(2026, 10, jour),
            planComplet(new Date(2026, 10, jour)).filter(activite => activite.titre !== titre), true));
          await Store.vider(); }"""
    )
    await changer_le_jour_labas(labas, AJOUTER_POESIE)
    await relire_ici(ici)
    pile = await ici.evaluate("Annuler.pile.map(({libelle}) => libelle)")
    verifier(
        pile == ["Retirer Sport, le 5", "Retirer Lecture, le 5"], f"« Annuler » après une reprise du vendredi : {pile}"
    )
    await verifier_le_message(ici, "vendredi 6 novembre", "un « Annuler » qui disparaît")
    await ici.evaluate("Preparer.ouvrir('type')")
    await ici.click("#ppAnnuler")
    await ici.click("#ppAnnuler")
    await attendre_l_enregistrement(ici)
    jeudi = await ici.evaluate("planComplet(new Date(2026, 10, 5)).map(({titre}) => titre)")
    verifier("Sport" in jeudi and "Lecture" in jeudi, f"le jeudi ne s'annule plus : {jeudi}")
    verifier((await seances(ici))[0] == "Poésie", "« Annuler » a effacé le vendredi de l'autre poste")
    verifier(await ici.is_disabled("#ppAnnuler"), "« Annuler » reste actif alors que plus rien ne s'annule")


async def verifier_annuler(ici, labas):
    """Un geste d'avant la reprise ne s'annule plus : son état d'avant effacerait ce que l'autre poste vient de faire."""
    await repartir(ici, labas)
    await ici.evaluate("Preparer.ouvrir('type')")
    await ici.wait_for_timeout(300)
    prise = await appuyer_et_bouger(ici, carte("lundi", "Maths"))
    await lacher_a(ici, prise, "lundi", "10:15", "14:45")
    verifier("Maths 14:45-15:30" in await emploi_du_temps(ici, "lundi"), "geste de départ")
    await changer_labas(labas, f"e => e.jours.lundi.unshift({POESIE})")
    await relire_ici(ici)
    await ici.wait_for_timeout(300)
    await verifier_le_message(ici, "L'emploi du temps vient d'être modifié", "« Annuler » qui disparaît")
    verifier(await ici.is_disabled("#ppAnnuler"), "« Annuler » reste actif alors que son geste a été oublié")
    await ici.keyboard.press("Control+z")
    await attendre_l_enregistrement(ici)
    lundi = await emploi_du_temps(ici, "lundi")
    verifier("Poésie 08:00-08:30" in lundi, f"« Annuler » efface ce que l'autre poste a ajouté : {lundi}")
    await verifier_ce_qui_s_annule_encore(ici, labas)
    print("« Annuler » : jamais au-delà de ce que l'autre poste vient d'enregistrer")


async def completer_la_fiche_labas(labas, changement):
    """L'autre poste modifie la fiche : « changement » la reçoit."""
    await labas.evaluate(
        f"""async () => {{ await Store.relireModifiees(); FichesPrep.modifier(FichesPrep.liste()[0].id, {changement});
          await Store.vider(); }}"""
    )


async def ouvrir_une_fiche_neuve(ici, labas):
    """Une seule fiche, avec une phase, ouverte ici dans l'éditeur."""
    await repartir(ici, labas)
    await ici.evaluate(
        """async () => { Store.set('fiches', {fiches: []});
          const fiche = FichesPrep.enregistrer(FichesPrep.nouvelle({titre: 'Les dizaines', phases: [FichesPrep.phase('Découverte')]}));
          await Store.vider(); FichesPrep.editer(fiche.id); }"""
    )
    await ici.wait_for_selector("#ficheTitreChamp")


async def fiche_enregistree(page):
    """Le titre, le matériel, l'objectif et les consignes de la fiche, telle que ce poste l'a en mémoire."""
    return await page.evaluate(
        """(({titre, materiel, objectif, phases}) => [titre, materiel, objectif, ...phases.map(({consigne}) => consigne)])(
          FichesPrep.liste()[0])"""
    )


async def verifier_le_texte_montre(ici, texte, quoi):
    """La fenêtre montre ce texte, à copier ; elle est refermée ensuite."""
    verifier(
        await jusqua(ici, f"document.querySelector('.fenetreDialogue textarea')?.value === {texte!r}", 3000),
        f"{quoi} : le texte « {texte} » est perdu sans être montré",
    )
    await ici.click(".fenetreDialogue [data-ok]")
    await ici.wait_for_timeout(500)
    verifier(await ici.locator(".fenetreDialogue").count() == 0, f"{quoi} : la fenêtre fermée revient")


async def verifier_la_fiche(ici, labas):
    """Une fiche de préparation ouverte ici et complétée là-bas : le champ changé ici s'ajoute, il n'efface pas les autres."""
    await ouvrir_une_fiche_neuve(ici, labas)
    await ici.click('[data-champ-fiche="materiel"]')
    await ici.keyboard.type("Ardo")
    await completer_la_fiche_labas(
        labas, "fiche => { fiche.objectif = 'Grouper par dix'; fiche.phases[0].consigne = 'Regarde'; }"
    )
    await relire_ici(ici)
    await ici.keyboard.type("ises")
    a_l_ecran = await ici.evaluate(
        """[document.activeElement.value, $('[data-champ-fiche="objectif"]').value, $('[data-champ-phase="consigne"]').value]"""
    )
    verifier(
        a_l_ecran == ["Ardoises", "Grouper par dix", "Regarde"],
        f"la fiche ouverte ne montre pas ce qui arrive, ou coupe la saisie : {a_l_ecran}",
    )
    await ici.keyboard.press("Tab")
    await attendre_l_enregistrement(ici)
    fiche = await fiche_enregistree(ici)
    verifier(
        fiche == ["Les dizaines", "Ardoises", "Grouper par dix", "Regarde"],
        f"la fiche ouverte ici a effacé ce que l'autre poste venait d'écrire : {fiche}",
    )
    print("fiche de préparation : chaque poste n'écrit que ce qu'il a changé, et voit ce qui arrive")


async def verifier_les_phases(ici, labas):
    """Les phases sur deux postes : le même champ écrit des deux côtés, une phase ajoutée, une phase retirée."""
    await ouvrir_une_fiche_neuve(ici, labas)
    await ici.click('[data-champ-phase="consigne"]')
    await ici.keyboard.type("Compte")
    await completer_la_fiche_labas(
        labas, "fiche => { fiche.phases[0].consigne = 'Regarde'; fiche.phases.push(FichesPrep.phase('Bilan')); }"
    )
    await relire_ici(ici)
    await ici.keyboard.press("Tab")
    await verifier_le_texte_montre(ici, "Regarde", "le même champ écrit des deux côtés")
    await attendre_l_enregistrement(ici)
    fiche = await fiche_enregistree(ici)
    verifier(fiche == ["Les dizaines", "", "", "Compte", ""], f"phase ajoutée là-bas, consigne écrite ici : {fiche}")

    await ici.evaluate("Preparer.rendre()")
    await ici.click('.fichePhase:nth-child(2) [data-champ-phase="consigne"]')
    await ici.keyboard.type("Raconte")
    await completer_la_fiche_labas(labas, "fiche => { fiche.phases.pop(); }")
    await relire_ici(ici)
    await ici.keyboard.press("Tab")
    await verifier_le_texte_montre(ici, "Raconte", "la phase retirée là-bas")
    fiche = await fiche_enregistree(ici)
    verifier(fiche == ["Les dizaines", "", "", "Compte"], f"phase retirée là-bas pendant la saisie : {fiche}")
    print("phases d'une fiche : rien ne se perd en silence, ni ici ni là-bas")


async def verifier_les_phases_sans_identifiant(ici, labas):
    """Un seul poste : une fiche écrite hors de Glacis, ses phases sans identifiant ou avec le même (la première porte celui que
    la deuxième recevrait par son rang). Le texte va dans la phase où on l'écrit, et une phase se retire."""
    await ouvrir_une_fiche_neuve(ici, labas)
    await ici.evaluate(
        """async () => { const donnees = structuredClone(Store.get('fiches')), [{phases: [modele]}] = donnees.fiches;
          donnees.fiches[0].phases = ['phase-2', undefined, 'p1', 'p1'].map((id, rang) => ({...modele, id, nom: 'Phase ' + (rang + 1)}));
          Store.set('fiches', donnees); await Store.vider(); Preparer.rendre(); }"""
    )
    for rang in (1, 2, 4):
        await ici.click(f'.fichePhase:nth-child({rang}) [data-champ-phase="consigne"]')
        await ici.keyboard.type(f"Consigne {rang}")
        await ici.keyboard.press("Tab")
        await attendre_l_enregistrement(ici)
    fiche = await fiche_enregistree(ici)
    verifier(
        fiche == ["Les dizaines", "", "", "Consigne 1", "Consigne 2", "", "Consigne 4"],
        f"phases sans identifiant : un texte s'est perdu ou a changé de phase : {fiche}",
    )
    verifier(
        await ici.evaluate("!('consigne' in FichesPrep.liste()[0])"), "le texte d'une phase est écrit hors des phases"
    )
    await ici.click(".fichePhase:nth-child(3) [data-supprimer-phase]")
    await attendre_l_enregistrement(ici)
    fiche = await fiche_enregistree(ici)
    verifier(fiche[3:] == ["Consigne 1", "Consigne 2", "Consigne 4"], f"retirer la troisième phase : {fiche}")
    print("phases sans identifiant : chaque texte dans sa phase")


async def verifier_la_fiche_supprimee(ici, labas):
    """La fiche est supprimée là-bas pendant qu'on y écrit : le texte est rendu, la fiche ne renaît pas."""
    await ouvrir_une_fiche_neuve(ici, labas)
    await ici.click('[data-champ-fiche="objectif"]')
    await ici.keyboard.type("Grouper par dix")
    await labas.evaluate(
        "async () => { await Store.relireModifiees(); Store.set('fiches', {fiches: []}); await Store.vider(); }"
    )
    await relire_ici(ici)
    await ici.evaluate("document.activeElement.blur()")
    await verifier_le_texte_montre(ici, "Grouper par dix", "la fiche supprimée là-bas")
    verifier(await ici.evaluate("FichesPrep.liste().length") == 0, "la fiche supprimée là-bas renaît ici")
    verifier(await ici.locator("#ficheFormulaire").count() == 0, "l'éditeur de la fiche supprimée reste ouvert")
    await verifier_le_message(ici, "n'existe plus", "fiche supprimée là-bas")
    print("fiche supprimée là-bas : le texte est rendu, Préparer revient à la liste et le dit")


async def verifier_le_lien_d_une_fiche(ici, labas):
    """« Retirer ce lien » sur un écran en retard : le lien de l'activité que l'on voit, pas celui de sa voisine."""
    await ouvrir_une_fiche_neuve(ici, labas)
    await ici.evaluate(
        f"""async () => {{ const [fiche] = FichesPrep.liste();
          const activite = planComplet({VENDREDI}).find(({{titre}}) => titre === 'Maths');
          await FichesPrep.lier(fiche, {{quoi: 'jour', date: '2026-11-06', activite}}); await Store.vider(); Preparer.rendre(); }}"""
    )
    await ici.click('[data-champ-fiche="objectif"]')
    await changer_le_jour_labas(labas, AJOUTER_POESIE)
    await relire_ici(ici)
    await ici.click("[data-delier-usage]")
    await attendre_l_enregistrement(ici)
    lies = await ici.evaluate(
        f"planComplet({VENDREDI}).filter(({{ressources}}) => ressources).map(({{titre}}) => titre)"
    )
    verifier(lies == [], f"« Retirer ce lien » n'a pas retiré celui de l'activité : {lies}")
    print("lien d'une fiche : retiré de l'activité que l'on voit")


async def verifier_l_accueil_cache(ici, labas):
    """Un geste dans Préparer ne redessine pas l'Accueil caché ; l'Accueil est juste quand on y revient."""
    await repartir(ici, labas)
    # le plan d'aujourd'hui, dans La semaine : dans l'emploi du temps, la journée commencée garderait son déroulé
    await ici.evaluate("Preparer.ouvrir('semaine', new Date(2026, 10, 5))")
    await ici.wait_for_timeout(300)
    await ici.evaluate("() => { window.__dessins = 0; Crochets.sur('journee:rendu', () => { window.__dessins++; }); }")
    prise = await appuyer_et_bouger(ici, carte("2026-11-05", "Anglais"))
    await lacher_a(ici, prise, "2026-11-05", "11:00", "11:30")
    dessins = await ici.evaluate("window.__dessins")
    verifier(dessins == 0, f"l'Accueil caché a été dessiné {dessins} fois pour un geste dans Préparer")
    await ici.evaluate("document.querySelector('[data-act=\"journee\"]').click()")
    verifier(
        await jusqua(ici, "document.querySelector('#vueJournee').textContent.includes('11 h 30 – 12 h 00')", 3000),
        "l'Accueil rouvert ne montre pas le nouvel horaire",
    )
    print("Accueil : pas redessiné tant qu'il est caché, juste quand on y revient")


async def main():
    """Deux fenêtres sur le même dossier : « Le jour » ouvert ici, le même jour préparé là-bas."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        ici, labas = await ouvrir_les_deux_fenetres(navigateur, ERREURS)
        await ici.bring_to_front()
        for etape in (
            verifier_la_phrase_du_jour,
            verifier_la_phrase_rendue,
            verifier_la_phrase_ecrite_deux_fois,
            verifier_le_clic_et_le_glisser,
            verifier_les_documents_joints,
            verifier_le_code_demande,
            verifier_annuler,
            verifier_la_fiche,
            verifier_les_phases,
            verifier_les_phases_sans_identifiant,
            verifier_la_fiche_supprimee,
            verifier_le_lien_d_une_fiche,
            verifier_l_accueil_cache,
        ):
            await etape(ici, labas)
        await navigateur.close()
    print("erreurs:", "; ".join(ERREURS) if ERREURS else "aucune")


asyncio.run(main())
