"""Le volet d'autonomie : les consignes d'un niveau à côté des Tableaux ou des Rituels, pendant que l'enseignant y travaille
avec un autre. La languette se propose, le volet s'ouvre du côté du niveau et montre la même chose que l'écran en grand ;
masquer, remontrer, agrandir, changer de côté, fermer ; il se retire sur l'Accueil et revient ; rien ne déborde ; les fenêtres
réduites, le verrou, les niveaux de la classe qui changent ; les chiffres écrits en Numération, l'encre à côté du volet, un niveau
qui attend, l'aperçu d'un autre jour, l'impression ; une classe à un seul niveau ; une page trop étroite."""

import asyncio
from playwright.async_api import async_playwright
from commun import ecrire_dans_le_dialogue, lancer, url, verifier
from inventaire_journee import CHANGER, PLAN

CE1_SEULS = """({ 'Les dizaines': { enseignant: { CP: [{ avec: true }] } }, Copie: { enseignant: { CE1: [{ avec: false }] } } });
  rendreJournee(true)"""
CLASSE_DE_CP = """Store.set('eleves', { ...Store.get('eleves'), niveaux: ['CP'] });
  (%s)({ 'Les dizaines': { niveau: '', enseignant: { CP: [{ avec: false }] } } }); rendreJournee(true)"""
MONTRE = """racine => { const zone = document.querySelector(racine), texte = selecteur => zone.querySelector(selecteur)?.textContent.trim();
  return { niveau: texte('.pastilleNiveau'), mention: texte('.autonomieMention'), titre: texte('.titreActiviteChoisie'),
    temps: texte('.tempsAutonomie'), consignes: [...zone.querySelectorAll('.etapesAutonomie li')].map(ligne => ligne.textContent.trim()) }; }"""
PLACE = """(() => { const cadre = selecteur => document.querySelector(selecteur).getBoundingClientRect(), volet = cadre('#volet'),
    ecran = cadre('#main > .view:not(.hidden)');
  return { cote: !volet.width ? '' : volet.left > ecran.left ? 'droite' : 'gauche', part: volet.width / (volet.width + ecran.width),
    ecart: Math.min(Math.abs(volet.left - ecran.right), Math.abs(ecran.left - volet.right)), ecran: ecran.width }; })()"""
DEBORDE = """[...document.querySelectorAll('#volet *')].filter(element => { const place = element.getBoundingClientRect(),
    volet = document.querySelector('#volet').getBoundingClientRect();
  return place.width && (place.left < volet.left - 1 || place.right > volet.right + 1 || place.bottom > volet.bottom + 1); })
  .map(element => element.className || element.tagName)"""
LANGUETTE = "#languetteDuVolet:not(.hidden)"


def commande(nom):
    """Le sélecteur d'une commande du volet."""
    return f'#volet [data-commande-du-volet="{nom}"]'


async def toucher(page, selecteur):
    """Touche un bouton et laisse la page se redessiner."""
    await page.click(selecteur)
    await page.wait_for_timeout(300)


async def aller_aux_tableaux(page):
    """Va sur les Tableaux."""
    await page.evaluate("Tableau.ouvrir()")
    await page.wait_for_timeout(300)


async def la_languette_se_propose(page):
    """Personne en autonomie : rien au bord ; dès qu'un niveau l'est, sa languette, sans prendre de place au tableau."""
    await aller_aux_tableaux(page)
    largeur = (await page.evaluate(PLACE))["ecran"]
    verifier(await page.locator(LANGUETTE).count() == 0, "personne en autonomie : pas de languette")
    await page.evaluate(CHANGER + CE1_SEULS)
    await page.wait_for_selector(LANGUETTE, timeout=4000)
    texte = " ".join((await page.inner_text(LANGUETTE)).split())
    verifier(texte.startswith("CE1") and texte.endswith("min"), f"le niveau et ses minutes : {texte}")
    place = await page.evaluate(PLACE)
    verifier(place["cote"] == "" and place["ecran"] == largeur, "la languette ne prend pas de place au tableau")


