"""Onglet Résultats : compétences (programme, libres, fenêtre d'une colonne), saisie à la souris et au clavier, appréciations, réglages, bilan, impression, Excel."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

ADRESSE = url()
NOMS = ["Alice", "Bruno", "Chloé", "David", "Emma", "Farid"]


async def ouvrir_les_resultats(playwright):
    """Ouvre Glacis et le tableau des résultats."""
    navigateur = await lancer(playwright)
    page = await (
        await navigateur.new_context(viewport={"width": 1920, "height": 1080}, accept_downloads=True)
    ).new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    await page.goto(ADRESSE + "?t=2026-11-05T17:20")
    await page.click("#btnStart")
    # une classe déjà en cinq périodes (une classe neuve commence en semestres : resultats_semestres.py)
    await page.evaluate("Store.set('resultats', {...Store.get('resultats'), lsu: {nombrePeriodes: 5}})")
    await page.wait_for_timeout(700)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove()); window.__sansImpression = true")
    await page.evaluate(f"Store.set('eleves', {{...Store.get('eleves'), liste:{NOMS}, horsTirage:[]}})")
    await page.click('.boutonLateral[data-act="resultats"]')
    await page.wait_for_timeout(400)
    verifier(await page.locator("#vueResultats .seancesVide").count() == 1, "écran vide attendu au départ")
    # compétences depuis le programme (français) + une libre
    await page.click('[data-mode="org"]')
    await page.click("#resultatsDepuisProgramme")
    await page.wait_for_timeout(300)
    for i in range(3):
        await page.locator(".resultatsBanqueLignes input").nth(i).check()
    await page.fill("#resultatsBanqueChampRecherche", "dizaine")
    await page.wait_for_timeout(200)
    verifier(
        await page.locator(".resultatsBanqueLignes input").count() >= 2, "la recherche ne trouve rien pour « dizaine »"
    )
    await page.locator(".resultatsBanqueLignes input").first.check()
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(300)
    donnees = await page.evaluate("Store.get('resultats').competences.map(c => [c.disc, c.prog, c.per])")
    verifier(
        len(donnees) == 4 and all(x[1] for x in donnees) and donnees[0][2] == [2],
        f"compétences ajoutées : {donnees}",
    )
    await page.click("#resultatsCompetenceLibre")
    await page.wait_for_timeout(200)
    await page.keyboard.type("Je lis les sons ou, on, an")
    await page.keyboard.press("Enter")
    await page.wait_for_timeout(200)
    verifier(
        await page.evaluate("Store.get('resultats').competences.some(c => c.lib === 'Je lis les sons ou, on, an')"),
        "libellé libre non enregistré",
    )
    return navigateur, page, errs


async def verifier_competence_libre(page):
    """Vérifie le lien au programme d'une compétence libre."""
    # lien au programme d'une compétence libre
    await page.locator("tr[data-id]").last.locator("[data-lier]").click()
    await page.wait_for_timeout(300)
    await page.locator(".resultatsBanqueLignes input").nth(1).check()
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(300)
    verifier(await page.evaluate("!!Store.get('resultats').competences.at(-1).prog"), "lien au programme non posé")
    # saisie : clic (A) puis clavier (N → NA, et descend d'une ligne)
    await page.click('[data-mode="eval"]')
    await page.wait_for_timeout(300)
    cellule = page.locator('.resultatsCellule[data-rang-eleve="0"][data-rang-competence="0"]')
    await cellule.click()
    await page.wait_for_timeout(100)
    verifier(await cellule.text_content() == "A", "le clic ne met pas A")
    await cellule.press("n")
    await page.wait_for_timeout(100)
    verifier(
        await cellule.text_content() == "NA" and await page.evaluate("document.activeElement.dataset.rangEleve") == "1",
        "saisie clavier",
    )
    await page.locator('.resultatsCellule[data-rang-eleve="1"][data-rang-competence="0"]').press("a")
    await page.wait_for_timeout(500)
    valeurs = await page.evaluate(
        "(() => { const c = Resultats.comps('francais')[0]; return [Store.get('resultats').evals[c.id]?.Alice?.code, Store.get('resultats').evals[c.id]?.Bruno?.code]; })()"
    )
    verifier(valeurs == ["NA", "A"], f"valeurs enregistrées : {valeurs}")
    verifier(
        (await page.text_content('[data-reussite-synthese="1"]')).strip() == "80 %",
        "réussite de Bruno (A vaut 80 %)",
    )
    # bilan
    await page.click('[data-vue-resultats="bilan"]')
    await page.click('[data-note="20"]')
    await page.wait_for_timeout(300)
    verifier("/20" in await page.text_content("#resultatsZoneDeTravail"), "note sur 20 absente")
    # chaque sous-vue imprime ses propres pages, dans son orientation (relecture du 4 décembre 2026)
    await page.evaluate(
        "window.__imp = []; window.__impA4 = A4.imprimer; A4.imprimer = (titre, pages, options) => { window.__imp.push([options.orient, pages[0].includes('Réussite par compétence')]); return window.__impA4.call(A4, titre, pages, options); }, 0"
    )
    for sous_vue in ["eleve", "comp", "classe"]:
        await page.click(f'[data-sous-vue-resultats="{sous_vue}"]')
        await page.wait_for_timeout(200)
        await page.click("#resultatsImprimer")
        await page.wait_for_timeout(200)
    imp = await page.evaluate("A4.imprimer = window.__impA4, window.__imp")
    verifier(
        imp == [["portrait", False], ["paysage", True], ["paysage", False]],
        f"impression de chaque sous-vue (élève, compétences, classe) : {imp}",
    )


