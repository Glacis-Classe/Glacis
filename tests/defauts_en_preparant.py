"""Les défauts trouvés dans la 6.2.0 en préparant la classe : chaque contrôle rejoue le geste qui échouait. Fenêtres qui se
remplacent et texte à relire, modèles d'écriture, gauchers du plan de classe, grille de l'emploi du temps (double-clic, heure
refusée), listes des Résultats, boutons éteints, « 1er » du mois, rapports du jour et de la semaine.
Tous les contrôles se jouent, puis le scénario dit tout ce qui échoue."""

import asyncio, re
from playwright.async_api import async_playwright
from commun import jusqua, lancer, url, verifier

ELEVES = ["Alice", "Bruno", "Chloé", "David", "Emma", "Farid"]
CLASSE = (
    "liste => { Store.set('eleves', { ...Store.get('eleves'), liste, horsTirage: [], niveaux: ['CP'], niveau: {} }); }"
)
ATTENTE = 400  # un écran se dessine, une fenêtre s'ouvre
NOTE = "\n".join(["Revoir la soustraction", "avec les cubes", "", "et la bande"])


async def ouvrir(navigateur, quand="2026-11-05T17:20"):
    """Ouvre Glacis ce jour-là, avec des élèves inventés."""
    page = await (await navigateur.new_context(viewport={"width": 1366, "height": 768})).new_page()
    page.erreurs = []
    page.on("pageerror", lambda erreur: page.erreurs.append(str(erreur)))
    await page.goto(f"{url()}?t={quand}")
    await page.click("#btnStart")
    page.set_default_timeout(8000)  # un geste impossible se dit vite, sans attendre une demi-minute
    await page.wait_for_timeout(ATTENTE)
    await page.evaluate(CLASSE, ELEVES)
    return page


async def preparer(navigateur, onglet):
    """Ouvre un onglet de Préparer."""
    page = await ouvrir(navigateur)
    await page.evaluate("onglet => { afficherVue('preparer'); Preparer.ouvrir(onglet); }", onglet)
    await page.wait_for_timeout(ATTENTE)
    return page


# ---------- les fenêtres ----------


async def le_texte_a_relire_revient(navigateur):
    """Un texte à relire est à l'écran, une question prend sa place : Échap la ferme, et le texte revient."""
    page = await ouvrir(navigateur)
    await page.evaluate("""() => { Crochets.annoncer('fenetres:fermees', [{ champ: 'Note', texte: 'Deux pas en avant' }]);
      window.reponses = []; }""")
    await page.wait_for_selector("#texteDialogueRendu")
    await page.evaluate("""() => { Dialogue.ouvrir('<h3>Question</h3><button class="btn" data-oui>Oui</button>',
      (fenetre, fermer) => { fenetre.querySelector('[data-oui]').onclick = () => fermer('oui'); }).then(x => reponses.push(x)); }""")
    await page.click("[data-oui]")
    await page.keyboard.press("Escape")
    verifier(await page.evaluate("reponses") == ["oui"], "la question a reçu sa réponse, une seule fois")
    verifier(
        await jusqua(page, "$('#texteDialogueRendu')?.value === 'Deux pas en avant'"),
        "le texte à relire ne revient plus après une autre fenêtre",
    )
    return page


# ---------- les outils de Préparer ----------


async def le_nom_du_modele_reste(navigateur):
    """Modèles d'écriture : le nom en cours de frappe survit au clic d'un réglage, puis se vide une fois enregistré."""
    page = await preparer(navigateur, "ecriture")
    await page.fill("#modeleNom", "Le son [ou]")
    await page.click('[data-ecart-lignes="1"]')
    await page.wait_for_timeout(ATTENTE)
    nom = await page.input_value("#modeleNom")
    verifier(nom == "Le son [ou]", f"après un réglage, le nom du modèle est devenu « {nom} »")
    await page.fill("#modeleNom", 'Le "ou"')
    await page.click("#modeleEnregistrer")
    await page.wait_for_timeout(ATTENTE)
    verifier(await page.input_value("#modeleNom") == "", "modèle enregistré : le champ se vide pour le suivant")
    verifier('Le "ou"' in await page.locator("[data-ouvrir-modele]").all_text_contents(), "le modèle a le nom tapé")
    await page.fill("#modeleNom", "Une autre feuille")
    await page.click("[data-ouvrir-modele]")
    await page.wait_for_timeout(ATTENTE)
    nom = await page.input_value("#modeleNom")
    verifier(nom == "", f"un autre modèle ouvert porte encore le nom « {nom} »")
    return page