async def les_memes_consignes_qu_en_grand(page):
    """Le volet s'ouvre du côté des CE1, sur un tiers ; agrandir montre la même chose, « À côté » y revient."""
    await toucher(page, LANGUETTE)
    place = await page.evaluate(PLACE)
    verifier(place["cote"] == "droite" and 0.31 < place["part"] < 0.35, f"les CE1 à droite, un tiers : {place}")
    verifier(await page.evaluate("vue") == "tab", "l'écran affiché reste celui des Tableaux")
    verifier(await page.evaluate(DEBORDE) == [], "rien ne sort du volet")
    dans_le_volet = await page.evaluate(MONTRE, "#volet")
    verifier(dans_le_volet["consignes"][:1] == ["Sors ton cahier"], f"les étapes de la copie : {dans_le_volet}")
    await toucher(page, commande("agrandir"))
    en_grand = await page.evaluate(MONTRE, "#vueAutonomie")
    verifier(en_grand == dans_le_volet, f"en grand, la même chose : {en_grand}")
    await toucher(page, "#boutonConsignesACote")
    place = await page.evaluate(PLACE)
    verifier(
        await page.evaluate("vue") == "tab" and place["cote"] == "droite",
        "« À côté » : retour au tableau, volet ouvert",
    )


async def masquer_quitter_revenir(page):
    """Masqué, il reste en languette ; sur l'Accueil il se retire, sur les Rituels il revient ; Échap ne le ferme que dedans."""
    await toucher(page, commande("masquer"))
    place = await page.evaluate(PLACE)
    verifier(place["cote"] == "" and await page.locator(LANGUETTE).count() == 1, "masqué : en languette")
    await toucher(page, LANGUETTE)
    await page.evaluate("afficherVue('journee')")
    await page.wait_for_timeout(300)
    accueil = await page.evaluate(PLACE)
    verifier(accueil["cote"] == "" and await page.locator(LANGUETTE).count() == 0, "l'Accueil ne l'accueille pas")
    await page.evaluate("Rituels.ouvrir()")
    await page.wait_for_timeout(300)
    verifier((await page.evaluate(PLACE))["cote"] == "droite", "il revient à côté des Rituels")
    await page.evaluate("document.activeElement.blur()")
    await page.keyboard.press("Escape")
    verifier((await page.evaluate(PLACE))["cote"] == "droite", "Échap ailleurs dans la page : il reste")
    await page.focus(commande("masquer"))
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(200)
    verifier((await page.evaluate(PLACE))["cote"] == "", "Échap dans le volet : il se replie")
    await toucher(page, LANGUETTE)


REGLAGES_REPLIES = """({ replies: document.querySelector('#ritReglages')?.closest('.replie') !== null,
  gardes: !!Store.get('prefs').rituels?.optionsRepliees })"""
LIGNES_D_ECRITURE = """(() => { const carte = document.querySelector('.mots'), ecran = document.querySelector('#vueRituels');
  return { dessins: [...carte.querySelectorAll('svg')].map(dessin => Math.round(dessin.getBoundingClientRect().width)),
    deborde: carte.scrollWidth > carte.clientWidth + 1, ecran: Math.round(ecran.getBoundingClientRect().width) }; })()"""


async def les_rituels_sur_deux_tiers(page):
    """À côté du volet, les réglages des Rituels se replient sans changer le choix gardé, et la cursive se refait à la
    largeur de sa carte, dans les deux sens."""
    replies = await page.evaluate(REGLAGES_REPLIES)
    verifier(replies == {"replies": True, "gardes": False}, f"les réglages repliés, le choix gardé intact : {replies}")
    await page.evaluate("""Store.set(Store.cleJour(), { ...jour(), rituel: { mot: 'lune', phrase: 'La lune brille.' } });
      Rituels.ouvrir('mot')""")
    await page.wait_for_timeout(400)
    etroit = await page.evaluate(LIGNES_D_ECRITURE)
    await toucher(page, commande("masquer"))
    large = await page.evaluate(LIGNES_D_ECRITURE)
    replies = await page.evaluate(REGLAGES_REPLIES)
    verifier(replies["replies"] is False, "le volet masqué, les réglages reviennent comme ils étaient")
    await toucher(page, LANGUETTE)
    revenu = await page.evaluate(LIGNES_D_ECRITURE)
    verifier(max(large["dessins"]) > max(etroit["dessins"]), f"l'écriture suit la place : {etroit} puis {large}")
    verifier(revenu == etroit and not revenu["deborde"], f"et se refait quand le volet revient : {revenu}")


