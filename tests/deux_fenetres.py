"""Outils communs aux scénarios « deux postes » de Préparer : deux fenêtres de Glacis ouvertes sur le même dossier, chacune
avec sa propre mémoire. « ici » est la fenêtre que l'on regarde ; « labas » est l'autre poste, qui enregistre pendant ce
temps. Elles partagent le dossier du navigateur (OPFS) : c'est le cas de deux ordinateurs sur un dossier synchronisé, sans
l'attente de la synchronisation. Prénoms fictifs. Employé par preparer_deux_postes.py et jour_deux_postes.py."""

from commun import url, verifier, jusqua

# une journée d'école : un moment libre de 14 h 30 à 16 h, chaque activité avec son identifiant (« lundi-maths »)
ACTIVITES = """jour => [['rituels','08:30','09:00','Rituels','rituel','etoile'], ['lecture','09:00','10:00','Lecture','francais','livre'],
  ['recre','10:00','10:15','Récréation','pause','soleil'], ['maths','10:15','11:00','Maths','maths','nombres'],
  ['anglais','11:00','11:30','Anglais','anglais','bulle'], ['sport','13:30','14:30','Sport','eps','ballon']]
  .map(([nom, debut, fin, titre, type, icone]) => ({id: jour + '-' + nom, debut, fin, titre, type, icone}))"""
POESIE = "{id:'POESIE', debut:'08:00', fin:'08:30', titre:'Poésie', type:'francais', icone:'livre'}"
TOASTS = "[...document.querySelectorAll('.toast')].map(t => t.textContent).join(' | ')"


async def ouvrir_les_deux_fenetres(navigateur, erreurs, instant="2026-11-05T10:40"):
    """Ouvre les deux fenêtres sur le même dossier, avec le même emploi du temps ; rend (ici, labas)."""
    contexte = await navigateur.new_context(viewport={"width": 1600, "height": 1000})
    fenetres = []
    for vider in (True, False):
        page = await contexte.new_page()
        page.on("pageerror", lambda e: erreurs.append(str(e)))
        await page.goto(f"{url()}?t={instant}")
        await page.click("#btnStart")
        await page.evaluate(
            """async vider => {
              const dossier = await navigator.storage.getDirectory(), jours = ['lundi', 'mardi', 'jeudi', 'vendredi'];
              if (vider) for await (const nom of dossier.keys()) await dossier.removeEntry(nom, {recursive: true});
              await Dossier.brancher(dossier);
              if (!vider) return;
              Store.set('eleves', {...Store.get('eleves'), liste: ['Alice', 'Bruno', 'Chloé'], horsTirage: [], niveaux: ['CP']});
              Store.set('edt', {version: 1, source: 'app', variantes: [],
                jours: Object.fromEntries(jours.map(jour => [jour, (ACTIVITES)(jour)]))});
              Store.set('cj', {jours: {}, imports: {}, bilans: {}});
              await Store.vider();
            }""".replace("ACTIVITES", ACTIVITES),
            vider,
        )
        fenetres.append(page)
    return fenetres


async def changer_labas(labas, changement):
    """L'autre poste relit le dossier, change l'emploi du temps (« e ») ou les jours préparés, et enregistre."""
    await labas.evaluate(
        """async () => {
          await Store.relireModifiees();
          const e = structuredClone(Store.get('edt'));
          (CHANGEMENT)(e);
          if (JSON.stringify(e) !== JSON.stringify(Store.get('edt'))) Store.set('edt', e);
          await Store.vider();
        }""".replace("CHANGEMENT", changement)
    )


async def relire_ici(ici):
    """Ce que Glacis fait chaque minute quand un autre poste est ouvert : relire ce que l'autre a enregistré."""
    return await ici.evaluate("Store.relireModifiees()")


async def attendre_l_enregistrement(page):
    """Attend que le geste soit fini et que tout soit écrit dans le dossier."""
    await page.wait_for_timeout(300)
    await page.evaluate("Store.vider()")


async def emploi_du_temps(page, jour):
    """Les activités d'un jour de l'emploi du temps : « Maths 10:15-11:00 »."""
    return await page.evaluate(
        "jour => Store.get('edt').jours[jour].map(({titre, debut, fin}) => `${titre} ${debut}-${fin}`)", jour
    )


def carte(jour, titre):
    """La carte d'une activité dans la grille (Emploi du temps, ou La semaine pour une date « AAAA-MM-JJ »)."""
    attribut = "data-date-jour" if jour[0].isdigit() else "data-jour-semaine"
    return f'.grilleJour[{attribut}="{jour}"] .grilleCarte:has(.grilleCarteTitre:text-is("{titre}"))'


async def centre_de(page, selecteur):
    """Un point où saisir une carte : au milieu de sa largeur, près de son bord haut."""
    boite = await page.locator(selecteur).first.bounding_box()
    return boite["x"] + boite["width"] / 2, boite["y"] + min(10, boite["height"] / 3)


async def appuyer_et_bouger(page, selecteur):
    """Saisit une carte et commence à la glisser, sans la lâcher ; rend la hauteur où elle a été saisie."""
    x, y = await centre_de(page, selecteur)
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 8, y + 8, steps=3)
    return y


async def lacher_a(page, prise, jour, depuis, vers):
    """Lâche la carte saisie à la hauteur « prise » dans la colonne du jour, pour que l'activité qui commençait à
    « depuis » commence à « vers »."""
    attribut = "data-date-jour" if jour[0].isdigit() else "data-jour-semaine"
    x, _ = await centre_de(page, f'.grilleJour[{attribut}="{jour}"]')
    y = await page.evaluate(
        """([prise, depuis, vers]) => {
          const haut = $('.grilleCorpsDuJour').getBoundingClientRect().top, axe = EdtGrille.L;
          return haut + axe.y(axe.minutes(prise - haut) + minutesDepuisMinuit(vers) - minutesDepuisMinuit(depuis));
        }""",
        [prise, depuis, vers],
    )
    await page.mouse.move(x, y, steps=8)
    await page.mouse.up()
    await attendre_l_enregistrement(page)


async def fermer_les_messages(page):
    """Retire les messages passagers, pour ne lire que ceux du geste suivant."""
    await page.evaluate("document.querySelectorAll('.toast').forEach(message => message.remove())")


async def verifier_le_message(page, morceau, quoi):
    """Un message passager contenant « morceau » s'affiche."""
    verifier(
        await jusqua(page, f"({TOASTS}).includes({morceau!r})", 3000),
        f"{quoi} : message attendu « {morceau} », lu : {await page.evaluate(TOASTS)}",
    )