async def la_liste_des_gauchers_reste_ouverte(navigateur):
    """Plan de classe : on coche deux gauchers de suite, la liste ne se referme qu'à la demande."""
    page = await preparer(navigateur, "plan")
    await page.click(".planGauchers summary")
    for prenom in ("Bruno", "Emma"):
        await page.click(f'label.pastilleChoix:has([data-gaucher="{prenom}"])')
        await page.wait_for_timeout(ATTENTE)
        verifier(
            await page.evaluate("$('.planGauchers').open"), f"{prenom} coché : la liste des gauchers s'est refermée"
        )
    await page.click(".planGauchers summary")
    await page.wait_for_timeout(100)
    await page.evaluate("Preparer.rendre()")
    await page.wait_for_timeout(ATTENTE)
    verifier(not await page.evaluate("$('.planGauchers').open"), "la liste refermée à la main reste fermée")
    return page


# ---------- l'emploi du temps ----------

EMPLOI_DU_TEMPS = """() => { const jour = () => [
    { debut: '08:30', fin: '10:00', titre: 'Lecture', type: 'francais' },
    { debut: '10:00', fin: '10:15', titre: 'Récréation', type: 'pause' },
    { debut: '10:15', fin: '11:30', titre: 'Maths', type: 'maths' } ];
  Store.set('edt', { jours: { lundi: jour(), mardi: jour(), jeudi: jour(), vendredi: jour() } });
  assurerIdsCreneaux(); Preparer.rendre(); }"""
MATHS = '#egType .grilleJour[data-jour-semaine="lundi"] .grilleCarte:has-text("Maths")'
LUNDI = "Store.get('edt').jours.lundi.map(({ titre, debut, fin }) => `${titre} ${debut}-${fin}`)"
HEURES = "[$('#grilleDebut').value, $('#grilleFin').value]"


async def la_grille(navigateur):
    """L'emploi du temps type, sur sa grille."""
    page = await preparer(navigateur, "type")
    await page.evaluate(EMPLOI_DU_TEMPS)
    await page.wait_for_timeout(ATTENTE)
    return page


async def un_double_clic_scinde_une_fois(navigateur):
    """Un double-clic sur « Scinder » coupe l'activité en deux, et « Fusionner » la réunit d'un double-clic aussi."""
    page = await la_grille(navigateur)
    await page.click(MATHS)
    await page.dblclick("#panneauEdit [data-scinder]")
    await page.wait_for_timeout(ATTENTE)
    lundi = await page.evaluate(LUNDI)
    verifier(len(lundi) == 4, f"double-clic sur « Scinder » : {lundi}")
    await page.dblclick("#panneauEdit [data-fusionner]")
    await page.wait_for_timeout(ATTENTE)
    lundi = await page.evaluate(LUNDI)
    verifier(len(lundi) == 3, f"double-clic sur « Fusionner » : {lundi}")
    return page


async def taper_la_fin(page, heure):
    """Tape une heure de fin, puis quitte les deux champs."""
    await page.fill("#panneauEdit #grilleFin", heure)
    await page.focus("#panneauEdit #grilleTitre")
    await page.wait_for_timeout(ATTENTE)
    return await page.evaluate(HEURES)


async def reculer_sans_la_main(page, debut, fin):
    """Choisit le début, puis la fin, dans la roue de l'iPad : « change » arrive sans que le champ ait la main."""
    for champ, heure in (("#grilleDebut", debut), ("#grilleFin", fin)):
        await page.focus(champ)
        await page.evaluate("document.activeElement.blur()")
        await page.evaluate(
            """([champ, heure]) => { const saisie = $(champ); saisie.value = heure;
              saisie.dispatchEvent(new Event('change', { bubbles: true })); }""",
            [champ, heure],
        )
        await page.wait_for_timeout(ATTENTE)


async def reculer_malgre_le_message(page):
    """Change le titre, puis le début (refusé, avec un seul message, que l'on ferme), puis la fin."""
    await page.evaluate("document.querySelectorAll('.toast').forEach(message => message.remove())")
    await page.fill("#panneauEdit #grilleTitre", "Maths en groupes")
    await page.focus("#panneauEdit #grilleDebut")
    await page.fill("#panneauEdit #grilleDebut", "14:00")
    await page.keyboard.press("Enter")
    await page.wait_for_timeout(ATTENTE)
    verifier(await page.locator(".toast").count() == 1, "une heure refusée se dit une seule fois")
    await page.click(".toast button", delay=200)  # un vrai doigt reste appuyé : le bouton a le temps de prendre la main
    await page.wait_for_timeout(ATTENTE)
    await page.fill("#panneauEdit #grilleFin", "15:00")
    await page.focus("#panneauEdit #grilleTitre")
    await page.wait_for_timeout(ATTENTE)
    await page.fill("#panneauEdit #grilleTitre", "Maths")
    await page.keyboard.press("Enter")
    await page.wait_for_timeout(ATTENTE)