async def ecrire_et_changer_de_cote(page):
    """Écrire une consigne depuis le volet ; chaque niveau a son côté, qu'un bouton inverse et que la classe garde."""
    await toucher(page, "#volet [data-ecrire-les-consignes]")
    await ecrire_dans_le_dialogue(page, "Sors ton ardoise\nÉcris la date")
    await toucher(page, ".fenetreDialogue [data-ok]")
    consignes = (await page.evaluate(MONTRE, "#volet"))["consignes"]
    verifier(consignes == ["Sors ton ardoise", "Écris la date"], f"la consigne écrite se montre : {consignes}")
    await toucher(page, '#volet [data-niveau-autonomie="CP"]')
    verifier((await page.evaluate(PLACE))["cote"] == "gauche", "les CP, premier niveau, à gauche")
    mention = (await page.evaluate(MONTRE, "#volet"))["mention"]
    verifier(mention == "Avec l'enseignant", f"et le volet dit avec qui ils sont : {mention}")
    await toucher(page, commande("cote"))
    verifier((await page.evaluate(PLACE))["cote"] == "droite", "le bouton l'envoie de l'autre côté")
    await toucher(page, '#volet [data-niveau-autonomie="CE1"]')
    verifier((await page.evaluate(PLACE))["cote"] == "gauche", "les CE1 ont pris l'autre")
    verifier(await page.evaluate("Store.get('prefs').voletDAutonomie") == {"inverse": True}, "gardé avec la classe")


async def fermer_jusqu_a_la_prochaine(page):
    """Fermer retire tout ; la même autonomie ne se repropose pas, la suivante si."""
    await toucher(page, commande("fermer"))
    await page.wait_for_timeout(1500)
    place = await page.evaluate(PLACE)
    verifier(place["cote"] == "" and await page.locator(LANGUETTE).count() == 0, "fermé : plus rien, même après")
    await une_autonomie_des_ce1(page)
    print("OK   une nouvelle autonomie se propose de nouveau")
    await page.evaluate(CHANGER + "({ Copie: { enseignant: { CE1: [{ avec: true }] } } })")
    await page.wait_for_selector("#languetteDuVolet.hidden", state="attached", timeout=4000)
    print("OK   plus personne en autonomie : la languette proposée se retire")


async def une_autonomie_des_ce1(page):
    """Les CE1 repassent avec l'enseignant, puis seuls : leur languette se propose de nouveau."""
    seul = "({ Copie: { enseignant: { CE1: [{ avec: %s }] } } })"
    await page.evaluate(CHANGER + seul % "true")
    await page.wait_for_timeout(1300)
    await page.evaluate(CHANGER + seul % "false")
    await page.wait_for_selector(LANGUETTE, timeout=4000)


CACHES = """[...document.querySelectorAll('#volet button')].filter(bouton => { const place = bouton.getBoundingClientRect();
    return [0.1, 0.5, 0.9].some(part => !bouton.contains(
      document.elementFromPoint(place.left + place.width * part, place.top + place.height / 2))); })
  .map(bouton => bouton.title || bouton.textContent.trim())"""
REDUIRE = """Minuteur.ouvrir(); Horloge.ouvrir(); Chrono.ouvrir();
  ['minuteur', 'horloge', 'chrono'].forEach(fenetre => Fenetres.reduire(fenetre))"""


async def les_fenetres_reduites_a_cote(page):
    """Les fenêtres réduites se rangent sous l'écran de travail : le volet, de chaque côté, garde tous ses boutons."""
    await toucher(page, LANGUETTE)
    await page.evaluate(REDUIRE)
    await page.wait_for_timeout(300)
    for cote in ("gauche", "droite"):
        verifier((await page.evaluate(PLACE))["cote"] == cote, f"le volet est à {cote}")
        verifier(await page.locator(".pastilleFenetre").count() == 3, "trois fenêtres réduites")
        caches = await page.evaluate(CACHES)
        verifier(caches == [], f"à {cote}, aucun bouton du volet n'est caché : {caches}")
        await toucher(page, commande("cote"))
    await page.evaluate("['minuteur', 'horloge', 'chrono'].forEach(fenetre => Panneaux.fermer(fenetre))")