async def verifier_export_excel(page):
    """Vérifie l'export Excel puis la relecture d'un classeur modifié."""
    # Excel : export d'une copie, puis relecture d'un classeur modifié (comme dans Excel)
    await page.click("#resultatsLierExcel")
    await page.wait_for_timeout(300)
    async with page.expect_download() as telechargement:
        await page.click('.fenetreDialogue [data-action-classeur="exporter"]')
    verifier((await telechargement.value).suggested_filename.endswith(".xlsx"), "export Excel")
    resultat = await page.evaluate("""(async () => {
      const f = await lireXlsx(await ResultatsExcel.classeur().arrayBuffer()), noms = Object.keys(f), F = f["Français"];
      const ok = noms.includes("Compétences") && noms.includes("Lisez-moi") && /^code/.test(F[1][0]) && F[2][0] === "Alice" && F[2][1] === "NA";
      F[2][1] = "d"; F[3][1] = ""; F[4][1] = "zz"; F[0].push("Lire une phrase"); F[1].push(""); F[5] ||= []; F[5][F[0].length - 1] = "PA";
      f["Compétences"][1][5] = "1, 3";
      const b = ResultatsExcel.appliquer(f), c = Resultats.comps("francais", 0)[0], n = Store.get("resultats");
      return [ok, Resultats.codeDe(c.id, "Alice"), Resultats.codeDe(c.id, "Bruno"), b.refusees.map(saisie => saisie.excel), b.nouv, Resultats.donnees().competences.at(-1).lib, c.per];
    })()""")
    verifier(
        resultat[0] and resultat[1:] == ["D", "A", ["zz"], 1, "Lire une phrase", [1, 3]],
        f"relecture du classeur : {resultat}",
    )
    # fenêtre d'une colonne : libellé, déplacement, remplissage des cases vides ; « + » de la grille
    await page.click('[data-vue-resultats="saisie"]')
    await page.click('[data-mode="eval"]')
    await page.wait_for_timeout(300)
    id0 = await page.evaluate("Resultats.comps('francais')[0].id")
    await page.click('[data-col="0"]')
    await page.wait_for_timeout(200)
    await page.fill("#resultatsCompetenceLibelle", "Lire des syllabes")
    await page.click('.fenetreDialogue [data-action-competence="dr"]')
    await page.wait_for_timeout(250)
    await page.click('.fenetreDialogue [data-code-remplir="A"]')
    await page.wait_for_timeout(300)
    resultat = await page.evaluate(
        f"(() => {{ const C = Resultats.comps('francais'), c = C.find(x => x.id === '{id0}'); return [c.lib, C.indexOf(c), Resultats.codeDe(c.id, 'Alice'), Resultats.codeDe(c.id, 'Chloé')]; }})()"
    )
    verifier(resultat == ["Lire des syllabes", 1, "D", "A"], f"fenêtre de la colonne : {resultat}")
    nombre_avant = await page.evaluate("Resultats.donnees().competences.length")
    await page.click("#resultatsAjouterCompetence")
    await page.click('.fenetreDialogue [data-action-competence="libre"]')
    await page.wait_for_timeout(200)
    await page.keyboard.type("Écrire son prénom")
    await page.keyboard.press("Enter")
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate("Resultats.donnees().competences.length") == nombre_avant + 1
        and await page.locator(".resultatsEnteteCompetence", has_text="Écrire son prénom").count() == 1,
        "« + » de la grille",
    )
    return resultat


