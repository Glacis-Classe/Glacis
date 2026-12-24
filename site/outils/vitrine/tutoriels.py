"""Les petits films des tutoriels de « Prise en main » : un film court et muet par étape.

Chaque tutoriel se tourne d'une traite dans la classe de démonstration ; `etape` coupe le film : la première image
d'une étape est donc la dernière de la précédente. Sur la page, un petit film attend figé sur sa première image (son
affiche), joue au clic et s'arrête sur sa dernière image.

Usage :
    python outils/vitrine/tutoriels.py numeration     un tutoriel (tous sans nom)
    BROUILLON=1 python outils/vitrine/tutoriels.py numeration    une image sur dix
    python outils/vitrine/tutoriels.py vignettes      l'image de chaque encadré, tirée des films
Résultat : _travail/tutoriels/<tutoriel>-<étape>.mp4 et son affiche .webp.
"""

import asyncio
import base64
import io
import math
import pathlib
import subprocess
import sys
import tempfile

from commun import DEMO, TRAVAIL
from film import BROUILLON, Film, commande_ffmpeg
from scenarios import FICHE, carte_de_l_activite, hasard_fixe, joindre_hors_champ

SORTIE = TRAVAIL / "tutoriels"
LARGEUR = 1600

# L'image de chaque encadré de la page : la fin d'un film, recadrée sur ce qui compte (étape, gauche, haut, largeur).
VIGNETTES = {
    "installer": ("dossier-2", 455, 55, 680),
    "eleves": ("eleves-3", 284, 60, 900),
    "emploi-du-temps": ("emploi-4", 90, 235, 960),
    "preparer-une-journee": ("journee-3", 110, 320, 900),
    "enregistrer-une-seance": ("seance-4", 90, 500, 620),
    "en-classe": ("classe-4", 100, 60, 1330),
    "sauvegarder": ("sauvegarde-3", 284, 45, 900),
    "calcul-mental": ("calcul-4", 285, 270, 1040),
    "page-de-cahier": ("lignages-4", 555, 170, 520),
    "tableau-blanc": ("blanc-4", 70, 90, 1250),
    "dizaines": ("numeration-3", 30, 225, 700),
    "operations-posees": ("operations-3", 175, 145, 1080),
    "geometrie": ("geometrie-6", 800, 205, 770),
    "lecture": ("lecture-5", 500, 280, 600),
}