async def le_verrou_et_les_niveaux(page):
    """Le verrou ferme la fenêtre où l'on écrivait une consigne, pas le volet : ce sont les consignes des élèves. La classe
    change de niveaux : un niveau qu'elle n'a plus ne se montre plus, et le volet passe du côté de ce qu'il montre."""
    avant = await page.evaluate(MONTRE, "#volet")
    await page.evaluate("""async () => {
      Store.set('prefs', { ...Store.get('prefs'), codeHash: await Code.empreinte('1234') }); Code.ouvrir(); }""")
    await toucher(page, "#volet [data-ecrire-les-consignes]")
    await ecrire_dans_le_dialogue(page, "Une consigne pas finie")
    await page.evaluate("Code.verrouillerPartout(), 0")
    await page.wait_for_function("!document.querySelector('.fenetreDialogue textarea')")
    verifier(await page.evaluate(MONTRE, "#volet") == avant, "verrouillé : le volet montre les mêmes consignes")
    await page.evaluate("Store.set('prefs', { ...Store.get('prefs'), codeHash: '' }); toutRafraichir()")
    await page.wait_for_selector(".fenetreDialogue")
    rendu = await page.locator(".fenetreDialogue").inner_text()
    verifier("Consignes : Copie" in rendu, f"la consigne pas finie est rendue avec le code : {rendu}")
    await toucher(page, ".fenetreDialogue button:has-text('Fermer')")
    niveaux = "niveaux => { Store.set('eleves', { ...Store.get('eleves'), niveaux }); toutRafraichir(); }"
    await page.evaluate(niveaux, ["CP", "CE2"])
    montre, place = await page.evaluate(MONTRE, "#volet"), await page.evaluate(PLACE)
    verifier(montre["niveau"] is None, f"les CE1 ne sont plus dans la classe : {montre}")
    verifier(place["cote"] == "droite", f"le côté de toute la classe : {place}")
    await page.evaluate(niveaux, ["CP", "CE1"])
    verifier((await page.evaluate(MONTRE, "#volet"))["niveau"] == "CE1", "les CE1 reviennent, leurs consignes aussi")
    await toucher(page, commande("fermer"))


CASES_LIBRES = (
    """[...document.querySelectorAll('#surfaceDuTableau input.celluleNombre:not(.tableauNumerationNombre *)')]"""
)
NUMERATION = f"""(() => {{ Tableau.ouvrir('maths'); {CASES_LIBRES}.forEach((champ, i) => (champ.value = i + 1)); Tableau.poserNombre(34);
  return {CASES_LIBRES}.map(champ => champ.value); }})()"""


async def les_chiffres_ecrits_restent(page):
    """Ce qu'on a écrit dans les cases libres de la Numération ne s'efface pas quand le volet s'ouvre, change de côté, se masque,
    ni quand on revient de l'écran en grand."""
    ecrits = await page.evaluate(NUMERATION)
    verifier(len(ecrits) > 1 and ecrits[0] == "1", f"des chiffres dans les cases libres : {ecrits}")
    gestes = (
        LANGUETTE,
        commande("cote"),
        commande("cote"),
        commande("agrandir"),
        "#boutonConsignesACote",
        commande("masquer"),
    )
    for geste in gestes:
        await toucher(page, geste)
    verifier(await page.evaluate(CASES_LIBRES + ".map(champ => champ.value)") == ecrits, "ils y sont toujours")
    await page.evaluate(
        "Tableau.regler(reglages => (reglages.type = 'blanc')); Tableau.rendre(); Tableau.ouvrir('maths')"
    )
    await page.wait_for_timeout(300)
    libres = await page.evaluate(CASES_LIBRES + ".map(champ => champ.value).join('')")
    verifier(libres == "", "un autre tableau entre-temps : les cases sont neuves")