async def verifier_appreciations(page):
    """Vérifie les appréciations : par élève, par discipline."""
    # appréciations : par élève (générale, amorce, positionnement), par discipline
    await page.click('[data-vue-resultats="appr"]')
    await page.wait_for_timeout(300)
    verifier(await page.locator('[data-periode-appreciation="2"].on').count() == 1, "période du livret en cours")
    sans_fleche = await page.evaluate("""[...document.querySelectorAll(".resultatsAmorceChoix, .resultatsPosition select")]
        .filter(liste => getComputedStyle(liste).backgroundImage === "none").length""")
    verifier(sans_fleche == 0, f"listes sans leur flèche : {sans_fleche}")
    champ_general = page.locator('.resultatsAppreciationChamp[data-cle-appreciation="g"] textarea')
    await champ_general.fill("Une bonne période.")
    await page.locator('.resultatsAppreciationChamp[data-cle-appreciation="g"] .resultatsAmorceChoix').select_option(
        index=2
    )
    await page.wait_for_timeout(100)
    await page.locator('.resultatsPosition[data-cle-appreciation="francais"] select').select_option("D")
    await page.wait_for_timeout(500)
    appreciation = await page.evaluate("Store.get('resultats').appr?.[2]?.Alice")
    verifier(
        appreciation
        and appreciation["generale"].startswith("Une bonne période. ")
        and len(appreciation["generale"]) > 25
        and appreciation["positionnements"].get("francais") == "D",
        f"appréciation d'Alice : {appreciation}",
    )
    verifier(
        await page.locator('.resultatsAppreciationChamp[data-cle-appreciation="g"] .resultatsCompteur').text_content()
        == f"{len(appreciation['generale'])} / 1500",
        "compteur de caractères",
    )
    await page.click('[data-mode-appreciation="disc"]')
    await page.click('[data-discipline-appreciation="francais"]')
    await page.wait_for_timeout(200)
    await page.locator(
        '.resultatsAppreciationChamp[data-eleve="Bruno"][data-cle-appreciation="francais"] textarea'
    ).fill("Lecture fluide.")
    await page.wait_for_timeout(500)
    verifier(
        await page.evaluate("Store.get('resultats').appr[2].Bruno.disciplines.francais") == "Lecture fluide.",
        "appréciation par discipline",
    )
    return champ_general


async def verifier_amorces_et_propositions(page, resultat):
    """Vérifie les amorces rangées selon les résultats, la proposition d'après la grille et les brouillons."""
    # amorces rangées selon les résultats ; proposition d'après la grille ; brouillons pour les champs vides
    await page.evaluate(
        "(() => { Resultats.compsLsu('francais', 2).forEach((c, j) => { Resultats.poser(c.id, 'Chloé', ['A','PA','NA','D'][j % 4]); Resultats.poser(c.id, 'Alice', 'A'); }); Resultats.rendre(); })()"
    )
    await page.wait_for_timeout(200)
    groupe_options = await page.evaluate(
        'document.querySelector(\'.resultatsAppreciationChamp[data-eleve="Chloé"][data-cle-appreciation="francais"] .resultatsAmorceChoix optgroup\').label'
    )
    verifier(groupe_options.startswith("D'après sa réussite"), f"amorces non rangées : {groupe_options}")
    titres = await page.evaluate(
        'eleves().map(e => [...document.querySelectorAll(`.resultatsAppreciationChamp[data-eleve="${e}"] .resultatsAmorceChoix optgroup`)].map(g => g.label))'
    )
    verifier(
        all(groupes[-1] == "Conseils en français" and len(groupes) >= 3 for groupes in (titres[0], titres[2]))
        and titres[1][-1] == "Conseils",
        f"amorces par thème : {titres}",
    )
    tranches = await page.evaluate("[0, .19, .2, .49, .5, .72, .85, .9, 1].map(p => TRANCHES[tranche(p)].nom)")
    verifier(
        tranches
        == [
            "moins de 20 %",
            "moins de 20 %",
            "20 à 35 %",
            "35 à 50 %",
            "50 à 65 %",
            "65 à 80 %",
            "80 à 90 %",
            "90 % et plus",
            "90 % et plus",
        ],
        f"tranches : {tranches}",
    )
    await page.click(
        '.resultatsAppreciationChamp[data-eleve="Chloé"][data-cle-appreciation="francais"] .resultatsProposer'
    )
    await page.wait_for_timeout(200)
    texte_proposition = (
        await page.text_content(".resultatsPropositionAffichee .resultatsPropositionTexte") or ""
    ).strip()
    verifier(
        len(texte_proposition) > 40
        and "français" in texte_proposition
        and await page.locator(".resultatsPropositionAffichee .resultatsPropositionRaisons li").count() >= 2,
        f"proposition : {texte_proposition}",
    )
    await page.click('.resultatsPropositionAffichee [data-action-proposition="autre"]')
    await page.wait_for_timeout(150)
    texte_proposition2 = (await page.text_content(".resultatsPropositionAffichee .resultatsPropositionTexte")).strip()
    await page.click('.resultatsPropositionAffichee [data-action-proposition="mettre"]')
    await page.wait_for_timeout(500)
    verifier(
        await page.evaluate("Store.get('resultats').appr[2]['Chloé'].disciplines.francais") == texte_proposition2,
        "proposition non utilisée",
    )
    await page.click("[data-proposer-tous]")
    await page.wait_for_timeout(200)
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(500)
    resultat = await page.evaluate("eleves().map(e => Resultats.appr(2, e)?.disciplines?.francais || '')")
    verifier(
        resultat[1] == "Lecture fluide." and len(resultat[0]) > 20 and len(resultat[2]) > 20,
        f"brouillons pour les champs vides : {resultat}",
    )
    return resultat, texte_proposition


