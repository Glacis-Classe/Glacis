"""Les gestes de la classe où un prénom s'écrit (tests/eleve_temoin.py) : l'enseignant les fait à l'écran, un par un.

Une écriture neuve d'un prénom demande un geste ici : le scénario refuse une écriture qu'aucun geste ne joue. Les panneaux
sont fermés entre deux gestes, pour que chacun s'ouvre dans son état de départ."""

from classeur_excel import dans_excel
from commun import ecrire_dans_le_dialogue, jusqua
from eleve_temoin_classe import TEMOIN

JOUR = "2026-11-10"  # un mardi de classe
PUCE = f'[data-eleve="{TEMOIN}"]'
FERMER = "Object.keys(Panneaux.ouverts || {}).forEach(nom => Panneaux.fermer(nom)); document.querySelectorAll('.panel').forEach(p => p.id && Panneaux.fermer(p.id.replace('panneau-', '')))"


async def ouvrir(page, expression):
    """Ferme ce qui est ouvert, puis ouvre un écran par sa fonction."""
    await page.evaluate(f"() => {{ {FERMER} }}")
    await page.evaluate(f"() => {{ {expression}; }}")
    await page.wait_for_timeout(300)


async def confirmer(page):
    """« OK » dans la petite fenêtre de question."""
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(200)


async def rang_du_temoin(page):
    """Sa ligne dans « Élèves de la classe »."""
    return await page.evaluate(f"eleves().indexOf('{TEMOIN}')")


async def ouvrir_la_liste(page):
    """Ouvre « Élèves de la classe »."""
    await ouvrir(page, "Crochets.annoncer('classe:ouvrir')")


async def tirer_et_grouper(page):
    """Tirage au sort (deux élèves de son niveau, elle d'abord, au premier tour), groupes du jour."""
    await ouvrir(page, "Tirage.ouvrir('tirage')")
    for reglage in ('[data-nombre-tires="2"]', '[data-tirage-niveau="CE1"]', "#tirageNouveauTour"):
        await page.click(reglage)
    await page.click(f"#tirageEleves button:text-is('{TEMOIN}')", button="right")
    await page.click("#btnTirer")
    await jusqua(page, f"Store.get('tirage').passes.includes('{TEMOIN}')")
    # « déjà passée » se retire et se remet d'un clic
    for passee in ("false", "true"):
        await jusqua(page, "!document.querySelector('#btnTirer').disabled")
        await page.click(f"#tirageEleves button:text-is('{TEMOIN}')")
        await jusqua(page, f"Store.get('tirage').passes.includes('{TEMOIN}') === {passee}")
    await ouvrir(page, "Tirage.ouvrir('groupes')")
    await page.click("#groupesLancer")
    await page.wait_for_timeout(200)


async def regler_les_groupes(page):
    """Règles des groupes : placée à la main, jamais avec Bruno ; puis de nouveaux groupes et un échange."""
    await page.click(".boutonReglagesPanneau")
    await page.wait_for_timeout(300)
    await page.click(f'[data-eleve-exclu="{TEMOIN}"]')
    await page.select_option("#groupesRegleElevePremier", TEMOIN)
    await page.select_option("#groupesRegleEleveSecond", "Bruno")
    await page.click("#groupesRegleAjouter")
    await page.click(".boutonReglagesPanneau")
    await page.wait_for_timeout(300)
    await page.click("#groupesLancer")
    await page.wait_for_timeout(200)


async def donner_un_metier(page):
    """Métiers de la semaine : l'attribution de l'assistant annulée, un nouveau tirage, un moment « sans métier », puis
    l'élève témoin prend la place d'un autre."""
    await page.evaluate("Actions.trouver('metiers').annuler({ semaine: Metiers.semaine() })")
    await ouvrir(page, "Metiers.sansMetier()")
    for _ in range(2):  # une fois pour l'exclure, une fois pour la reprendre
        await page.click(f"#panneau-mtSans {PUCE}")
    await ouvrir(page, "Tirage.ouvrir('metiers')")
    await page.click("#metiersRefaireTirage")
    await confirmer(page)
    titulaire = page.locator(f".metiersGrille [data-poste]:not({PUCE})").first
    await titulaire.click()
    await page.wait_for_timeout(300)
    await page.click(f"#panneau-remplacementMetier {PUCE}")
    await page.wait_for_timeout(200)