DEUX_NOMBRES = (
    """(() => { Tableau.ouvrir('maths'); Tableau.poserNombre(27); Tableau.ajouterNombre(15); return 0; })()"""
)
SOMME = """(() => { const zone = document.querySelector('#surfaceDuTableau .tableauNumerationZone').getBoundingClientRect();
  const ligne = [...document.querySelectorAll('.ligneNumeration')].at(-1);
  return { ecrit: [...ligne.querySelectorAll('input')].map(champ => champ.value).join('|'), nombres: Tableau.nombres().join(),
    bandes: document.querySelectorAll('.couloirDuNombre').length, choisis: Manip.choisis.size, outil: Manip.mode,
    dehors: [...document.querySelectorAll('.pieceManipulable')].map(piece => piece.getBoundingClientRect())
      .filter(c => c.left < zone.left - 1 || c.right > zone.right + 1 || c.top < zone.top - 1 || c.bottom > zone.bottom + 1).length,
    prises: Manip.etat().items.filter(bloc => bloc.rang === 'u').length }; })()"""


async def la_somme_attend_son_echange(page):
    """Le volet ouvert, changé de côté puis masqué : douze unités attendent toujours leur paquet, dans leur bande ; les éléments
    sélectionnés et l'outil pris le restent."""
    await page.evaluate(DEUX_NOMBRES)
    await page.wait_for_timeout(300)
    await page.evaluate("Manip.additionner(Manip.etat().items); 0")
    await page.wait_for_timeout(300)
    pour_le_paquet = (
        "Manip.choisis = new Set(Manip.etat().items.slice(-4).map(bloc => bloc.id)); Manip.choisir('paquet'); 0"
    )
    await page.evaluate(pour_le_paquet)
    avant = await page.evaluate(SOMME)
    verifier(avant["ecrit"].endswith("3|12") and avant["bandes"] == 3 and not avant["dehors"], f"3 | 12 : {avant}")
    for geste in (LANGUETTE, commande("cote"), commande("cote"), commande("masquer")):
        await toucher(page, geste)
        verifier(await page.evaluate(SOMME) == avant, f"{geste} : {await page.evaluate(SOMME)}")


BORDS = """(() => { const cadre = selecteur => document.querySelector(selecteur).getBoundingClientRect();
  const volet = cadre('#volet'), ecran = cadre('#main > .view:not(.hidden)'), feuille = cadre('#coucheDeSurcouche'),
    palette = cadre('#coucheDeSurcouche .encrePalette');
  const aGauche = volet.left < ecran.left;
  return { ecart: Math.round(aGauche ? feuille.left - ecran.left : feuille.right - ecran.right),
    palette: !palette.width || (palette.left >= feuille.left && palette.right <= feuille.right) }; })()"""


async def l_encre_s_arrete_au_volet(page):
    """La feuille de l'encre posée sur l'écran s'arrête où le volet commence, des deux côtés, navigation épinglée ou non."""
    await page.evaluate("Rituels.ouvrir('flash'); ModeTBI.regler(true), 0")
    await toucher(page, LANGUETTE)
    for epinglee in (False, True):
        await page.evaluate("epinglee => document.body.classList.toggle('navRepliee', !epinglee)", epinglee)
        for _ in range(2):
            await toucher(page, "#capsuleEcrire")
            bords = await page.evaluate(BORDS)
            verifier(abs(bords["ecart"]) <= 1 and bords["palette"], f"navigation épinglée {epinglee} : {bords}")
            await page.keyboard.press("Escape")
            await toucher(page, commande("cote"))
    await page.evaluate("document.body.classList.add('navRepliee'); ModeTBI.regler(false), 0")
    await toucher(page, commande("masquer"))


SIX_ETAPES = "\\n".join(f"{rang}. Lis la phrase {rang}, puis recopie-la au propre" for rang in range(1, 7))
MESURE = """(() => { const liste = document.querySelector('#volet .etapesAutonomie');
  return { tient: liste.scrollHeight <= liste.clientHeight + 1, note: !document.querySelector('#volet .voletTropPetit').hidden,
    taille: parseFloat(liste.style.getPropertyValue('--taille-consigne')) }; })()"""