async def verifier_textes_jamais_coupes(page):
    """Vérifie qu'une amorce ou une proposition trop longue n'est pas écrite à moitié : le champ reste tel quel, et on le dit."""
    champ = '.resultatsAppreciationChamp[data-eleve="Chloé"][data-cle-appreciation="francais"]'
    ecrit = await page.input_value(f"{champ} textarea")
    presque_plein = "Texte presque plein. ".ljust(595, "x")
    await page.fill(f"{champ} textarea", presque_plein)
    await page.locator(f"{champ} .resultatsAmorceChoix").select_option(index=1)
    await page.wait_for_timeout(150)
    verifier(
        await page.input_value(f"{champ} textarea") == presque_plein
        and "ne tient pas dans le champ (600 caractères au plus)" in (await page.text_content(".toast") or ""),
        "amorce trop longue : champ changé, ou rien ne le dit",
    )
    await page.click(".toast button")
    await page.click(f"{champ} .resultatsProposer")
    await page.click('.resultatsPropositionAffichee [data-action-proposition="ajout"]')
    await page.wait_for_timeout(150)
    verifier(
        await page.input_value(f"{champ} textarea") == presque_plein
        and await page.locator(".resultatsPropositionAffichee").count() == 1
        and await page.locator(".toast").count() == 1,
        "proposition trop longue : champ changé, ou proposition perdue",
    )
    await page.click(".toast button")
    # avec de la place, elle s'ajoute en entier
    await page.fill(f"{champ} textarea", "Un début.")
    proposition = (await page.text_content(".resultatsPropositionAffichee .resultatsPropositionTexte") or "").strip()
    await page.click('.resultatsPropositionAffichee [data-action-proposition="ajout"]')
    verifier(await page.input_value(f"{champ} textarea") == f"Un début. {proposition}", "proposition ajoutée en entier")
    # une proposition ouverte sur un champ vide, puis du texte écrit : le bouton change aussitôt, et Ctrl+Z rend le texte remplacé
    await page.fill(f"{champ} textarea", "")
    await page.click(f"{champ} .resultatsProposer")
    utiliser = page.locator('.resultatsPropositionAffichee [data-action-proposition="mettre"]')
    verifier(await utiliser.text_content() == "Utiliser", "proposition ouverte sur un champ vide")
    await page.locator(f"{champ} textarea").press_sequentially("Écrit après.")
    verifier(
        await utiliser.text_content() == "Remplacer mon texte",
        "texte écrit après l'ouverture : le bouton ne le dit pas",
    )
    await utiliser.click()
    verifier(
        await page.input_value(f"{champ} textarea") != "Écrit après."
        and await page.locator(".resultatsPropositionAffichee").count() == 0,
        "remplacer mon texte : pas fait, ou proposition restée ouverte",
    )
    await page.locator(f"{champ} textarea").press("ControlOrMeta+z")
    verifier(await page.input_value(f"{champ} textarea") == "Écrit après.", "Ctrl+Z ne rend pas le texte remplacé")
    await page.fill(f"{champ} textarea", ecrit)
    await page.wait_for_timeout(500)