async def scinder_sans_la_main(page):
    """Un début refusé à la roue, puis « Scinder » touché dans Safari, où un bouton touché ne prend pas la main."""
    await page.focus("#panneauEdit #grilleDebut")
    await page.fill("#panneauEdit #grilleDebut", "15:30")
    await page.evaluate("document.activeElement.blur()")
    await page.wait_for_timeout(ATTENTE)
    await page.evaluate("$('#panneauEdit [data-scinder]').click()")
    await page.wait_for_timeout(ATTENTE)
    return await page.evaluate(HEURES)


async def une_heure_refusee_ne_reste_pas(navigateur):
    """Une fin avant le début, ou un champ vidé : rien n'est enregistré, et le panneau remontre l'heure enregistrée."""
    page = await la_grille(navigateur)
    await page.click(MATHS)
    for saisie in ("09:00", ""):
        heures = await taper_la_fin(page, saisie)
        verifier(heures == ["10:15", "11:30"], f"activité, fin « {saisie} » refusée : le panneau montre {heures}")
    verifier("Maths 10:15-11:30" in await page.evaluate(LUNDI), "l'activité garde ses heures")
    verifier(await taper_la_fin(page, "11:45") == ["10:15", "11:45"], "une heure juste s'enregistre ensuite")
    await page.fill("#panneauEdit #grilleFin", "09:00")
    await page.evaluate("document.activeElement.blur()")
    await page.wait_for_timeout(ATTENTE)
    await page.focus("#panneauEdit #grilleTitre")
    await page.wait_for_timeout(ATTENTE)
    heures = await page.evaluate(HEURES)
    verifier(heures == ["10:15", "11:45"], f"refusée, puis un autre champ : le panneau montre {heures}")
    await reculer_sans_la_main(page, "12:00", "12:30")
    verifier("Maths 12:00-12:30" in await page.evaluate(LUNDI), f"reculée à la roue : {await page.evaluate(LUNDI)}")
    await reculer_malgre_le_message(page)
    verifier("Maths 14:00-15:00" in await page.evaluate(LUNDI), f"message fermé : {await page.evaluate(LUNDI)}")
    heures = await scinder_sans_la_main(page)
    verifier(heures[0] == "14:00" and "14:00" < heures[1] < "15:00", f"scindée après un refus : {heures}")
    await page.keyboard.press("Escape")
    await page.click('#egType .grilleBande[data-bande="0"]')
    for saisie in ("09:00", "", "12:30"):
        heures = await taper_la_fin(page, saisie)
        verifier(heures == ["10:00", "10:15"], f"pause commune, fin « {saisie} » refusée : le panneau montre {heures}")
    return page


# ---------- les Résultats ----------

RESULTATS = """() => { Store.set('resultats', { ...Store.get('resultats'), lsu: { nombrePeriodes: 5 },
    competences: [{ id: 'c1', disc: 'francais', lib: 'Je lis les sons', per: [2] }], evals: { c1: { Alice: { code: 'A' } } } });
  afficherVue('res'); Resultats.per = 2; }"""
SANS_FLECHE = """() => [...document.querySelectorAll('select')].filter(liste => liste.offsetWidth).filter(liste => {
    const style = getComputedStyle(liste); return style.backgroundImage === 'none' || parseFloat(style.paddingRight) < 20;
  }).map(liste => liste.id || liste.className || liste.parentElement.className)"""


async def les_listes_ont_leur_fleche(navigateur):
    """Résultats : chaque liste déroulante montre sa flèche, avec sa place."""
    page = await ouvrir(navigateur)
    await page.evaluate(RESULTATS)
    for ecran in (
        "Resultats.vue = 'saisie'; Resultats.mode = 'org'",
        "Resultats.vue = 'appr'; Resultats.modeAppreciations = 'eleve'",
        "Resultats.vue = 'appr'; Resultats.modeAppreciations = 'disc'",
        "Resultats.vue = 'bilan'; Resultats.sousVue = 'eleve'",
    ):
        await page.evaluate(f"() => {{ {ecran}; Resultats.rendre(); }}")
        await page.wait_for_timeout(ATTENTE)
        verifier(await page.evaluate("$('#vueResultats, #vueRes, main')?.querySelector('select') !== null"), ecran)
        verifier(await page.evaluate(SANS_FLECHE) == [], f"{ecran} : listes sans flèche")
    return page


# ---------- les boutons éteints ----------


async def un_bouton_eteint_se_voit(navigateur):
    """Un bouton qui ne peut rien faire est estompé, quel que soit l'écran et la sorte de bouton."""
    page = await ouvrir(navigateur)
    opacites = await page.evaluate("""() => ['btn', 'btn mini', 'btn actionPrincipale', 'btn danger', 'btn grand'].map(classe => {
      const bouton = document.createElement('button'); bouton.className = classe; bouton.textContent = 'Essai';
      document.body.append(bouton); const allume = getComputedStyle(bouton).opacity;
      bouton.disabled = true; const eteint = getComputedStyle(bouton).opacity; bouton.remove();
      return [classe, allume, eteint]; })""")
    for classe, allume, eteint in opacites:
        verifier(allume == "1" and float(eteint) < 0.6, f"« {classe} » éteint ressemble à un bouton allumé ({eteint})")
    return page