async def les_consignes_se_remesurent(page, taille):
    """La page devient plus basse, puis reprend sa hauteur : les consignes rapetissent, ou le volet dit qu'il en manque ; puis
    elles retrouvent leur taille."""
    await page.evaluate(
        "Store.set(Store.cleJour(), { ...jour(), consignes: {} }); "
        + CHANGER
        + "({ Copie: { contenu: '%s' } })" % SIX_ETAPES
    )
    await toucher(page, LANGUETTE)
    large = await page.evaluate(MESURE)
    for hauteur in (700, 560, 480):
        await page.set_viewport_size({"width": taille[0], "height": hauteur})
        await page.wait_for_timeout(1300)
        bas = await page.evaluate(MESURE)
        verifier(bas["tient"] != bas["note"], f"{hauteur} de haut : tout se lit, ou le volet le dit : {bas}")
    await page.set_viewport_size({"width": taille[0], "height": taille[1]})
    await page.wait_for_timeout(1300)
    verifier(await page.evaluate(MESURE) == large, f"la hauteur revenue, la taille aussi : {large}")


async def un_niveau_qui_attend(page):
    """Les CE1 ont fini avant les CP : le volet et l'écran en grand disent qu'ils attendent, jamais l'activité des CP."""
    await page.evaluate("Deroule.validerNiveau('CE1'); Deroule.validerNiveau('CE1'); rendreJournee(true)")
    await page.wait_for_timeout(1200)
    for racine in ("#volet", "#vueAutonomie"):
        texte = " ".join((await page.inner_text(racine)).split())
        verifier("CE1 En attente" in texte and "Ensuite : Lecture offerte" in texte, f"{racine} : {texte}")
        verifier("dizaines" not in texte, "rien de l'activité des CP")
        if racine == "#volet":
            verifier(await page.evaluate(DEBORDE) == [], "rien ne sort du volet")
            await toucher(page, commande("agrandir"))
    await toucher(page, '#vueAutonomie [data-niveau-autonomie="CP"]')
    verifier((await page.evaluate(MONTRE, "#vueAutonomie"))["titre"].startswith("Les dizaines"), "les CP ont la leur")
    await toucher(page, '#vueAutonomie [data-niveau-autonomie="CE1"]')
    await page.evaluate("Deroule.precedenteDuNiveau('CE1'); Deroule.precedenteDuNiveau('CE1'); rendreJournee(true)")
    await aller_aux_tableaux(page)


async def l_apercu_d_un_autre_jour(page):
    """L'aperçu d'un autre jour se dit dans le volet, et rien ne s'y écrit."""
    await page.evaluate("Apercu.ouvrir(new Date(2026, 10, 6))")
    await aller_aux_tableaux(page)
    await page.wait_for_timeout(1200)
    mention = (await page.evaluate(MONTRE, "#volet"))["mention"]
    verifier(mention == "Aperçu du vendredi 6", f"le jour montré se dit : {mention}")
    await toucher(page, "#volet [data-ecrire-les-consignes]")
    verifier(await page.locator(".fenetreDialogue").count() == 0, "aucune consigne à écrire pour un autre jour")
    await page.evaluate("Apercu.fermer()")
    await aller_aux_tableaux(page)
    await toucher(page, commande("fermer"))
    for geste in ("Apercu.ouvrir(new Date(2026, 10, 6))", "Apercu.fermer()"):
        await page.evaluate(geste)
        await aller_aux_tableaux(page)
        await page.wait_for_timeout(1200)
    verifier(await page.locator(LANGUETTE).count() == 0, "fermé avant l'aperçu, il ne se repropose pas après")