async def verifier_amorces_de_la_generale(page):
    """Vérifie que les phrases suivent le positionnement qu'on vient de choisir : amorces de la générale, proposition ouverte."""
    await page.click('[data-mode-appreciation="eleve"]')
    await page.click('[data-eleve-appreciation="Alice"]')
    bilan = "[...document.querySelectorAll('[data-cle-appreciation=\"g\"] optgroup')].map(g => g.label).find(l => l.startsWith('Bilan · positionnement'))"
    positions = page.locator('.resultatsPosition[data-cle-appreciation="francais"] select')
    champ = '.resultatsAppreciationChamp[data-cle-appreciation="francais"]'
    await page.click(f"{champ} .resultatsProposer")
    propositions = []
    for position in ("NA", "D"):
        await positions.select_option(position)
        titre = await page.evaluate(bilan)
        verifier(titre == f"Bilan · positionnement {position}", f"amorces de la générale, {position} choisi : {titre}")
        propositions.append(await page.text_content(f"{champ} .resultatsPropositionTexte") or "")
        attendue = await page.evaluate("Propositions.proposer('Alice', 'francais', 2).texte")
        verifier(propositions[-1].strip() == attendue, f"proposition ouverte, {position} choisi : {propositions[-1]}")
    verifier(propositions[0] != propositions[1], "la proposition ouverte ne suit pas le positionnement")
    await page.click(f'{champ} [data-action-proposition="x"]')
    await page.click('[data-mode-appreciation="disc"]')
    await page.wait_for_timeout(500)


async def verifier_supprimer_les_remarques(page, resultat, champ_general):
    """Vérifie la suppression d'une remarque puis de toutes celles de la page."""
    # supprimer une remarque (sans bandeau ; Ctrl+Z dans la case la remet), puis toutes celles de la page (avec confirmation)
    await page.click(
        '.resultatsAppreciationChamp[data-eleve="Bruno"][data-cle-appreciation="francais"] .seanceSupprimer'
    )
    await page.wait_for_timeout(400)
    verifier(
        await page.evaluate(
            "!Resultats.appr(2, 'Bruno').disciplines.francais && document.querySelector('.resultatsAppreciationChamp[data-eleve=\"Bruno\"][data-cle-appreciation=\"francais\"]').classList.contains('vide')"
        ),
        "remarque supprimée",
    )
    verifier(await page.evaluate("!document.querySelector('.toast')"), "aucun message en bandeau")
    await page.keyboard.press("Control+z")
    await page.wait_for_timeout(400)
    verifier(
        await page.evaluate("Resultats.appr(2, 'Bruno').disciplines.francais") == "Lecture fluide.",
        "suppression annulée",
    )
    await page.click("[data-supprimer-tous]")
    await page.wait_for_timeout(250)
    verifier(
        "remarques" in (await page.text_content(".fenetreDialogue") or ""),
        "confirmation de la suppression de toutes les remarques",
    )
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(500)
    resultat = await page.evaluate("eleves().map(e => Resultats.appr(2, e)?.disciplines?.francais || '')")
    verifier(
        all(x == "" for x in resultat)
        and await page.locator(".resultatsAppreciationChamp.vide").count() == len(resultat),
        f"toutes les remarques supprimées : {resultat}",
    )
    champ_general = await page.evaluate("Propositions.proposer('Alice', 'g', 2)")
    verifier(
        champ_general
        and len(champ_general["texte"]) > 40
        and any("Par discipline" in x for x in champ_general["raisons"]),
        f"proposition générale : {champ_general}",
    )
    return resultat