# ---------- les mots ----------


async def le_premier_du_mois(navigateur):
    """« mardi 1er décembre », et non « 1 décembre », sur les devoirs et les événements ; plus de « ✎ » dans une phrase."""
    page = await ouvrir(navigateur, "2026-11-30T17:20")
    await page.evaluate("""() => { const prefs = Store.get('prefs');
      prefs.accueil = { version: 1, widgets: [{ type: 'devoirs', x: 1, y: 1, taille: 'moyen' }, { type: 'agenda', x: 1, y: 2, taille: 'moyen' },
        { type: 'jaifini', x: 3, y: 1, taille: 'moyen' }, { type: 'cejour', x: 3, y: 2, taille: 'moyen' }] };
      Store.set('prefs', prefs);
      Calendrier.modifier(new Date(2026, 11, 1), jour => (jour.tags = [{ type: Calendrier.data().types[0].id, texte: 'Sortie' }]));
      Widgets.dessiner(); }""")
    await page.wait_for_timeout(ATTENTE)
    accueil = re.sub(r"\s+", " ", await page.inner_text("#vueJournee"))
    verifier("pour mardi 1er décembre" in accueil, f"devoirs du premier du mois : {accueil[:400]}")
    verifier("✎" not in accueil, f"une phrase montre encore « ✎ » : {accueil[:400]}")
    return page


# ---------- les rapports ----------

SEMAINE = """note => {
  const plan = titre => [{ debut: '08:30', fin: '09:30', titre, type: 'maths' }];
  Calendrier.modifier(new Date(2026, 10, 7), jour => (jour.ecole = true));
  Store.set('edt', { jours: { vendredi: plan('Calcul'), samedi: plan('Chorale du samedi') } });
  assurerIdsCreneaux();
  const aujourdhui = structuredClone(jour());
  aujourdhui.deroule = { journal: [{ ...creneaux(maintenant())[0], statut: 'revoir', note }] };
  Store.set(Store.cleJour(), aujourdhui); }"""


async def les_rapports_disent_tout(navigateur):
    """Le samedi d'école est dans le rapport de la semaine ; une note de plusieurs lignes tient dans sa puce."""
    page = await ouvrir(navigateur, "2026-11-06T17:20")
    await page.evaluate(SEMAINE, NOTE)
    semaine = await page.evaluate("Rapport.texte(new Date(2026, 10, 2))")
    verifier("au samedi 7 novembre" in semaine and "Chorale du samedi" in semaine, f"samedi oublié : {semaine}")
    jour = await page.evaluate("JourneeFaites.texte(new Date(2026, 10, 6))")
    for nom, rapport in (("semaine", semaine), ("jour", jour)):
        puces = [ligne for ligne in rapport.split("\n") if re.match("- .*Revoir la soustraction", ligne)]
        verifier(
            len(puces) >= 1 and all("avec les cubes et la bande" in puce for puce in puces),
            f"rapport ({nom}) : la note de plusieurs lignes coupe sa puce : {puces}",
        )
    return page


ENSEMBLE = asyncio.Semaphore(3)  # pages ouvertes à la fois : au-delà, un ordinateur chargé fait attendre les gestes


async def jouer(controle, navigateur):
    """Joue un contrôle dans sa propre page ; un geste impossible est noté, et les autres contrôles continuent."""
    nom = controle.__name__.replace("_", " ")
    try:
        async with ENSEMBLE:
            page = await controle(navigateur)
            verifier(not page.erreurs, f"{nom} : erreurs JS : {page.erreurs}")
            await page.context.close()
    except Exception as erreur:  # noqa: BLE001 (chaque contrôle se joue, même après un échec)
        verifier(False, f"{nom} : {str(erreur).splitlines()[0]}")


async def main():
    """Tous les contrôles, en même temps."""
    controles = (
        le_texte_a_relire_revient,
        le_nom_du_modele_reste,
        la_liste_des_gauchers_reste_ouverte,
        un_double_clic_scinde_une_fois,
        une_heure_refusee_ne_reste_pas,
        les_listes_ont_leur_fleche,
        un_bouton_eteint_se_voit,
        le_premier_du_mois,
        les_rapports_disent_tout,
    )
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        await asyncio.gather(*(jouer(controle, navigateur) for controle in controles))
        await navigateur.close()
    print("erreurs: aucune")  # celles des pages sont dites contrôle par contrôle


asyncio.run(main())