async def masquee_elle_suit_les_autonomies(page):
    """Masquée à la main, la languette reste, et passe à l'autre niveau quand c'est à lui de travailler seul."""
    await toucher(page, LANGUETTE)
    await toucher(page, commande("masquer"))
    await page.evaluate(
        CHANGER
        + "({ Copie: { enseignant: { CE1: [{ avec: true }] } }, 'Les dizaines': { enseignant: { CP: [{ avec: false }] } } })"
    )
    await page.wait_for_function("document.querySelector('#languetteDuVolet').innerText.startsWith('CP')", timeout=4000)
    print("OK   la languette masquée passe aux CP")
    await page.evaluate(CHANGER + CE1_SEULS)
    await page.wait_for_function(
        "document.querySelector('#languetteDuVolet').innerText.startsWith('CE1')", timeout=4000
    )


# les commandes de l'écran affiché sous la languette, même en partie ; un grand fond tactile n'est pas une commande
COUVERTES = """(() => { const languette = document.querySelector('#languetteDuVolet').getBoundingClientRect();
  return [...document.querySelectorAll('#main > .view:not(.hidden) :is(button, input, select, summary, [role=button])')].filter(commande => {
      const place = commande.getBoundingClientRect();
      return place.width && place.left < languette.right && place.right > languette.left
        && place.top < languette.bottom && place.bottom > languette.top && commande.checkVisibility({ visibilityProperty: true }); })
    .map(commande => commande.id || commande.title || commande.className); })()"""
ECRANS = """[...Rituels.liste().map(({ id }) => `Rituels.ouvrir('${id}')`),
  ...Object.keys(TYPES_TAB).map(type => `Tableau.ouvrir('${type}')`), "Tableau.ouvrir('maths'); Tableau.ajouterNombre(12)"]"""


async def la_languette_ne_cache_aucune_commande(page):
    """Sur chaque Tableau et chaque Rituel, des deux côtés : la languette est à côté des commandes, jamais dessus."""
    for cote, inverse in (("droite", "false"), ("gauche", "true")):
        await page.evaluate(
            "Store.set('prefs', { ...Store.get('prefs'), voletDAutonomie: { inverse: %s } }); toutRafraichir()"
            % inverse
        )
        for ecran in await page.evaluate(ECRANS):
            await page.evaluate(ecran + "; 0")
            await page.wait_for_timeout(200)
            couvertes = await page.evaluate(COUVERTES)
            verifier(couvertes == [], f"à {cote}, {ecran} : la languette cache {couvertes}")
    await page.evaluate("Tableau.changerLesNombres([12], 0)")
    await page.evaluate("Store.set('prefs', { ...Store.get('prefs'), voletDAutonomie: { inverse: true } }); 0")


# les deux niveaux valident ce qui leur reste avant la lecture offerte ; puis le déroulé du jour tel qu'il était
ENSEMBLE = """(() => { for (const niveau of ['CP', 'CP', 'CE1', 'CE1']) Deroule.validerNiveau(niveau); rendreJournee(true); })()"""
REVENIR = (
    "deroule => { Store.set(Store.cleJour(), { ...jour(), deroule: deroule ?? undefined }); rendreJournee(true); }"
)


async def une_activite_de_toute_la_classe(page):
    """Les deux niveaux arrivent ensemble à la lecture offerte, où rien n'est dit de l'enseignant : le volet resté ouvert ne
    dit plus « En autonomie » ; en languette, même masqué à la main, il se retire."""
    await toucher(page, LANGUETTE)
    avant = await page.evaluate("jour().deroule ?? null")
    await page.evaluate(ENSEMBLE)
    await page.wait_for_timeout(1200)
    for racine in ("#volet", "#vueAutonomie"):
        montre = await page.evaluate(MONTRE, racine)
        verifier(montre["titre"] == "Lecture offerte", f"{racine} suit la classe : {montre}")
        verifier(montre["mention"] == "Consignes", f"{racine} ne dit personne en autonomie : {montre}")
        if racine == "#volet":
            await toucher(page, commande("agrandir"))
    await toucher(page, "#boutonConsignesACote")
    await page.evaluate(REVENIR, avant)
    await page.wait_for_timeout(1200)
    montre = await page.evaluate(MONTRE, "#volet")
    verifier(montre["mention"] == "En autonomie", f"retour en arrière : les CE1 sont de nouveau seuls : {montre}")
    await toucher(page, commande("masquer"))
    await page.wait_for_timeout(1200)
    verifier(await page.locator(LANGUETTE).count() == 1, "masqué : la languette reste tant que les CE1 sont seuls")
    await page.evaluate(ENSEMBLE)
    await page.wait_for_timeout(1300)
    verifier(await page.locator(LANGUETTE).count() == 0, "toute la classe ensemble : plus de languette")
    await page.evaluate(REVENIR, avant)
    await page.wait_for_selector(LANGUETTE, timeout=4000)