async def verifier_vie_affective_sans_brouillon(page):
    """Vérifie que Glacis n'écrit aucun brouillon en vie affective et le dit, seul champ par champ ou pour tous à la fois."""
    await page.evaluate(
        """(() => { const donnees = Resultats.donnees();
        donnees.competences.push({ id: "essai-intime", lib: "Parler de l'intimité", disc: "evar", dom: "", prog: "cp-va2", per: [] });
        Resultats.poser("essai-intime", "Alice", "NA"); Resultats.discA = "evar"; Resultats.rendre(); })()"""
    )
    await page.wait_for_timeout(200)
    champ = '.resultatsAppreciationChamp[data-eleve="Alice"][data-cle-appreciation="evar"]'
    explication = "Glacis n'écrit pas de brouillon en vie affective"
    # aucune phrase toute prête non plus : pas de menu « Amorces », et choisir un positionnement ne cherche pas ce menu
    verifier(
        await page.locator(f"{champ} .resultatsAmorceChoix").count() == 0
        and await page.locator(f"{champ} .resultatsProposer").count() == 1,
        "vie affective : le menu « Amorces » est encore affiché",
    )
    position = page.locator('.resultatsPosition[data-eleve="Alice"][data-cle-appreciation="evar"]')
    for choix, pastille in (("A", "A"), ("", "NA")):
        await position.locator("select").select_option(choix)
        affiche = await position.locator(".resultatsPositionPastille").text_content()
        verifier(affiche == pastille, f"vie affective, positionnement « {choix} » : {affiche}")
    await page.click(f"{champ} .resultatsProposer")
    panneau = await page.text_content(f"{champ} .resultatsPropositionAffichee") or ""
    verifier(
        explication in panneau and await page.locator(f"{champ} [data-action-proposition]").count() == 1,
        f"vie affective : {panneau}",
    )
    await page.click(f'{champ} [data-action-proposition="x"]')
    await page.click("[data-proposer-tous]")
    await page.wait_for_timeout(200)
    verifier(
        await page.locator(".fenetreDialogue").count() == 0
        and explication in (await page.text_content(".toast") or ""),
        "vie affective : « proposer pour les champs vides » ne dit pas pourquoi il n'écrit rien",
    )
    await page.click(".toast button")
    # la page d'un élève : les autres disciplines ont leur brouillon, la vie affective reste vide, et la fenêtre le dit
    await page.click('[data-mode-appreciation="eleve"]')
    await page.click('[data-eleve-appreciation="Alice"]')
    await page.click("[data-proposer-tous]")
    await page.wait_for_timeout(200)
    verifier(
        "La vie affective reste à écrire avec vos mots." in (await page.text_content(".fenetreDialogue") or ""),
        "la fenêtre ne dit pas que la vie affective est laissée",
    )
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(500)
    ecrites = await page.evaluate("Resultats.appr(2, 'Alice')")
    verifier(
        len(ecrites["disciplines"].get("francais", "")) > 20
        and not ecrites["disciplines"].get("evar")
        and "affective" not in ecrites["generale"],
        f"brouillons d'un élève : {ecrites}",
    )
    await page.evaluate(
        """(() => { const donnees = Resultats.donnees(), appreciation = Resultats.appr(2, "Alice");
        donnees.competences.pop(); delete donnees.evals["essai-intime"];
        appreciation.generale = ""; appreciation.disciplines = {};
        Resultats.discA = "francais"; Resultats.ecrire(); Resultats.rendre(); })()"""
    )
    await page.click('[data-mode-appreciation="disc"]')
    await page.wait_for_timeout(500)


async def verifier_reglages(page):
    """Vérifie les réglages : notation, coefficients, périodes ; plus aucune information d'élève n'est demandée."""
    verifier(
        await page.locator("#vueResultats", has_text="LSU").count() == 0
        and await page.locator(".resultatsAccompagnements").count() == 0,
        "fenêtre « Livret (LSU) » encore proposée",
    )
    # ⚙ réglages : notation (exemples cohérents), coefficients, périodes calquées
    await page.click("#resultatsReglages")
    await page.wait_for_timeout(250)
    exemples = await page.evaluate(
        "[...document.querySelectorAll('#resultatsReglagesExemples .resultatsExemple')].map(x => x.textContent.replace(/\\s+/g, ''))"
    )
    verifier("A+PA→60%→PA" in exemples and "A→80%→A" in exemples, f"exemples de notation : {exemples}")
    await page.fill("#resultatsSeuilA", "20")
    await page.wait_for_timeout(100)
    verifier(
        await page.locator("#resultatsReglagesErreur:not(.hidden)").count() == 1, "seuils incohérents non signalés"
    )
    await page.fill("#resultatsSeuilA", "65")
    await page.check("#resultatsReglagesCoefficients")
    verifier(await page.input_value("#resultatsReglagesLangue") == "anglais", "langue vivante : l'anglais par défaut")
    await page.select_option("#resultatsReglagesLangue", "allemand")
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate("[Store.get('resultats').reglages.langue, Resultats.reg().langue]") == ["allemand"] * 2,
        "langue vivante enregistrée",
    )
    lsu = await page.evaluate("[Resultats.lsu(), Resultats.reg().coef]")
    verifier(
        lsu == [{"nombrePeriodes": 5}, True],
        f"livret et réglages : {lsu}",
    )
    k = await page.evaluate(
        """(() => { const C = [{id:'k1', coef:3}, {id:'k2', coef:1}], d = Resultats.donnees(); d.evals.k1 = {Alice:{code:'NA'}}; d.evals.k2 = {Alice:{code:'D'}};
      const b = Resultats.bilanDe('Alice', C); delete d.evals.k1; delete d.evals.k2; return [Math.round(b.pourcentage * 100), b.positionnement, Resultats.niveau(.6), Resultats.niveau(.65)]; })()"""
    )
    verifier(k == [25, "NA", "PA", "A"], f"coefficients et niveaux : {k}")