class Tutoriel(Film):
    """Un film découpé en étapes : chacune a son dossier d'images, son MP4 et son affiche."""

    def __init__(self, nom, **options):
        """Même page que les films du site, prise directement à la largeur publiée (1280 × 1,25 = 1600)."""
        super().__init__(nom, echelle=LARGEUR / 1280, **options)
        self.etapes = []

    async def etape(self, numero):
        """Commence l'étape `numero` : sa première image est l'écran au repos, tel qu'on le verra figé."""
        self.dossier = TRAVAIL / "images" / f"{self.nom}-{numero}"
        self.dossier.mkdir(parents=True, exist_ok=True)
        for ancienne in self.dossier.glob("*.jpg"):
            ancienne.unlink()
        self.images = 0
        self.etapes.append(self.dossier)
        await self.evaluer_js("document.activeElement?.blur(),0")
        await self.avancer(300)
        await self.photographier()
        await self.attendre(400)

    async def capture(self, numero):
        """L'image fixe de l'étape `numero`, qui n'a rien à montrer en mouvement : l'écran tel qu'il est, sans pointeur."""
        from PIL import Image

        await self.evaluer_js("document.querySelector('#__cur').style.opacity=0,0")
        octets = await self.page.screenshot(type="jpeg", quality=93)
        SORTIE.mkdir(parents=True, exist_ok=True)
        image = Image.open(io.BytesIO(octets)).convert("RGB")
        image.save(SORTIE / f"{self.nom}-{numero}.webp", quality=80, method=6)

    async def menu(self, selecteur, valeur, apres=900):
        """Va sur une liste déroulante et choisit `valeur` (son texte ou son rang)."""
        await self.clic(selecteur, duree_ms=700, apres=0)
        await asyncio.sleep(0.4)  # la liste est dessinée hors de l'horloge pilotée
        await self.attendre(1100)
        choix = {"index": valeur} if isinstance(valeur, int) else {"label": valeur}
        await self.page.locator(selecteur).first.select_option(**choix)
        await self.page.keyboard.press("Escape")
        await self.attendre(apres)

    async def dock(self, ecran, apres=900):
        """Ouvre un écran par le dock (`tableau`, `rituels`, `preparer`, `reglages`…)."""
        await self.clic(f'#side [data-act="{ecran}"]', duree_ms=900, apres=apres)

    async def ouvrir_reglages(self, rubrique):
        """Ouvre Réglages par le dock, puis la rubrique demandée (le nom du poste reste neutre)."""
        await self.evaluer_js(
            "new MutationObserver(()=>{const c=document.querySelector('#reglagesPoste');if(c&&c.value!=='PC de la classe')c.value='PC de la classe'}).observe(document.body,{childList:true,subtree:true}),0"
        )
        await self.dock("reglages")
        await self.clic(f"#reglagesRubrique-{rubrique}", duree_ms=800, apres=1300)

    def encoder(self):
        """Fait le MP4 et l'affiche (première image) de chaque étape."""
        from PIL import Image

        if BROUILLON:
            return  # les images suffisent pour régler une scène
        SORTIE.mkdir(parents=True, exist_ok=True)
        for dossier in self.etapes:
            sortie = SORTIE / f"{dossier.name}.mp4"
            subprocess.run(commande_ffmpeg(dossier, sortie, LARGEUR, 27), check=True)
            Image.open(dossier / "00000.jpg").convert("RGB").save(sortie.with_suffix(".webp"), quality=80, method=6)
            nombre = len(list(dossier.glob("*.jpg")))
            print(dossier.name, nombre, "images", sortie.stat().st_size // 1024, "Ko")


async def numeration():
    """69 : construire 23, casser une dizaine, refaire un paquet, faire chercher, revenir en arrière."""
    nombre = "#zoneOptionsDuTableau button[title='Une {} de plus']"
    async with Tutoriel("numeration") as film:
        await film.evaluer_js(hasard_fixe(7) + ";Store.get('prefs').dockEpingle=true;Tableau.poserNombre(0),0")
        await film.avancer(1200)
        film.x, film.y = 640, 420
        await film.etape(1)
        await film.dock("tableau")
        await film.clic("button.ongletSegmente[title='Numération']", duree_ms=900, apres=1300)

        await film.etape(2)
        for rang, fois in (("dizaine", 2), ("unité", 3)):
            for i in range(fois):
                # au survol, Glacis remplace le `title` par son infobulle : on ne vise le bouton qu'une fois
                await film.clic(None if i else nombre.format(rang), duree_ms=900, apres=550)
        await film.vers(640, 400, 700)
        await film.attendre(1200)

        await film.etape(3)
        boite = await film.evaluer_js(
            "(()=>{const r=[...document.querySelector('.manipulationTapis').children].map(e=>e.getBoundingClientRect()).filter(r=>r.width>100)[0];return [r.x+r.width/2,r.y+r.height/2]})()"
        )
        await film.vers(*boite, 900)
        await film.attendre(200)
        await film.page.mouse.down()
        await film.pas(2)
        await film.page.mouse.up()
        await film.pas(3)
        await film.page.mouse.down(click_count=2)
        await film.pas(2)
        await film.page.mouse.up(click_count=2)
        await film.attendre(900)
        await film.vers(640, 400, 700)
        await film.attendre(1500)

        await film.etape(4)
        await film.clic("#acPaquet", duree_ms=900, apres=600)
        zone = await film.evaluer_js(
            "(()=>{const u=[...document.querySelector('.manipulationTapis').children].map(e=>e.getBoundingClientRect()).filter(r=>r.width<60&&r.width>4).sort((a,b)=>a.y-b.y).slice(0,10);return [Math.min(...u.map(r=>r.left)),Math.min(...u.map(r=>r.top)),Math.max(...u.map(r=>r.right)),Math.max(...u.map(r=>r.bottom))]})()"
        )
        gauche, haut, droite, bas = zone[0] - 9, zone[1] - 9, zone[2] + 16, zone[3] + 16
        await film.tracer([(droite, haut), (droite, bas), (gauche, bas), (gauche, haut), (droite, haut + 3)], 600)
        await film.attendre(900)
        await film.vers(640, 400, 700)
        await film.attendre(1500)

        await film.etape(5)
        await film.clic("#acCache", duree_ms=900, apres=2000)
        await film.clic(None, apres=1100)
        await film.clic("#acMyst", duree_ms=600, apres=1800)

        await film.etape(6)
        await film.clic("#tbAnnuler", duree_ms=900, apres=1600)
        await film.clic("#tbVider", duree_ms=600, apres=1800)
    film.encoder()


async def dossier():
    """2 : retrouver un dossier déplacé (Changer de dossier) et suivre la prise en main de l'assistant."""
    async with Tutoriel("dossier") as film:
        film.x, film.y = 640, 560
        await film.etape(1)
        await film.ouvrir_reglages("dossier")
        await film.vers(*(await film.centre("#reglagesDossier")), 900)
        await film.attendre(1500)
        await film.page.keyboard.press("Escape")
        await film.avancer(900)
        film.x, film.y = 640, 560
        await film.page.mouse.move(640, 560)
        await film.avancer(400)
        await film.etape(2)
        await film.clic("#assistantPoignee", duree_ms=900, apres=1200)
        await film.clic(".assistantGuide:has-text('Prise en main')", duree_ms=800, apres=1500)
        await film.clic("#assistantReplier", duree_ms=800, apres=2000)
    film.encoder()


async def eleves():
    """4 : régler le niveau, saisir les prénoms, ajuster la liste, mémoriser la cantine."""
    async with Tutoriel("eleves") as film:
        film.x, film.y = 640, 560
        await film.etape(1)
        await film.ouvrir_reglages("classe")
        await film.etape(2)
        niveau = ".panel button.btn:text-is('{}'):visible"
        await film.clic(niveau.format("CE1"), duree_ms=800, apres=1000)
        await film.vers(*(await film.centre("#boutonAppliquerConfiguration")), 700)
        await film.attendre(1300)
        await film.page.click(niveau.format("CE1"))
        await film.avancer(500)
        await film.etape(3)
        await film.clic("#reglagesClasse", duree_ms=800, apres=1000)
        for prenom in ("Inès", "Basile"):
            await film.clic("#classeNouvelEleve", duree_ms=700, apres=200)
            await film.taper(prenom, 90)
            await film.clic(".panel button:text-is('Ajouter'):visible", duree_ms=500, apres=900)
        await film.attendre(600)
        await film.etape(4)
        await film.clic("button:has-text('Trier par ordre alphabétique')", duree_ms=800, apres=800)
        await film.clic("button:text-is('Trier'):visible", duree_ms=700, apres=1300)
        for rang in (4, 5):
            await film.vers(
                *(
                    await film.evaluer_js(
                        "[...document.querySelectorAll('input[type=checkbox]')].map(c=>[c,c.getBoundingClientRect()]).map(([c,r])=>[c,r.x+r.width/2,r.y+r.height/2])"
                        f".filter(([c,x,y])=>document.elementFromPoint(x,y)===c)[{rang}].slice(1)"
                    )
                ),
                700,
            )
            await film.clic(None, apres=600)
        await film.attendre(800)
        await film.page.keyboard.press("Escape")
        await film.avancer(600)
        await film.page.keyboard.press("Escape")
        await film.avancer(800)
        await film.etape(5)
        await film.clic("#chipCantine", duree_ms=900, apres=1100)
        await film.clic("#panneau-cantine .tag:has-text('Alice')", duree_ms=800, apres=600)
        await film.clic("#cantineListeMemoriser", duree_ms=800, apres=1400)
        await film.clic('button:text-is("Inscrire à l\'avance")', duree_ms=800, apres=1600)
    film.encoder()


async def emploi():
    """5 : l'emploi du temps type, de l'ajout d'une activité à la copie d'un jour (« Horaires officiels » reste une capture)."""

    async def carte(titre, colonne):
        """La boîte de la carte `titre` dans la colonne du jour (0 : lundi)."""
        return await film.page.locator(
            f".grilleCarte[data-col='{colonne}']:has(.grilleCarteTitre:text-is('{titre}'))"
        ).first.bounding_box()

    async with Tutoriel("emploi") as film:
        film.x, film.y = 640, 560
        await film.etape(1)
        await film.dock("preparer")
        await film.clic(
            "#apresClassePreparation button:text-is('Emploi du temps'), button:text-is('Emploi du temps')",
            duree_ms=900,
            apres=1400,
        )
        await film.etape(2)
        await film.clic("button[title='Ajouter une activité après la dernière'] >> nth=1", duree_ms=900, apres=1700)
        await film.evaluer_js("document.querySelector('#ppAnnuler').click(),0")
        await film.page.keyboard.press("Escape")
        await film.avancer(900)
        await film.etape(3)
        boite = await carte("Poésie", 2)
        await film.vers(boite["x"] + 60, boite["y"] + boite["height"] / 2, 900)
        await film.clic(None, apres=1100)
        await film.clic("#grilleDescription", duree_ms=700, apres=200)
        await film.taper("Dire et illustrer un poème", 60)
        await film.clic("#grilleLieu", duree_ms=600, apres=200)
        await film.page.focus("#grilleLieu")  # la fiche se redessine après la description et perd le curseur
        await film.taper("Bibliothèque", 70)
        await film.attendre(1000)
        await film.page.keyboard.press("Escape")
        await film.avancer(800)
        await film.etape(4)
        depart, arrivee = await carte("Sciences", 2), await carte("Arts plastiques", 0)
        await film.glisser((depart["x"] + 70, depart["y"] + 14), (arrivee["x"] + 260, arrivee["y"] + 14), 1300)
        await film.attendre(1500)
        boite = await carte("Arts plastiques", 0)
        bord = (boite["x"] + boite["width"] / 2, boite["y"] + boite["height"] - 2)
        await film.glisser(bord, (bord[0], bord[1] - 14), 900)
        await film.attendre(1500)
        await film.page.keyboard.press("Escape")
        await film.avancer(500)
        await film.etape(5)
        await film.clic('button[title="Copier le lundi vers d\'autres jours"]', duree_ms=900, apres=1100)
        await film.clic("text=Vendredi >> nth=-1", duree_ms=800, apres=800)
        await film.clic("button:text-is('Copier'):visible", duree_ms=700, apres=1900)
    film.encoder()


async def journee():
    """Étape 4 du parcours : préparer la séance de maths du lundi, puis la voir telle qu'elle sera au tableau."""

    async def seance_de_maths(film):
        """Le sélecteur de la séance, amenée au milieu de l'écran (quitter un champ redessine la journée)."""
        await film.evaluer_js("document.activeElement?.blur(),0")
        await film.avancer(900)
        carte = await carte_de_l_activite(film, "Maths")
        await film.evaluer_js(f"document.querySelector('{carte}').scrollIntoView({{block:'center'}}),0")
        await film.avancer(500)
        return carte

    async def ecrire(film, champ, texte, vitesse):
        """Clique dans un champ de la séance et y écrit ; vérifie que le texte y est bien arrivé."""
        await film.clic(champ, duree_ms=900, apres=300)
        await film.page.focus(champ)
        await film.taper(texte, vitesse)
        ecrit = await film.evaluer_js(f"(e=>e.value??e.innerText)(document.querySelector('{champ}'))")
        assert texte in ecrit, f"texte attendu : {texte} ; écrit : {ecrit}"
        await film.attendre(1000)

    async with Tutoriel("journee") as film:
        film.x, film.y = 640, 560
        await film.etape(1)
        await film.dock("preparer", apres=1100)
        await film.clic("button:text-is('La semaine'):visible", duree_ms=900, apres=1500)
        await film.etape(2)
        await film.clic("button:text-is('Le jour'):visible", duree_ms=900, apres=1500)
        carte = await seance_de_maths(film)
        await film.etape(3)
        await ecrire(film, carte + " .journeeContenu", "Problèmes de partage : 12 jetons pour 3 enfants", 55)
        carte = await seance_de_maths(film)
        await film.etape(4)
        await ecrire(film, carte + " .journeeMateriel", "jetons, ardoises", 60)
        carte = await seance_de_maths(film)
        await film.etape(5)
        await film.fichier(carte + " button:has-text('Document')", FICHE, 800)
        await film.evaluer_js(f"document.querySelector('{carte}').scrollIntoView({{block:'center'}}),0")
        await film.attendre(1500)
        await film.etape(6)
        await film.clic("#apresClasseVoir", duree_ms=900, apres=2600)
    film.encoder()


async def classe():
    """34 : une matinée au tableau, du bouton Commencer au bouton Valider."""
    async with Tutoriel("classe", url=DEMO + "&depart") as film:
        await film.evaluer_js(hasard_fixe(7) + ",(Navigation.epinglee()||Navigation.basculerEpingle()),0")
        film.x, film.y = 880, 640
        await film.etape(1)
        await film.clic("#btnStart", duree_ms=900, apres=2200)
        await film.etape(2)
        await film.clic("#chipPresents", duree_ms=900, apres=1100)
        await film.clic("#panneau-appel .tag:has-text('Chloé')", duree_ms=800, apres=800)
        await film.clic("#appelValider", duree_ms=800, apres=1500)
        await film.page.keyboard.press("Escape")
        await film.avancer(600)
        await film.etape(3)
        await film.dock("rituels", apres=900)
        await film.clic("button.ongletSegmente:has-text('Calcul')", duree_ms=800, apres=900)
        await film.clic("#rcSuiv", duree_ms=900, apres=900)
        await film.clic(None, apres=1300)
        await joindre_hors_champ(film, "Maths", [FICHE])
        await film.evaluer_js("Rituels.ouvrir('calcul'),0")
        await film.avancer(1200)
        await film.etape(4)
        await film.dock("journee", apres=1100)
        await film.clic("#ressourcesMaintenant .boutonRessourceMaintenant", duree_ms=900, apres=2600)
        await film.page.click(".panel[id^=panneau-doc-] .boutonReduirePanneau >> nth=-1")
        await film.avancer(900)
        await film.etape(5)
        await film.clic("button[title^='Boîte à outils'], #boPoignee", duree_ms=900, apres=1100)
        await film.clic('#panneau-outils [data-outil-classe="minuteur"]', duree_ms=800, apres=1500)
        await film.clic("#minuteurDepart", duree_ms=700, apres=2600)
        await film.page.keyboard.press("Escape")
        await film.avancer(500)
        await film.etape(6)
        await film.clic("button.btn[title^='Valider « Maths »']", duree_ms=900, apres=2200)
    film.encoder()


# Une sauvegarde de la classe de démonstration, sortie de son dossier : ses fichiers, par chemin, en base 64.
SAUVEGARDE_SORTIE = """async nom => {
  await Sauvegarde.faire(nom);
  const sauvegardes = await Store.sousDossier(["sauvegardes"], false), fichiers = {};
  const lire = async (dossier, chemin) => {
    for await (const [entree, contenu] of dossier.entries())
      if (contenu.kind === "directory") await lire(contenu, chemin + entree + "/");
      else {
        const octets = new Uint8Array(await (await contenu.getFile()).arrayBuffer());
        fichiers[chemin + entree] = btoa(Array.from(octets, octet => String.fromCharCode(octet)).join(""));
      }
  };
  await lire(await sauvegardes.getDirectoryHandle(nom), "");
  await sauvegardes.removeEntry(nom, { recursive: true });
  return fichiers;
}"""


async def sauvegarde_sur_une_cle(film, cle):
    """Range dans le dossier `cle` (la clé USB du film) une sauvegarde de la classe de démonstration ; rend son dossier."""
    dossier_sorti = pathlib.Path(cle) / "2026-11-06_16-35-12-000_vendr"
    fichiers = await film.page.evaluate(SAUVEGARDE_SORTIE, dossier_sorti.name)
    for chemin, contenu in fichiers.items():
        fichier = dossier_sorti / chemin
        fichier.parent.mkdir(parents=True, exist_ok=True)
        fichier.write_bytes(base64.b64decode(contenu))
    return dossier_sorti


async def sauvegarde():
    """6 : vérifier le dossier, inclure les documents, reprendre une sauvegarde rangée ailleurs ; sauvegarder et revenir
    en arrière restent des captures."""
    async with Tutoriel("sauvegarde") as film:
        with tempfile.TemporaryDirectory() as cle:
            sortie = await sauvegarde_sur_une_cle(film, cle)
            await film.page.evaluate("Sauvegarde.faire()")  # celle que la liste montre
            film.x, film.y = 640, 560
            await film.etape(1)
            await film.ouvrir_reglages("dossier")
            await film.capture(2)
            await film.etape(3)
            await film.clic("#reglagesSauvegardeDocuments", duree_ms=800, apres=1500)
            await film.evaluer_js("document.querySelector('#reglagesSauvegardeDocuments').click(),0")  # de nouveau vide
            await film.avancer(400)
            await film.page.mouse.move(*(await film.centre("#reglagesListe")))
            await film.page.mouse.down()
            await film.avancer(70)
            await film.page.mouse.up()
            await asyncio.sleep(0.4)  # la liste est dessinée hors de l'horloge pilotée
            await film.avancer(400)
            await film.capture(6)
            await film.page.keyboard.press("Escape")
            await film.etape(7)
            await film.fichier("#reglagesSauvegardeImporter", sortie, 900)
            await film.vers(*(await film.centre("button[data-ok]")), 900)
            await film.attendre(1500)
    film.encoder()


async def calcul():
    """55 : un calcul mental et la procédure « Comment je fais ? » dévoilée pas à pas."""
    async with Tutoriel("calcul") as film:
        await film.evaluer_js(hasard_fixe(7) + ",Rituels.ouvrir('calcul'),0")
        await film.avancer(900)
        await film.page.select_option("#progressionObjectif", label="Compléter à 5")
        await film.avancer(500)
        await film.evaluer_js("document.querySelector('#side [data-act=journee]').click(),0")
        await film.avancer(1200)
        film.x, film.y = 640, 560
        await film.etape(1)
        await film.dock("rituels", apres=900)
        await film.clic("button.ongletSegmente:has-text('Calcul')", duree_ms=800, apres=1200)
        await film.etape(2)
        await film.menu("#progressionObjectif", "Compléter à 10", apres=1400)
        await film.etape(3)
        await film.clic("#procedureBouton", duree_ms=800, apres=2400)
        await film.etape(4)
        for i in range(4):
            suivante = film.page.locator(".procedurePied button:has-text('Étape suivante')")
            if not await suivante.count() or not await suivante.is_enabled():
                break
            await film.clic(
                ".procedurePied button:has-text('Étape suivante')", duree_ms=800 if i == 0 else 60, apres=1700
            )
        await film.etape(5)
        await film.clic(".procedurePied button:text-is('Fermer')", duree_ms=700, apres=1000)
        for i in range(3):
            await film.clic(None if i else "#rcSuiv", duree_ms=800, apres=1100)
        await film.etape(6)
        await film.clic('button.btn:text-is("À l\'aise")', duree_ms=800, apres=2000)
    film.encoder()


async def lignages():
    """62 : une page de cahier avec les réglures de la classe."""
    async with Tutoriel("lignages") as film:
        await film.evaluer_js(
            "Store.get('prefs').dockEpingle=true;Tableau.regler(x=>{x.lignes.feuille='';x.lignes.lignage='seyes2';x.lignes.modele=null}),0"
        )
        await film.avancer(500)
        film.x, film.y = 640, 520
        await film.etape(1)
        await film.dock("tableau")
        await film.clic("button.ongletSegmente:has-text('Lignages')", duree_ms=900, apres=1300)
        await film.etape(2)
        await film.clic("#zoneOptionsDuTableau button:has-text('Cahier A5')", duree_ms=900, apres=1100)
        await film.menu("#tableauxReglure", "Seyès 3 mm (CP)", apres=1500)

        async def ligne(numero):
            """Début de la ligne d'écriture `numero` (0 : la première) à l'écran."""
            return await film.evaluer_js(
                "(()=>{const fond=document.querySelector('#surfaceDuTableau'),g=Tableau.geoLignes(Tableau.prefs(),fond),r=fond.getBoundingClientRect();"
                f"return [r.left+g.departX+8,r.top+g.off+({numero}+.75)*g.hauteurLigne]}})()"
            )

        await film.etape(3)
        await film.vers(*(await ligne(0)), 900)
        await film.clic(None, apres=400)
        await film.taper("Lundi 9 novembre", 90)
        await film.page.keyboard.press("Enter")
        await film.attendre(300)
        await film.page.keyboard.press("Enter")
        await film.attendre(300)
        await film.taper("Le lapin a vu la lune.", 90)
        await film.vers(1100, 620, 700)
        await film.attendre(1200)
        await film.etape(4)
        await film.clic("button.btn[title^='CE1 et +']", duree_ms=900, apres=2000)
        await film.clic("button.btn[title^='CP :']", duree_ms=500, apres=1500)
        await film.etape(5)
        await film.clic("#acGris", duree_ms=900, apres=1800)
        await film.clic(None, apres=900)
        await film.clic("#acPas", duree_ms=600, apres=900)
        for _ in range(9):
            await film.clic(None, apres=260)
        await film.attendre(1000)
        await film.evaluer_js(
            "(()=>{for(let i=0;i<60;i++){const b=document.querySelector('#acPas');if(!/suivante/.test(b.innerText))break;b.click()}})(),0"
        )
        await film.avancer(500)
        await film.etape(6)
        await film.clic("#lgRegle", duree_ms=900, apres=700)
        x, y = await ligne(0)
        await film.glisser((x, y + 12), (x + 185, y + 12), 1100)
        await film.attendre(700)
        await film.clic("#sauverLaPageDuTableau", duree_ms=900, apres=1200)
        await film.clic("button:has-text('Enregistrer la séance'):visible", duree_ms=800, apres=1800)
    film.encoder()


async def ouvrir_le_tableau(film, onglet):
    """Du dock à l'onglet demandé : la première étape de chaque présentation montre où se trouve le tableau."""
    await film.dock("tableau", apres=700)
    await film.clic(f"button.ongletSegmente:has-text('{onglet}')", duree_ms=800, apres=1100)


async def deplacer(film, texte, x, y):
    """Glisse l'étiquette ou l'image qui porte `texte` jusqu'au point (x, y) de l'écran."""
    depart = await film.centre(f".tableauBlancElement:has-text('{texte}') >> nth=-1")
    await film.glisser(depart, (x, y), 800)
    await film.attendre(200)


async def seance():
    """Enregistrer un tableau préparé, le lier à l'activité, puis l'ouvrir le jour venu depuis l'Accueil."""
    async with Tutoriel("seance") as film:
        await film.evaluer_js(
            hasard_fixe(7)
            + ";Store.get('prefs').dockEpingle=true;Tableau.poserNombre(0),(Navigation.epinglee()||Navigation.basculerEpingle()),0"
        )
        await film.avancer(1200)
        film.x, film.y = 640, 420
        await film.etape(1)
        await ouvrir_le_tableau(film, "Numération")
        await film.clic("#zoneOptionsDuTableau button[title='Une dizaine de plus']", duree_ms=800, apres=1300)
        await film.etape(2)
        await film.clic("#sauverLaPageDuTableau", duree_ms=900, apres=900)
        await film.page.keyboard.press("Control+A")
        await film.taper("La boîte de 10", 60)
        await film.attendre(400)
        await film.clic("button:has-text('Enregistrer la séance'):visible", duree_ms=700, apres=1600)
        await film.etape(3)
        await film.dock("preparer", apres=900)
        await film.clic("button:text-is('Le jour'):visible", duree_ms=700, apres=900)
        carte = await carte_de_l_activite(film, "Maths")
        await film.evaluer_js(f"document.querySelector('{carte}').scrollIntoView({{block:'center'}}),0")
        await film.attendre(700)
        await film.etape(4)
        await film.clic(carte + " [data-ressource-joindre=seance]", duree_ms=900, apres=1300)
        await film.clic(".seanceLieeChoix:has-text('La boîte de 10')", duree_ms=800, apres=1000)
        await film.evaluer_js(f"document.querySelector('{carte}').scrollIntoView({{block:'center'}}),0")
        await film.attendre(1300)
        await film.etape(5)
        await film.dock("journee", apres=1300)
        await film.clic("#ressourcesMaintenant .boutonRessourceMaintenant", duree_ms=900, apres=2200)
    film.encoder()


async def blanc():
    """Le tableau blanc : la réglure, une image, des étiquettes, une bulle lignée, des flèches."""
    async with Tutoriel("blanc") as film:
        await film.evaluer_js("Store.get('prefs').dockEpingle=true,0")
        film.x, film.y = 640, 420
        await film.etape(1)
        await ouvrir_le_tableau(film, "Blanc")
        await film.etape(2)
        await film.clic("#acBanque", duree_ms=800, apres=800)
        await film.taper("lapin", 90)
        await film.attendre(500)
        await film.clic(".banqueCarte[data-mot=lapin]", duree_ms=700, apres=900)
        image = await film.centre(".tableauBlancElement:has(img), .tableauBlancElement:has(svg)")
        await film.glisser(image, (950, 250), 900)
        await film.attendre(700)
        await film.etape(3)
        await film.clic("#acEti", duree_ms=800, apres=600)
        await film.taper("pin, la", 90)
        await film.attendre(300)
        await film.clic("button:text-is('Créer'):visible", duree_ms=600, apres=800)
        await deplacer(film, "la", 895, 430)
        await deplacer(film, "pin", 1000, 430)
        await film.attendre(900)
        await film.etape(4)
        await film.clic("#acBulle", duree_ms=800, apres=700)
        await film.taper("un lapin", 110)
        await film.page.keyboard.press("Enter")
        await film.attendre(300)
        await film.page.keyboard.press("Escape")
        await film.attendre(1000)
        await film.etape(5)
        await film.clic("#acFleche", duree_ms=800, apres=700)
        await film.glisser((570, 250), (850, 250), 900)
        await film.attendre(1200)
    film.encoder()


async def operations():
    """Les opérations : poser, avancer étape par étape avec le matériel, faire remplir les cases, tirer au hasard."""
    async with Tutoriel("operations") as film:
        await film.evaluer_js(
            hasard_fixe(11)
            + ";Store.get('prefs').dockEpingle=true;OpsTab.regler(x=>{x.operation='add';x.premier='12';x.second='13';x.illus=false;x.explic=true;x.taille=6;x.chiffresPremier=2;x.chiffresSecond=2}),0"
        )
        film.x, film.y = 640, 420

        async def ecrire(champ, nombre):
            """Remplace le nombre d'un champ, comme au clavier."""
            await film.clic(champ, duree_ms=600, apres=100)
            await film.page.keyboard.press("Control+A")
            await film.taper(nombre, 130)

        suivante = "button:has-text('Étape suivante'):visible"
        await film.etape(1)
        await ouvrir_le_tableau(film, "Opérations")
        await film.etape(2)
        await ecrire("#operationPoseePremier", "27")
        await ecrire("#operationPoseeSecond", "15")
        await film.clic("#operationPoseePoser", duree_ms=600, apres=1400)
        await film.etape(3)
        await film.clic("label:has(#operationPoseeIllustration)", duree_ms=800, apres=1000)
        for i in range(4):
            if not await film.page.locator(suivante).count() or not await film.page.locator(suivante).is_enabled():
                break
            await film.clic(suivante if i == 0 else None, duree_ms=700, apres=1900)
        await film.evaluer_js("document.querySelector('#operationPoseeIllustration').click(),0")
        await film.avancer(500)
        await film.etape(4)
        await ecrire("#operationPoseePremier", "34")
        await ecrire("#operationPoseeSecond", "25")
        await film.clic("#operationPoseePoser", duree_ms=500, apres=700)
        # une case juste, une case fausse : « Vérifier » les marque
        for rang, chiffre in ((-1, "9"), (0, "6")):
            await film.clic(f"[data-case-saisie]:visible >> nth={rang}", duree_ms=700, apres=200)
            await film.taper(chiffre, 200)
        await film.clic("button:has-text('Vérifier'):visible", duree_ms=700, apres=1700)
        await film.etape(5)
        await film.clic("[data-nbo='2']", duree_ms=800, apres=900)
        await film.clic("#operationPoseeHasard", duree_ms=800, apres=1000)
        await film.clic(None, apres=1200)
    film.encoder()


async def geometrie():
    """La géométrie : une figure aux mesures exactes, un angle droit, un trait à la règle, l'équerre
    aimantée, un cercle au compas."""
    async with Tutoriel("geometrie") as film:
        await film.evaluer_js("Store.get('prefs').dockEpingle=true,0")
        film.x, film.y = 640, 420

        async def sur_la_feuille(figure, x, y):
            """Point de la feuille du point (x, y) pris dans le repère de la figure."""
            monde = await film.evaluer_js(
                f"(()=>{{const f=Geometrie.reglages().figures.find(f=>f.id=='{figure['id']}');return Geometrie.monde(f,{{x:{x},y:{y}}})}})()"
            )
            return monde["x"], monde["y"]

        async def point_de(figure, x, y):
            """Point de l'écran du point (x, y) pris dans le repère de la figure."""
            return await film.svgpt("Geometrie.svg", *await sur_la_feuille(figure, x, y))

        async def derniere():
            """La dernière figure ou le dernier instrument posé."""
            return await film.evaluer_js("Geometrie.reglages().figures.at(-1)")

        await film.etape(1)
        await ouvrir_le_tableau(film, "Géométrie")
        await film.evaluer_js(
            "Tableau.regler(x=>{x.geometrie={...x.geometrie,epaisseur:4}}),0"
        )  # un trait bien visible

        async def poser(prise, x, y):
            """Glisse la dernière figure, tenue par son point `prise`, pour amener son origine en (x, y) sur la feuille."""
            figure = await derniere()
            depart = await point_de(figure, *prise)
            arrivee = await film.svgpt("Geometrie.svg", x + prise[0], y + prise[1])
            await film.glisser(depart, arrivee, 900)
            await film.attendre(500)

        await film.etape(2)
        await film.clic("#geoFigure", duree_ms=800, apres=1300)
        await film.clic("button:text-is('Créer la figure'):visible", duree_ms=800, apres=700)
        await poser((100, 75), 120, 110)
        await film.attendre(700)
        await film.etape(3)
        await film.clic("#geo-equerre", duree_ms=800, apres=500)
        await film.clic('.paletteDeGeometrie [data-taille="10"]', duree_ms=500, apres=600)
        await poser((18, 200), 121, 111)
        await film.attendre(1400)
        await film.clic("#geometrieSupprimer", duree_ms=800, apres=800)
        await film.etape(4)
        await film.clic("#geo-regle", duree_ms=800, apres=500)
        await film.clic('.paletteDeGeometrie [data-taille="10"]', duree_ms=500, apres=600)
        await poser((250, 50), 370, 405)
        regle = await derniere()
        await film.clic("#geoCrayon", duree_ms=700, apres=300)
        await film.clic(".paletteDeGeometrie [data-geo-c] >> nth=2", duree_ms=400, apres=300)
        await film.tracer([await point_de(regle, 25, -3), await point_de(regle, 325, -3)], 1200)
        await film.attendre(1000)
        await film.etape(5)
        await film.clic("#geo-equerre", duree_ms=800, apres=500)
        await film.clic('.paletteDeGeometrie [data-taille="10"]', duree_ms=500, apres=600)
        equerre = await derniere()
        # un demi-tour par le rond de son petit côté, à 7° près : l'aimant fera le reste
        centre = await film.evaluer_js("Geometrie.centre(Geometrie.reglages().figures.at(-1))")
        rond_x, rond_y = 12 - centre["x"], 500 * 2 / 3 - 40 - centre["y"]
        demi_tour = []
        for angle in [math.radians(173 * i / 12) for i in range(13)]:
            x = centre["x"] + rond_x * math.cos(angle) - rond_y * math.sin(angle)
            y = centre["y"] + rond_x * math.sin(angle) + rond_y * math.cos(angle)
            demi_tour.append(await point_de(equerre, x, y))
        await film.tracer(demi_tour, 130)
        await film.attendre(500)

        async def amener_l_equerre(x, y, duree_ms):
            """Glisse l'équerre, tenue par son petit côté, pour amener son angle droit vers (x, y) sur la feuille."""
            angle_x, angle_y = await sur_la_feuille(equerre, 0, 0)
            prise_x, prise_y = await sur_la_feuille(equerre, 18, 150)
            arrivee = await film.svgpt("Geometrie.svg", prise_x + x - angle_x, prise_y + y - angle_y)
            await film.glisser(await point_de(equerre, 18, 150), arrivee, duree_ms)

        async def longer_l_equerre():
            """Trace au crayon le long du petit côté de l'équerre, en partant de la règle."""
            await film.tracer([await point_de(equerre, -3, 4), await point_de(equerre, -3, 250)], 1000)

        await amener_l_equerre(560, 395, 1500)
        await film.attendre(900)
        await longer_l_equerre()
        await film.attendre(400)
        await amener_l_equerre(670, 393, 1300)  # un geste approximatif : elle reste collée à la règle
        await film.attendre(500)
        await longer_l_equerre()
        await film.attendre(500)
        await film.clic("#geometrieSupprimer", duree_ms=800, apres=1400)
        await film.etape(6)
        await film.clic("#geo-compas", duree_ms=800, apres=600)
        await film.clic("#geometriePoser", duree_ms=600, apres=700)
        await poser((0, -60), 930, 225)
        compas = await derniere()
        tour = [math.pi / 4 + i * math.pi / 12 for i in range(25)]  # le trait part à côté des branches du compas
        await film.tracer([await point_de(compas, 150 * math.cos(a), 150 * math.sin(a)) for a in tour], 110)
        await film.attendre(1000)
    film.encoder()


async def lecture():
    """La lecture : un texte en couleur, puis le syllabaire (graphèmes étudiés, volets, tirage au hasard)."""
    async with Tutoriel("lecture") as film:
        await film.evaluer_js(hasard_fixe(5) + ";Store.get('prefs').dockEpingle=true,0")
        film.x, film.y = 640, 520
        await film.etape(1)
        await ouvrir_le_tableau(film, "Lecture")
        await film.etape(2)
        await film.clic("button:has-text('Taper ou coller un texte'):visible", duree_ms=800, apres=700)
        await film.taper("Le lapin a vu la lune. Il file sur la dune.", 55)
        await film.attendre(300)
        await film.clic("button:text-is('Afficher'):visible", duree_ms=700, apres=1800)
        await film.etape(3)
        await film.clic("[data-lecture-affichage=syllabaire]", duree_ms=800, apres=900)
        # la ligne des syllabes « jamais tirées », utile au maître, n'a pas sa place sur une page publique
        await film.evaluer_js(
            "document.head.append(Object.assign(document.createElement('style'),"
            "{textContent:'.syllabairePuces + p.small { display: none }'})),0"
        )
        await film.clic("#syllabaireChoisir", duree_ms=700, apres=900)
        await film.menu("#syllabaireJusqua", 14, apres=1500)  # Échap, qui replie la liste, ferme aussi la fenêtre
        await film.etape(4)
        for volet in (0, 1):
            x, y = await film.centre(f".syllabairePage >> nth={volet}", 0.5, 0.8)
            await film.vers(x, y, 700)
            for _ in range(2):
                await film.clic(None, apres=800)
        await film.attendre(600)
        await film.etape(5)
        await film.clic("[data-sym=hasard]", duree_ms=800, apres=800)
        await film.clic("#acSyTirer", duree_ms=800, apres=1700)
        await film.clic(None, apres=1700)
    film.encoder()


def vignettes():
    """Dessine la vignette de chaque encadré (480 × 270) à partir de la dernière image d'un film déjà tourné."""
    from PIL import Image

    for tutoriel, (etape, gauche, haut, largeur) in VIGNETTES.items():
        image = TRAVAIL / f"vignette-{tutoriel}.png"
        film = SORTIE / f"{etape}.mp4"
        subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-sseof", "-0.3", "-i", film, "-frames:v", "1", image], check=True
        )
        cadre = (gauche, haut, gauche + largeur, haut + largeur * 9 // 16)
        vignette = Image.open(image).convert("RGB").crop(cadre).resize((480, 270), Image.Resampling.LANCZOS)
        vignette.save(SORTIE / f"vignette-{tutoriel}.webp", quality=82, method=6)


TUTORIELS = {
    "dossier": dossier,
    "eleves": eleves,
    "emploi": emploi,
    "journee": journee,
    "seance": seance,
    "classe": classe,
    "sauvegarde": sauvegarde,
    "calcul": calcul,
    "blanc": blanc,
    "lignages": lignages,
    "numeration": numeration,
    "operations": operations,
    "geometrie": geometrie,
    "lecture": lecture,
}


if __name__ == "__main__":
    if sys.argv[1:] == ["vignettes"]:
        vignettes()
    else:
        for nom in sys.argv[1:] or TUTORIELS:
            asyncio.run(TUTORIELS[nom]())