async def rien_sur_le_papier(page):
    """La languette ne s'imprime pas."""
    await page.emulate_media(media="print")
    verifier(await page.locator("#languetteDuVolet").is_hidden(), "pas de languette sur le papier")
    await page.emulate_media(media="screen")


async def classe_a_un_niveau(page):
    """Une séance en autonomie dans une classe de CP : la languette, puis le volet, sans niveau ni bouton de niveau."""
    await page.evaluate(CLASSE_DE_CP % CHANGER)
    await aller_aux_tableaux(page)
    await page.wait_for_selector(LANGUETTE, timeout=4000)
    await toucher(page, LANGUETTE)
    montre = await page.evaluate(MONTRE, "#volet")
    verifier(
        montre["niveau"] is None and montre["mention"] == "Consignes", f"les consignes de toute la classe : {montre}"
    )
    verifier(await page.locator("#volet [data-niveau-autonomie]").count() == 0, "pas de bouton de niveau")


async def page_trop_etroite(page):
    """Vidéoprojecteur 4:3 : ni volet ni languette, l'écran garde sa place ; plus large, le volet revient."""
    await page.set_viewport_size({"width": 1024, "height": 768})
    await page.wait_for_timeout(300)
    place = await page.evaluate(PLACE)
    verifier(place["cote"] == "" and place["ecran"] > 980, f"en 1024 × 768, le tableau a toute la page : {place}")
    await page.evaluate("Autonomie.ouvrir(null)")
    verifier(await page.locator("#boutonConsignesACote").count() == 0, "« À côté » n'y est pas proposé")
    await aller_aux_tableaux(page)
    await page.set_viewport_size({"width": 1366, "height": 768})
    await page.wait_for_timeout(300)
    verifier((await page.evaluate(PLACE))["cote"] != "", "plus large : il revient")


async def une_taille(playwright, taille, erreurs):
    """Tout le parcours, dans une page de cette taille."""
    navigateur = await lancer(playwright)
    contexte = await navigateur.new_context(viewport={"width": taille[0], "height": taille[1]}, reduced_motion="reduce")
    page = await contexte.new_page()
    page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
    await page.goto(url() + "?t=2026-11-05T10:21")
    await page.click("#btnStart")
    await page.wait_for_timeout(600)
    await page.evaluate(PLAN)
    await la_languette_se_propose(page)
    await les_memes_consignes_qu_en_grand(page)
    await masquer_quitter_revenir(page)
    await les_rituels_sur_deux_tiers(page)
    await ecrire_et_changer_de_cote(page)
    await fermer_jusqu_a_la_prochaine(page)
    await une_autonomie_des_ce1(page)
    await masquee_elle_suit_les_autonomies(page)
    await rien_sur_le_papier(page)
    await la_languette_ne_cache_aucune_commande(page)
    await une_activite_de_toute_la_classe(page)
    await les_chiffres_ecrits_restent(page)
    await la_somme_attend_son_echange(page)
    await l_encre_s_arrete_au_volet(page)
    await les_consignes_se_remesurent(page, taille)
    await un_niveau_qui_attend(page)
    await l_apercu_d_un_autre_jour(page)
    await une_autonomie_des_ce1(page)
    await les_fenetres_reduites_a_cote(page)
    await le_verrou_et_les_niveaux(page)
    await classe_a_un_niveau(page)
    await page_trop_etroite(page)
    await navigateur.close()


async def main():
    """Le parcours sur un tableau interactif et sur un petit portable."""
    erreurs = []
    async with async_playwright() as playwright:
        await asyncio.gather(
            une_taille(playwright, (1920, 1080), erreurs), une_taille(playwright, (1366, 768), erreurs)
        )
    print("erreurs:", erreurs or "aucune")


asyncio.run(main())