async def chronometrer_une_lecture(page):
    """Fluence : deux mesures d'une minute de lecture, la seconde supprimée."""
    for _ in range(2):
        await page.evaluate(
            f"""() => {{ Fluence.retablir({{ eleve: '{TEMOIN}', etat: 'res', debut: 0, fin: 0, ecoule: 60, erreurs: new Set() }});
          Fluence.enregistrer(); }}"""
        )
        await page.wait_for_timeout(100)
    await page.evaluate("Fluence.supprimerMesure(Store.get('fluence').mesures.at(-1).id)")


async def noter_les_resultats(page):
    """Résultats : une case de la grille, une appréciation, le classeur Excel ; puis deux saisies faites dans Excel que Glacis ne prend
    pas et met à vérifier (un sigle inconnu, un texte changé aussi dans Glacis)."""
    await ouvrir(page, "Resultats.choisirVue('saisie'); Resultats.ouvrir()")
    rang = await rang_du_temoin(page)
    await page.click(f'.resultatsCellule[data-rang-eleve="{rang}"][data-rang-competence="0"]')
    await page.click('[data-vue-resultats="appr"]')
    await page.wait_for_timeout(300)
    await page.click('[data-mode-appreciation="disc"]')
    await page.click('[data-discipline-appreciation="francais"]')
    await page.wait_for_timeout(200)
    champ = f'.resultatsAppreciationChamp{PUCE}[data-cle-appreciation="francais"] textarea'
    await page.fill(champ, f"{TEMOIN} lit avec entrain.")
    await page.wait_for_timeout(400)
    await page.evaluate("ResultatsExcel.ecrire(true)")
    await page.evaluate(
        dans_excel(f"""const {{ id }} = Resultats.donnees().competences[0], textes = feuilles['Appréciations'],
          notes = Object.values(feuilles).find(lignes => lignes[1]?.[0] !== id && lignes[1]?.includes(id)),
          francais = textes[0].indexOf('Français');
      notes.find(ligne => ligne?.[0] === '{TEMOIN}')[notes[1].indexOf(id)] = 'à revoir';
      textes.find(ligne => /entrain/.test(ligne?.[francais]))[francais] = '{TEMOIN} lit avec plaisir.'""")
    )
    await page.fill(champ, f"{TEMOIN} lit avec beaucoup d'entrain.")
    await page.wait_for_timeout(400)
    await page.evaluate("ResultatsExcel.synchroniser()")
    await jusqua(page, "ResultatsExcel.aVerifier.length === 2")


async def placer_dans_la_classe(page):
    """Plan de classe : gauchère, une règle, le placement automatique (qui retient les voisins)."""
    await ouvrir(page, "afficherVue('preparer'); Preparer.ouvrir('plan')")
    await page.wait_for_timeout(500)
    await page.evaluate("document.querySelector('.planGauchers').open = true")
    await page.click(f'label.pastilleChoix:has([data-gaucher="{TEMOIN}"])')
    await page.select_option("#planRegleType", "separer")
    await page.select_option("#planRegleEleveUn", TEMOIN)
    await page.select_option("#planRegleEleveDeux", "Bruno")
    await page.click("#planAjouterRegle")
    await page.wait_for_timeout(200)
    await page.select_option("#planRegleEleveUn", "Bruno")
    await page.select_option("#planRegleEleveDeux", TEMOIN)
    await page.click("#planAjouterRegle")
    await page.click("#planPlacementAutomatique")
    await page.wait_for_timeout(1200)


async def enregistrer_une_seance(page):
    """Rituels : un problème qui cite l'élève est verrouillé, puis la séance est enregistrée."""
    await ouvrir(page, "Rituels.ouvrir('pb')")
    await page.wait_for_timeout(400)
    cite = await page.evaluate(
        f"""() => {{ for (let essai = 0; essai < 600; essai++) {{ Probleme.generer();
          if (Probleme.problemeCourant.texte.includes('{TEMOIN}')) {{ Probleme.rendre(); return true; }} }} return false; }}"""
    )
    await page.evaluate("RitMemo.verrouiller('pb', true)")
    await page.evaluate("() => { RitSeances.enregistrer(); }")
    await page.wait_for_timeout(400)
    await confirmer(page)
    return cite


