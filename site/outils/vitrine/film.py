"""Le moteur des films : la vraie application filmée image par image, horloge de la page pilotée.

Un film (classe `Film`) ouvre Glacis dans Chromium, prend la main sur son horloge (minuteries, requestAnimationFrame,
animations CSS) et l'avance de 1/30 s entre deux images : le film est fluide quel que soit le poste qui le fabrique.
Le pointeur est un rond bleu dessiné dans la page (CURSEUR) ; les gestes (aller vers, cliquer, glisser, tracer, taper)
sont joués pas à pas et filmés. Les images vont dans _travail/images/<nom>/ ; `encoder` en fait un MP4.

BROUILLON=1 : une image sur dix seulement, pour régler un scénario vite (le film garde sa durée).
Les scénarios sont dans scenarios.py ; on les lance avec filmer.py.
"""

import datetime
import os
import shutil
import subprocess

from commun import CACHE, DEMO, TRAVAIL, lancer, preparer_contexte

IMAGES_PAR_SECONDE = 30
DUREE_IMAGE = 1000 / IMAGES_PAR_SECONDE  # en millisecondes
BROUILLON = bool(os.environ.get("BROUILLON"))

# Le pointeur visible : un rond bleu qui suit la souris et se resserre quand on appuie.
CURSEUR = """
(()=>{const c=document.createElement('div');c.id='__cur';c.style.cssText='position:fixed;left:0;top:0;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;background:rgba(47,79,168,.28);border:2px solid rgba(255,255,255,.95);box-shadow:0 2px 8px rgba(31,45,85,.35);pointer-events:none;z-index:2147483647;opacity:0;will-change:transform';
document.documentElement.appendChild(c);
const p=e=>{c.style.transform=`translate(${e.clientX}px,${e.clientY}px) scale(${e.buttons? .78:1})`;c.style.opacity=1;c.style.background=e.buttons?'rgba(47,79,168,.5)':'rgba(47,79,168,.28)'};
for(const t of ['pointermove','pointerdown','pointerup'])window.addEventListener(t,p,true);})()
"""

# Avance les animations CSS et Web de `dt` millisecondes : l'horloge de Playwright ne les pilote pas. Chaque animation
# est mise en pause la première fois, puis placée à son temps ; une animation arrivée au bout est terminée.
AVANCE = """(dt)=>{for(const a of document.getAnimations()){try{if(a.playState==='finished')continue;if(!a.__f){a.__f=1;a.pause();}
 const fin=a.effect&&a.effect.getComputedTiming().endTime;const t=(a.currentTime||0)+dt;
 if(Number.isFinite(fin)&&t>=fin){a.finish();}else a.currentTime=t;}catch(e){}}}"""


def duree_du_pas(numero):
    """Durée en millisecondes entières du pas `numero` (1, 2, 3…) : 33 ou 34 ms, sans que l'arrondi ne dérive."""
    return round(numero * DUREE_IMAGE) - round((numero - 1) * DUREE_IMAGE)


def lissage(avancement):
    """Courbe d'un geste : départ et arrivée en douceur (t de 0 à 1)."""
    return avancement * avancement * (3 - 2 * avancement)


def cadre_autour(boite, marge, ratio, largeur, hauteur):
    """Zone filmée autour d'un élément : sa boîte plus une marge, au rapport `ratio`, tenue dans l'écran, en pixels pairs."""
    w = boite["width"] + 2 * marge
    h = boite["height"] + 2 * marge
    if w / h < ratio:
        w = h * ratio
    else:
        h = w / ratio
    w = min(w, largeur)
    h = min(h, hauteur)
    centre_x = boite["x"] + boite["width"] / 2
    centre_y = boite["y"] + boite["height"] / 2
    x = min(max(0, centre_x - w / 2), largeur - w)
    y = min(max(0, centre_y - h / 2), hauteur - h)
    return {"x": round(x), "y": round(y), "width": 2 * round(w / 2), "height": 2 * round(h / 2)}