async def verifier_notation_personnalisee(page, resultat):
    """Vérifie la notation personnalisée : modèle « Feu tricolore », clavier, Excel."""
    # notation personnalisée : modèle « Feu tricolore » (sigles R, O, V, B, couleurs), clavier, Excel
    await page.click("#resultatsReglages")
    await page.wait_for_timeout(250)
    await page.click('.fenetreDialogue [data-mod="2"]')
    await page.wait_for_timeout(100)
    verifier(
        "V" in await page.text_content('.fenetreDialogue tr[data-code-reglage="A"] .reglageApercu'), "aperçu du sigle"
    )
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(300)
    resultat = await page.evaluate(
        """(async () => { const R = Resultats, c = R.comps('francais', 0)[0], f = await lireXlsx(await ResultatsExcel.classeur().arrayBuffer()), F = f["Français"];
      const avant = R.codeDe(c.id, 'Bruno'); F[3][1] = "r"; ResultatsExcel.appliquer(f); const apres = R.codeDe(c.id, 'Bruno'); R.poser(c.id, 'Bruno', avant);
      return [R.sig('A'), R.touches().v, R.touches().r, F[2][1], apres, !!document.querySelector('#rsCssCodes').textContent.includes('[data-code-resultat="NA"]')]; })()"""
    )
    verifier(
        resultat[0] == "V"
        and resultat[1] == "A"
        and resultat[2] == "NA"
        and resultat[3] in ("R", "O", "V", "B", "Abs")
        and resultat[4] == "NA"
        and resultat[5],
        f"notation personnalisée : {resultat}",
    )
    await page.click("#resultatsReglages")
    await page.wait_for_timeout(250)
    await page.click(".fenetreDialogue [data-def]")
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate("Resultats.sig('A') === 'A' && !Object.keys(Resultats.reg().couleurs).length"),
        "retour au modèle du livret",
    )
    await page.evaluate(
        "(() => { const r = Resultats.reg(); r.calquer = true; Resultats.lsu().nombrePeriodes = 3; Resultats.vue = 'saisie'; Resultats.rendre(); })()"
    )
    await page.wait_for_timeout(200)
    periodes = await page.evaluate(
        "[...document.querySelectorAll('#resultatsSousOnglets [data-per]')].map(b => b.textContent)"
    )
    verifier(periodes == ["Toute l'année", "T1", "T2", "T3"], f"périodes calquées : {periodes}")
    await page.evaluate(
        "(() => { Resultats.reg().calquer = false; Resultats.reg().coef = false; Resultats.lsu().nombrePeriodes = 5; Resultats.vue = 'appr'; Resultats.modeAppreciations = 'eleve'; Resultats.eleve = 'Alice'; Resultats.rendre(); })()"
    )
    await page.wait_for_timeout(200)
    return resultat


async def verifier_pastilles(page, resultat, texte_proposition):
    """Vérifie les pastilles : vide, orange, vert."""
    # pastilles : vide = pas fini, orange = « à finir » (marqué par l'enseignant), vert = complet ; plus d'orange automatique
    cls = lambda: page.evaluate(
        "document.querySelector('[data-eleve-appreciation=\"Alice\"] .resultatsEtatAppreciation').className"
    )
    await page.locator('.resultatsAppreciationChamp[data-cle-appreciation="g"] textarea').fill("")
    await page.wait_for_timeout(200)
    verifier(await cls() == "resultatsEtatAppreciation", f"pastille sans appréciation générale : {await cls()}")
    await page.click("[data-fin]")
    await page.wait_for_timeout(200)
    await page.keyboard.type("revoir les maths")
    await page.keyboard.press("Enter")
    await page.wait_for_timeout(300)
    verifier(
        await cls() == "resultatsEtatAppreciation mi" and "revoir les maths" in await page.text_content("[data-rap]"),
        "marque « à finir »",
    )
    await page.click("[data-fin]")
    await page.wait_for_timeout(300)
    verifier(
        await cls() == "resultatsEtatAppreciation"
        and await page.evaluate("Resultats.appr(2, 'Alice').rappel === undefined"),
        "marque « à finir » non retirée",
    )
    await page.locator('.resultatsAppreciationChamp[data-cle-appreciation="g"] textarea').fill("Une bonne période.")
    await page.wait_for_timeout(500)
    texte_proposition = await page.evaluate(
        "(() => { const L = Resultats.lsu(); L.nombrePeriodes = 3; const r = [Resultats.perNom(1), Resultats.perLsuDe(2), Resultats.perLsuDe(4)]; L.nombrePeriodes = 5; return r; })()"
    )
    verifier(texte_proposition == ["T1", 1, 3], f"trimestres : {texte_proposition}")
    # bilan d'un élève avec ses appréciations ; classeur avec la feuille Appréciations
    await page.click('[data-vue-resultats="bilan"]')
    await page.click('[data-sous-vue-resultats="eleve"]')
    await page.click('[data-per="2"]')
    await page.wait_for_timeout(200)
    verifier(
        "Une bonne période."
        in (await page.text_content("#resultatsZoneDeTravail .resultatsBilanAppreciationGenerale") or ""),
        "appréciation générale absente du bilan",
    )
    await page.click("#resultatsImprimer")
    await page.wait_for_timeout(200)
    resultat = await page.evaluate("""(async () => {
      const f = await lireXlsx(await ResultatsExcel.classeur().arrayBuffer()), A = f["Appréciations"], i = A.findIndex(L => L[0] === "Alice" && L[1] === "P2"), j = A[0].indexOf("Français");
      const ok = i > 0 && A[i][2].startsWith("Une bonne période.");
      A[i][2] = "Revu dans Excel."; A[i][j] = "Très bien.";
      const b = ResultatsExcel.appliquer(f), a = Resultats.appr(2, "Alice");
      return [ok, b.appr, a.generale, a.disciplines.francais];
    })()""")
    verifier(resultat == [True, 2, "Revu dans Excel.", "Très bien."], f"appréciations et Excel : {resultat}")