async def ranger_les_prenoms(page):
    """« Mon ordre » dans l'appel : l'élève témoin y monte d'un rang."""
    await ouvrir(page, "PanneauAppel.ouvrir()")
    await page.click("#panneau-appel .boutonReglagesPanneau")
    await page.check('[name="ordreChoix-appel"][value="defini"]')
    await page.click(f'[data-prenom-range="{TEMOIN}"] [data-sens="haut"]')


async def compter_la_cantine(page):
    """Cantine : la liste du jour, mémorisée et validée ; une inscription à l'avance."""
    await ouvrir(page, "Cantine.ouvrir()")
    if not await page.evaluate(f"(Cantine.liste() || []).includes('{TEMOIN}')"):
        await page.click(f"#cantineEtiquettes button:text-is('{TEMOIN}')")
    await page.click("#cantineListeMemoriser")
    await page.click("#cantineValider")
    await page.evaluate(f"Cantine.inscrire(dateDuTexte('2026-11-17'), ['Bruno', '{TEMOIN}'])")


async def faire_l_appel(page):
    """Appel : absente le matin (motif, remplacée dans son métier), en retard l'après-midi, absence prévue avec une note."""
    await ouvrir(page, "PanneauAppel.ouvrir()")
    await page.click(f"#appelNoms {PUCE}")
    await page.select_option(f'[data-motif-eleve="{TEMOIN}"]', "Motif donné")
    await page.click("#appelValider")
    await page.click('[data-demi-journee="apm"]')
    await page.click("#appelValider")
    await page.click(f'[data-ret="{TEMOIN}"]')
    await page.click("#appelPrevoir")
    await page.select_option("#appNom", TEMOIN)
    await page.fill("#appDebut", "2026-11-12")
    await page.fill("#appFin", "2026-11-12")
    await page.fill("#appNote", f"{TEMOIN} va chez le dentiste.")
    await confirmer(page)
    await ouvrir(page, "Tirage.ouvrir('metiers')")
    await page.click(f'[data-eleve-a-remplacer="{TEMOIN}"]')
    await page.wait_for_timeout(200)


async def ecrire_le_bilan(page):
    """Bilan : la note d'une activité, le bilan de la semaine, les rapports, le message du remplaçant."""
    await ouvrir(page, "afficherVue('journee'); Deroule.note(0, creneaux(maintenant())[0])")
    await ecrire_dans_le_dialogue(page, f"{TEMOIN} confond « b » et « d ».")
    await confirmer(page)
    await page.evaluate(f"JourneeFaites.ecrire(dateDuTexte('{JOUR}'))")
    await ouvrir(page, f"Rapport.ouvrir(lundiDe(dateDuTexte('{JOUR}')))")
    await page.fill("#rapportBilan", f"Revoir {TEMOIN} et ses parents.")
    await page.press("#rapportBilan", "Tab")
    await page.wait_for_timeout(400)
    await ouvrir(page, "Remplacant.infos('message')")
    await page.fill("#remplacantMessage", f"{TEMOIN} a perdu une dent.")
    await page.fill("#remplacantRelais", f"Surveiller {TEMOIN} à la récréation.")


async def regler_dans_la_liste(page):
    """« Élèves de la classe » : date d'entrée, niveau, hors du tirage, sans métier."""
    await ouvrir_la_liste(page)
    rang = await rang_du_temoin(page)
    await page.fill(f'[data-date-entree="{TEMOIN}"]', "2026-09-02")
    await page.select_option(f'[data-niveau-eleve="{TEMOIN}"]', "CE1")
    for attribut in ("data-tirage-exclu", "data-metier-exclu"):
        await page.click(f'label.boutonBascule:has([{attribut}="{rang}"])')
        await page.wait_for_timeout(150)


async def renommer(page, nouveau, ancien=TEMOIN):
    """Corrige un prénom dans la liste (celui de l'élève témoin par défaut)."""
    await ouvrir_la_liste(page)
    champ = f'[data-nom="{await page.evaluate(f"eleves().indexOf({ancien!r})")}"]'
    await page.fill(champ, nouveau)
    await page.press(champ, "Enter")
    await page.wait_for_timeout(1000)