class Film:
    """Un film en cours de tournage : `async with Film("nom") as f:` ouvre Glacis, les gestes de `f` sont filmés."""

    def __init__(self, nom, largeur=1280, hauteur=720, echelle=1.5, url=None):
        """Un film de `largeur` × `hauteur` pixels de page, filmé à l'échelle `echelle`, sur `url` (la classe de démonstration)."""
        self.nom = nom
        self.largeur = largeur
        self.hauteur = hauteur
        self.echelle = echelle  # pixels de l'image par pixel de la page
        self.url = url
        self.x = largeur * 0.5  # position du pointeur
        self.y = hauteur * 0.6
        self.cadre = None  # zone filmée (None : tout l'écran)
        self.images = 0  # images écrites
        self.pas_faits = 0  # pas d'horloge joués, filmés ou non
        self.fige = False  # l'horloge de la page est-elle à l'arrêt, pilotée pas à pas ?
        self.erreurs = []

    async def __aenter__(self):
        """Ouvre Glacis sous une horloge pilotée, cache le ruban de la démonstration, prépare le dossier des images."""
        from playwright.async_api import async_playwright

        self.playwright = await async_playwright().start()
        self.navigateur = await lancer(self.playwright, self.echelle)
        self.contexte = await self.navigateur.new_context(
            viewport={"width": self.largeur, "height": self.hauteur},
            device_scale_factor=self.echelle,
            locale="fr-FR",
        )
        await preparer_contexte(self.contexte)
        self.page = await self.contexte.new_page()
        self.page.set_default_timeout(6000)
        self.page.on("pageerror", lambda e: self.erreurs.append(str(e)))
        await self.page.clock.install()
        await self.page.goto(self.url or DEMO)
        await self.page.wait_for_timeout(2500)
        await self.page.add_style_tag(content=CACHE)
        await self.page.evaluate(CURSEUR)
        self.dossier = TRAVAIL / "images" / self.nom
        shutil.rmtree(self.dossier, ignore_errors=True)
        self.dossier.mkdir(parents=True)
        return self

    async def __aexit__(self, *erreur):
        """Ferme le navigateur et dit ce qui a été filmé (et les premières erreurs de la page)."""
        await self.navigateur.close()
        await self.playwright.stop()
        secondes = round(self.images / IMAGES_PAR_SECONDE, 1)
        print(self.nom, self.images, "images", secondes, "s", "erreurs:", self.erreurs[:3])

    async def figer(self):
        """Arrête l'horloge de la page (une seule fois) : elle n'avancera plus que pas à pas."""
        if self.fige:
            return
        await self.page.clock.pause_at(datetime.datetime.now() + datetime.timedelta(seconds=1))
        self.fige = True
        await self.page.evaluate(AVANCE, 0)

    async def evaluer_js(self, code):
        """Évalue une expression JavaScript dans la page et renvoie sa valeur."""
        return await self.page.evaluate(code)

    async def photographier(self):
        """Écrit l'image suivante du film (zone `cadre`, ou tout l'écran)."""
        options = {"clip": self.cadre} if self.cadre else {}
        chemin = self.dossier / f"{self.images:05d}.jpg"
        await self.page.screenshot(path=str(chemin), type="jpeg", quality=93, **options)
        self.images += 1

    async def pas(self, nombre=1, photo=True):
        """Avance l'horloge de `nombre` images ; chacune est filmée si `photo` (une sur dix en brouillon)."""
        await self.figer()
        for _ in range(nombre):
            self.pas_faits += 1
            duree = duree_du_pas(self.pas_faits)
            await self.page.clock.run_for(duree)
            await self.page.evaluate(AVANCE, duree)
            if not photo:
                continue
            if BROUILLON and self.pas_faits % 10:
                continue
            await self.photographier()

    async def avancer(self, duree_ms):
        """Laisse passer `ms` millisecondes sans filmer (une page qui s'ouvre, un réglage hors champ)."""
        await self.pas(round(duree_ms / DUREE_IMAGE), photo=False)

    async def attendre(self, duree_ms):
        """Filme `ms` millisecondes sans geste."""
        await self.pas(round(duree_ms / DUREE_IMAGE))

    async def vers(self, x, y, duree_ms=600):
        """Déplace le pointeur jusqu'à (x, y) en `ms` millisecondes, en douceur."""
        nombre = max(2, round(duree_ms / DUREE_IMAGE))
        depart_x, depart_y = self.x, self.y
        for i in range(1, nombre + 1):
            e = lissage(i / nombre)
            self.x = depart_x + (x - depart_x) * e
            self.y = depart_y + (y - depart_y) * e
            await self.page.mouse.move(self.x, self.y)
            await self.pas()

    async def centre(self, selecteur, dx=0.5, dy=0.5):
        """Point de l'écran dans le premier élément du sélecteur (au centre par défaut)."""
        boite = await self.page.locator(selecteur).first.bounding_box()
        return boite["x"] + boite["width"] * dx, boite["y"] + boite["height"] * dy

    async def cadrer(self, selecteur, marge=28, ratio=1.5):
        """Ne filme plus que la zone autour du premier élément du sélecteur."""
        boite = await self.page.locator(selecteur).first.bounding_box()
        self.cadre = cadre_autour(boite, marge, ratio, self.largeur, self.hauteur)
        print(self.nom, "cadre", self.cadre)

    async def plein(self):
        """Filme de nouveau tout l'écran."""
        self.cadre = None

    async def fichier(self, selecteur, chemin, duree_ms=700):
        """Clic sur un bouton qui ouvre le choix d'un fichier : le fichier est fourni sans montrer la fenêtre du système."""
        await self.vers(*(await self.centre(selecteur)), duree_ms)
        await self.attendre(150)
        for essai in range(3):
            try:
                async with self.page.expect_file_chooser(timeout=6000) as choix:
                    await self.page.mouse.down()
                    await self.page.mouse.up()
                    await self.pas(8)
                break
            except Exception:
                if essai == 2:
                    raise
                await self.page.mouse.move(*(await self.centre(selecteur)))
                await self.pas(4, photo=False)
        await (await choix.value).set_files(str(chemin))
        await self.pas(12, photo=False)

    async def svgpt(self, expression, x, y):
        """Point d'un dessin SVG (coordonnées du dessin `expression`) vers l'écran."""
        code = (
            "([x,y])=>{const p=new DOMPoint(x,y).matrixTransform((" + expression + ").getScreenCTM());return [p.x,p.y]}"
        )
        return tuple(await self.page.evaluate(code, [x, y]))

    async def bas(self):
        """Appuie sur le bouton de la souris."""
        await self.page.mouse.down()
        await self.pas(2)

    async def haut(self):
        """Relâche le bouton de la souris."""
        await self.page.mouse.up()
        await self.pas(2)

    async def clic(self, selecteur=None, duree_ms=600, apres=250):
        """Va au centre de l'élément (s'il est donné), clique, puis filme `apres` millisecondes."""
        if selecteur:
            await self.vers(*(await self.centre(selecteur)), duree_ms)
        await self.attendre(120)
        await self.bas()
        await self.haut()
        await self.attendre(apres)

    async def glisser(self, depart, arrivee, duree_ms=800):
        """Glisse de `depart` à `arrivee` (points de l'écran), bouton appuyé pendant `ms` millisecondes."""
        await self.vers(*depart, 500)
        await self.attendre(100)
        await self.bas()
        await self.vers(*arrivee, duree_ms)
        await self.attendre(80)
        await self.haut()

    async def tracer(self, points, duree_ms=900):
        """Trace un trait passant par `points`, bouton appuyé, `ms` millisecondes par segment."""
        await self.vers(*points[0], 500)
        await self.attendre(100)
        await self.bas()
        for point in points[1:]:
            await self.vers(*point, duree_ms)
        await self.attendre(80)
        await self.haut()

    async def taper(self, texte, duree_ms=70):
        """Tape le texte lettre par lettre, `ms` millisecondes entre deux lettres."""
        for lettre in texte:
            await self.page.keyboard.type(lettre)
            await self.attendre(duree_ms)