async def verifier_banque_a_plusieurs_niveaux(navigateur, page, errs):
    """Vérifie la banque à plusieurs niveaux : le CE1 en plus du CP."""
    # banque à plusieurs niveaux : CE1 en plus du CP, attendu de maternelle par la recherche
    await page.click('[data-vue-resultats="saisie"]')
    await page.click('[data-mode="org"]')
    await page.click('[data-per="0"]')
    await page.click('[data-disc="tout"]')
    await page.click("#resultatsDepuisProgramme")
    await page.wait_for_timeout(300)
    await page.click('.fenetreDialogue [data-niveau-filtre="CE1"]')
    await page.wait_for_timeout(200)
    verifier(
        await page.locator(".resultatsBanqueLignes h4", has_text="CE1 · ").count() > 0,
        "les attendus de CE1 ne s'affichent pas",
    )
    (
        await page.click('.fenetreDialogue [data-discipline="hg"]')
        if await page.locator('.fenetreDialogue [data-discipline="hg"]').count()
        else None
    )
    await page.fill("#resultatsBanqueChampRecherche", "fractions")
    await page.wait_for_timeout(200)
    await page.locator(".resultatsBanqueLignes input").first.check()
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate("Store.get('resultats').competences.at(-1).niv") == "CE1"
        and await page.evaluate("Store.get('resultats').niveaux") == ["CP", "CE1"],
        "niveau de la compétence ajoutée",
    )
    verifier(await page.locator(".resultatsNiveau", has_text="CE1").count() >= 1, "pastille de niveau absente")
    n = await page.evaluate("[PROG_TOUT.length, ...RES_NIV.map(n => PROG_TOUT.filter(p => p.n === n).length)]")
    verifier(n[0] > 1200 and min(n[1:]) > 90, f"banque incomplète : {n}")
    # code : les résultats sont protégés
    await page.evaluate(
        "Code.empreinte('1234').then(h => { const p = Store.get('prefs'); p.codeHash = h; Store.set('prefs', p); Code.ouvert = false; })"
    )
    await page.wait_for_timeout(200)
    await page.click('.boutonLateral[data-act="journee"]')
    await page.click('.boutonLateral[data-act="resultats"]')
    await page.wait_for_timeout(300)
    verifier(await page.locator(".fenetreDialogue .codeSecretPave").count() == 1, "le code n'est pas demandé")
    print("erreurs:", errs or "aucune")
    await navigateur.close()


async def main():
    """Vérifie les résultats : compétences, export Excel, appréciations, amorces, livret, notation personnalisée, pastilles, banque à plusieurs niveaux."""
    async with async_playwright() as playwright:
        navigateur, page, errs = await ouvrir_les_resultats(playwright)
        await verifier_competence_libre(page)
        resultat = await verifier_export_excel(page)
        champ_general = await verifier_appreciations(page)
        resultat, texte_proposition = await verifier_amorces_et_propositions(page, resultat)
        await verifier_textes_jamais_coupes(page)
        await verifier_amorces_de_la_generale(page)
        resultat = await verifier_supprimer_les_remarques(page, resultat, champ_general)
        await verifier_vie_affective_sans_brouillon(page)
        await verifier_reglages(page)
        resultat = await verifier_notation_personnalisee(page, resultat)
        await verifier_pastilles(page, resultat, texte_proposition)
        await verifier_banque_a_plusieurs_niveaux(navigateur, page, errs)


asyncio.run(main())