async def retirer(page, dernier_jour):
    """L'élève témoin quitte la classe."""
    await ouvrir_la_liste(page)
    await page.click(f'[data-del="{await rang_du_temoin(page)}"]')
    await page.fill("#dernierJourDeLEleve", dernier_jour)
    await confirmer(page)


async def fin_de_la_recherche(page):
    """La fenêtre « Chercher un prénom » a fini : les textes, puis les sauvegardes. Rend ce qu'on y lit."""
    fini = "/sauvegarde/i.test((document.querySelector('#chercherPrenomSauvegardes')?.textContent || '').replace('Lecture des sauvegardes', ''))"
    await jusqua(page, f"!document.querySelector('.fenetreDialogue') && {fini}")
    return " ".join((await page.inner_text("#chercherPrenomReponse")).split())


async def effacer(page, bouton=f'[data-oub="{TEMOIN}"]'):
    """« Effacer… » dans les anciens élèves (ou cet autre bouton) : la question, puis la fenêtre qui montre ce qui reste. Rend ce
    qu'on y lit."""
    await page.click(bouton)
    await page.wait_for_selector(".fenetreDialogue [data-ok]")
    await page.click(".fenetreDialogue [data-ok]")
    return await fin_de_la_recherche(page)


async def effacer_les_copies(page):
    """« Effacer aussi les copies » : les sauvegardes, puis les fichiers abîmés, un par un. Rend ce qu'on lit à la fin."""
    await page.click("[data-effacer-les-copies]")
    await confirmer(page)
    await jusqua(page, "!document.querySelector('[data-effacer-les-copies]')")
    texte_lu = await fin_de_la_recherche(page)
    while await page.query_selector("[data-supprimer-fichier]"):
        restants = await page.evaluate("document.querySelectorAll('[data-supprimer-fichier]').length")
        await page.click("[data-supprimer-fichier]")
        await confirmer(page)
        await jusqua(page, f"document.querySelectorAll('[data-supprimer-fichier]').length < {restants}")
        texte_lu = await fin_de_la_recherche(page)
    return texte_lu


async def laisser_de_cote(page):
    """Un prénom que la liste a perdu : « Laisser de côté »."""
    await ouvrir_la_liste(page)
    await page.click(f'[data-prenom-sans-eleve="{TEMOIN}"] [data-laisser-de-cote]')
    await confirmer(page)


async def repondre_a_meme_eleve(page, reponse):
    """« Est-ce le même élève ? », si la question est posée : la même réponse (« oui », « non ») pour tous."""
    finie = "() => { window.arriveeFinie = false; Classe.changementEnCours.then(() => (window.arriveeFinie = true)); }"
    await page.evaluate(finie)
    await jusqua(page, "window.arriveeFinie || !!document.querySelector('.memeEleveLigne')")
    if not await page.query_selector(".memeEleveLigne"):
        return
    for choix in await page.query_selector_all(f'.memeEleveLigne [value="{reponse}"]'):
        await choix.check()
    await confirmer(page)


async def ajouter(page, prenom):
    """Ajoute un nouvel élève à la liste ; si Glacis connaît le prénom, c'est quelqu'un d'autre."""
    await ouvrir_la_liste(page)
    await page.fill("#classeNouvelEleve", prenom)
    await page.click("#classeAjouter")
    await repondre_a_meme_eleve(page, "non")
    await page.evaluate("Classe.changementEnCours")


async def reintegrer(page):
    """« Réintégrer » dans les anciens élèves."""
    await ouvrir_la_liste(page)
    await page.click(f'[data-rei="{TEMOIN}"]')
    await page.wait_for_timeout(300)


async def coller_une_nouvelle_liste(page, prenoms):
    """« Remplacer toute la liste (nouvelle année) » : les prénoms des deux listes sont ceux des mêmes élèves."""
    await ouvrir_la_liste(page)
    await page.click("#classeRemplacerListe")
    await page.wait_for_timeout(300)
    await page.fill(".fenetreDialogue textarea", "\n".join(prenoms))
    await confirmer(page)
    await repondre_a_meme_eleve(page, "oui")
    await page.evaluate("Classe.changementEnCours")