def commande_ffmpeg(images, sortie, largeur, qualite):
    """La commande ffmpeg qui fait le MP4 : H.264 lent et soigné, sans son, prêt à être lu avant d'être tout chargé."""
    return [
        "ffmpeg",
        "-y",
        "-loglevel",
        "error",
        "-framerate",
        str(IMAGES_PAR_SECONDE),
        "-i",
        str(images / "%05d.jpg"),
        "-vf",
        f"scale={largeur}:-2:flags=lanczos",
        "-c:v",
        "libx264",
        "-preset",
        "veryslow",
        "-crf",
        str(qualite),
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        "-an",
        str(sortie),
    ]


def encoder(nom, larg=1600, crf=27):
    """Fait _travail/films/<nom>.mp4 avec les images du film, au plus `larg` pixels de large (qualité `crf`)."""
    from PIL import Image

    images = TRAVAIL / "images" / nom
    dossier = TRAVAIL / "films"
    dossier.mkdir(parents=True, exist_ok=True)
    premiere = sorted(images.glob("*.jpg"))[0]
    larg = min(larg, Image.open(premiere).width)
    sortie = dossier / f"{nom}.mp4"
    subprocess.run(commande_ffmpeg(images, sortie, larg, crf), check=True)
    print(nom, sortie.stat().st_size // 1024, "Ko")
