#!/usr/bin/env python3
"""Fabrique le mode d'emploi de Glacis en PDF (docs/manuel/Glacis-mode-d-emploi.pdf), captures annotées comprises.

    python3 build/manuel.py                    captures des scènes citées, puis le PDF (quelques minutes)
    python3 build/manuel.py --sans-captures    le PDF seul, avec les captures déjà prises (dist/manuel/images/)
    python3 build/manuel.py --scene accueil    refait seulement cette capture (puis le PDF)
    python3 build/manuel.py --apercus          seulement les captures des aperçus de la version en ligne, sans PDF

Sources : les chapitres docs/manuel/chapitres/*.md (dans l'ordre de leur nom), les scènes docs/manuel/scenes.json et
les classes d'exemple docs/manuel/classes.json (une journée inventée, à un ou deux niveaux, pour les scènes qui la
demandent). Une scène dit comment ouvrir l'écran dans la classe de démonstration, quelle zone garder et où poser les repères
numérotés (pastilles rouges reprises dans le texte du chapitre). Les captures se prennent comme celles de
tests/captures.py : prénoms fictifs, date et heure fixes, mouvements réduits, hasard rejoué à l'identique ; elles vont
dans dist/ (non gardé par Git) : seul le PDF est gardé dans le dépôt. Le format des chapitres et des scènes est décrit
dans docs/manuel/LISEZ-MOI.md. Il faut la page construite (python3 build/construire.py) et Chromium (Playwright).
"""

import asyncio, html, importlib, json, re, subprocess, sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE / "tests"))
from commun import lancer, url  # noqa: E402
from captures import HASARD_FIXE, HEURE, NETTOYER  # noqa: E402
from construire import scenes_des_apercus  # noqa: E402

MANUEL = RACINE / "docs" / "manuel"
SORTIE = RACINE / "dist" / "manuel"
IMAGES = SORTIE / "images"
PDF = MANUEL / "Glacis-mode-d-emploi.pdf"
TAILLE_DEFAUT = [1366, 768]

# Les repères posés sur l'écran avant la capture : un cadre pointillé autour de l'élément et une pastille numérotée.
# Ils sont dessinés par la page elle-même (styles écrits ici : rien n'est ajouté aux feuilles de style de Glacis).
POSER_REPERES = """reperes => {
  const manquants = [];
  for (const repere of reperes) {
    const element = document.querySelector(repere.cible);
    if (!element) { manquants.push(repere.cible); continue; }
    const cadre = element.getBoundingClientRect(), dessin = document.createElement("div");
    dessin.className = "manuelRepere";
    dessin.style.cssText = `position:fixed;left:${cadre.left - 4}px;top:${cadre.top - 4}px;width:${cadre.width + 8}px;
      height:${cadre.height + 8}px;border:3px dashed #c8312b;border-radius:12px;z-index:2147483647;pointer-events:none`;
    /* la pastille reste dans l'écran, même pour un élément collé au bord (barre du haut, languette des outils) */
    const pastille = document.createElement("div"),
      gauche = Math.min(Math.max(cadre.left - 16, 4), innerWidth - 34),
      haut = Math.min(Math.max(cadre.top - 16, 4), innerHeight - 34);
    pastille.textContent = repere.numero;
    pastille.style.cssText = `position:fixed;left:${gauche}px;top:${haut}px;width:30px;height:30px;border-radius:50%;
      background:#c8312b;color:#fff;font:700 17px/30px sans-serif;text-align:center;box-shadow:0 2px 6px #0005;
      z-index:2147483647;pointer-events:none`;
    pastille.className = "manuelRepere";
    document.body.append(dessin, pastille);
  }
  return manquants;
}"""
# La journée d'une classe d'exemple (docs/manuel/classes.json), écrite dans la classe de démonstration : la même chaque
# jour. Une classe à un seul niveau n'en garde que la part du premier niveau.
POSER_CLASSE = """({ niveaux, journee }) => {
  const seul = ({ variantesParNiveau, enseignant, ...activite }) => activite;
  const activites = niveaux.length > 1 ? journee : journee.map(seul);
  const jours = ["lundi", "mardi", "jeudi", "vendredi"].map(jour => [jour, structuredClone(activites)]);
  Store.set("eleves", { ...Store.get("eleves"), niveaux, niveau: {} });
  Store.set("edt", { jours: Object.fromEntries(jours) });
  Store.set("cj", { jours: {}, imports: {}, bilans: {} });
  assurerIdsCreneaux();
  Widgets.dessiner();
  rendreJournee(true);
}"""
RETIRER_REPERES = "document.querySelectorAll('.manuelRepere').forEach(repere => repere.remove()), 0"


VERIFICATEUR = importlib.import_module("verifier-manuel")  # son nom a un tiret : chapitres et empreinte


# ---------- du Markdown au HTML (le peu dont les chapitres ont besoin) ----------


def en_ligne(texte):
    """Mise en forme dans une ligne : **gras**, *italique*, `touche ou nom`, liens [texte](adresse)."""
    texte = html.escape(texte, quote=False)
    texte = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", texte)
    texte = re.sub(r"(?<![\w*])\*(?!\s)(.+?)\*(?!\w)", r"<em>\1</em>", texte)
    texte = re.sub(r"`(.+?)`", r"<kbd>\1</kbd>", texte)
    return re.sub(r"\[(.+?)\]\((.+?)\)", r'<a href="\2">\1</a>', texte)


def figure(legende, scene):
    """Une capture et sa légende ; une capture pas encore prise laisse un cadre qui le dit."""
    image = IMAGES / f"{scene}.png"
    contenu = (
        f'<img src="{image.as_uri()}" alt="{html.escape(legende)}">'
        if image.exists()
        else f'<div class="absente">Capture « {scene} » à prendre : python3 build/manuel.py</div>'
    )
    return f"<figure>{contenu}<figcaption>{en_ligne(legende)}</figcaption></figure>"


def fermer_liste(sortie, liste):
    """Ferme la liste en cours (« ul » ou « ol ») s'il y en a une ; rend None (plus de liste ouverte)."""
    if liste:
        sortie.append(f"</{liste}>")
    return None


def bloc_html(ligne, liste, sortie):
    """Traduit une ligne de chapitre et l'ajoute à « sortie » ; rend le type de liste resté ouvert (ou None)."""
    image = re.match(r"!\[(.*)\]\(images/([\w-]+)\.png\)\s*$", ligne)
    puce, numero = re.match(r"[-*] (.*)", ligne), re.match(r"\d+\. (.*)", ligne)
    if puce or numero:
        voulue = "ul" if puce else "ol"
        if liste != voulue:
            fermer_liste(sortie, liste)
            sortie.append(f"<{voulue}>")
        sortie.append(f"<li>{en_ligne((puce or numero).group(1))}</li>")
        return voulue
    liste = fermer_liste(sortie, liste)
    titre = re.match(r"(#{1,3}) (.*)", ligne)
    if titre:
        niveau = len(titre.group(1))
        sortie.append(f"<h{niveau}>{en_ligne(titre.group(2))}</h{niveau}>")
    elif image:
        sortie.append(figure(image.group(1), image.group(2)))
    elif ligne.startswith("> "):
        sortie.append(f'<p class="astuce">{en_ligne(ligne[2:])}</p>')
    elif ligne.strip():
        sortie.append(f"<p>{en_ligne(ligne)}</p>")
    return liste


def lignes_reunies(corps):
    """Réunit les lignes coupées pour la lecture du source : une ligne qui ne commence ni un titre, ni une puce, ni une
    image, ni un encadré (« > ») prolonge la précédente ; une ligne vide sépare les paragraphes."""
    reunies = []
    for ligne in corps.splitlines():
        debut = re.match(r"(#{1,3} |[-*] |\d+\. |!\[|> )", ligne)
        suite = ligne[2:] if ligne.startswith("> ") else ligne
        if ligne.strip() and reunies and reunies[-1].strip() and not (debut and not ligne.startswith("> ")):
            if not reunies[-1].startswith(("#", "![")):
                reunies[-1] += " " + suite.strip()
                continue
        reunies.append(ligne)
    return reunies


def chapitre_html(texte):
    """Un chapitre en HTML, sans son en-tête (lignes entre les deux « --- » du début : titre, couvre)."""
    corps = re.sub(r"\A---\n.*?\n---\n", "", texte, flags=re.DOTALL)
    sortie, liste = [], None
    for ligne in lignes_reunies(corps):
        liste = bloc_html(ligne, liste, sortie)
    fermer_liste(sortie, liste)
    return "\n".join(sortie)


# ---------- les captures ----------


def classe_d_exemple(nom):
    """La classe d'exemple d'une scène : son heure, ses niveaux et sa journée (None : la classe de démonstration)."""
    if not nom:
        return None
    exemples = json.loads(VERIFICATEUR.CLASSES.read_text(encoding="utf-8"))
    return {**exemples["classes"][nom], "journee": exemples["journee"]}


async def ouvrir_demonstration(navigateur, taille, nom_de_la_classe=None):
    """Une page de la classe de démonstration, prête, à la taille donnée (comme tests/captures.py), avec la journée
    d'une classe d'exemple si la scène en demande une."""
    classe = classe_d_exemple(nom_de_la_classe)
    contexte = await navigateur.new_context(viewport={"width": taille[0], "height": taille[1]}, reduced_motion="reduce")
    await contexte.add_init_script(HASARD_FIXE)
    page = await contexte.new_page()
    await page.goto(url() + f"?classe-demo&t={classe['heure'] if classe else HEURE}")
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.evaluate(
        "(bouton => { if (bouton && bouton.offsetParent) bouton.click(); })(document.querySelector('#btnStart')), 0"
    )
    await page.wait_for_function("typeof demarre !== 'undefined' && demarre")
    await asyncio.sleep(0.9)
    await page.evaluate("document.querySelector('#demoRuban')?.remove(), 0")  # le ruban de la démonstration
    if classe:
        await page.evaluate(POSER_CLASSE, classe)
    return page


async def zone_a_garder(page, scene, taille):
    """Le rectangle à garder : la zone de la scène, élargie de sa marge, sans sortir de l'écran (sinon tout l'écran)."""
    if not scene.get("zone"):
        return None
    cadre = await page.evaluate(
        "selecteur => { const element = document.querySelector(selecteur); if (!element) return null;"
        " const r = element.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }",
        scene["zone"],
    )
    if not cadre:
        raise RuntimeError(f"zone « {scene['zone']} » introuvable")
    marge = scene.get("marge", 16)
    gauche, haut = max(0, cadre[0] - marge), max(0, cadre[1] - marge)
    largeur = min(taille[0] - gauche, cadre[2] + 2 * marge)
    return {"x": gauche, "y": haut, "width": largeur, "height": min(taille[1] - haut, cadre[3] + 2 * marge)}


async def prendre(page, nom, scene, taille):
    """Ouvre l'écran de la scène, pose ses repères, prend la capture ; rend la liste des repères introuvables."""
    await page.evaluate(NETTOYER)
    await asyncio.sleep(0.15)
    await page.evaluate(f"(async () => {{ {scene.get('ouvrir', '')}; }})()")
    await asyncio.sleep(scene.get("attente", 0.8))
    await page.evaluate("document.querySelectorAll('.toast').forEach(toast => toast.remove()); 0")
    manquants = await page.evaluate(POSER_REPERES, scene.get("reperes", []))
    zone = await zone_a_garder(page, scene, taille)
    IMAGES.mkdir(parents=True, exist_ok=True)
    await page.screenshot(path=str(IMAGES / f"{nom}.png"), clip=zone)
    await page.evaluate(RETIRER_REPERES)
    return manquants


async def capturer(scenes, voulues):
    """Prend les captures voulues, une page par taille d'écran et par classe ; rend les problèmes rencontrés (phrases)."""
    from playwright.async_api import async_playwright

    problemes = []
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        pages = {}
        for nom in voulues:
            scene = scenes[nom]
            taille, classe = tuple(scene.get("taille", TAILLE_DEFAUT)), scene.get("classe")
            if (taille, classe) not in pages:
                pages[taille, classe] = await ouvrir_demonstration(navigateur, taille, classe)
            try:
                manquants = await prendre(pages[taille, classe], nom, scene, taille)
                problemes += [f"{nom} : repère « {cible} » introuvable" for cible in manquants]
            except Exception as erreur:
                problemes.append(f"{nom} : {str(erreur).splitlines()[0][:160]}")
        await navigateur.close()
    return problemes


def alleger(noms):
    """Ramène chaque capture à ses 256 couleurs les plus utiles : le PDF pèse un tiers de moins, sans écart visible.
    La coupe médiane garde les gris et les crèmes très clairs ; les autres méthodes de Pillow les effacent."""
    from PIL import Image

    for nom in noms:
        fichier = IMAGES / f"{nom}.png"
        if fichier.exists():
            image = Image.open(fichier).convert("RGB")
            image.quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(fichier)


# ---------- le document ----------


def version_de_glacis():
    """Le numéro de version écrit dans src/coeur/version.js (pour la page de garde)."""
    texte = (RACINE / "src" / "coeur" / "version.js").read_text(encoding="utf-8")
    return re.search(r'VERSION_APPLI = "([^"]+)"', texte).group(1)


def document_html(fichiers):
    """Le document complet : page de garde, sommaire, puis chaque chapitre sur une nouvelle page."""
    titres, corps = [], []
    for fichier in fichiers:
        texte = fichier.read_text(encoding="utf-8")
        titre = re.search(r"^titre:\s*(.*)$", texte, re.MULTILINE)
        titres.append(en_ligne(titre.group(1)) if titre else fichier.stem)
        corps.append(f'<section class="chapitre">{chapitre_html(texte)}</section>')
    sommaire = "".join(f"<li>{titre}</li>" for titre in titres)
    feuille = (MANUEL / "manuel.css").read_text(encoding="utf-8")
    polices = (RACINE / "vendor" / "polices").as_uri()
    return f"""<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Glacis – Mode d'emploi</title>
<style>{feuille.replace("POLICES", polices)}</style></head><body>
<section class="garde"><p class="marque">Glacis – Ma classe</p><h1>Mode d'emploi</h1>
<p class="version">Version {html.escape(version_de_glacis())}</p><p class="auteur">Conçu par Franck VARAULT</p></section>
<section class="sommaire"><h2>Sommaire</h2><ol>{sommaire}</ol></section>
{"".join(corps)}</body></html>"""


async def imprimer(source, destination):
    """Imprime la page HTML en PDF A4 avec Chromium, numéros de page en bas."""
    from playwright.async_api import async_playwright

    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page = await navigateur.new_page()
        await page.goto(source.as_uri())
        await page.wait_for_load_state("networkidle")
        pied = '<div style="font:9px sans-serif;width:100%;text-align:center;color:#667">' + (
            '<span class="pageNumber"></span> / <span class="totalPages"></span></div>'
        )
        await page.pdf(
            path=str(destination),
            format="A4",
            print_background=True,
            display_header_footer=True,
            header_template="<span></span>",
            footer_template=pied,
            margin={"top": "16mm", "bottom": "18mm", "left": "16mm", "right": "16mm"},
        )
        await navigateur.close()


def scenes_voulues(scenes, pages):
    """Les scènes à capturer : celles que citent les chapitres (ou la seule demandée par --scene)."""
    if "--scene" in sys.argv:
        return [sys.argv[sys.argv.index("--scene") + 1]]
    citees = [image for _, images in pages.values() for image in images]
    return [nom for nom in dict.fromkeys(citees) if nom in scenes]


def construire_si_besoin():
    """Construit la page (dist/Glacis.html) si elle n'existe pas encore."""
    if not (RACINE / "dist" / "Glacis.html").exists():
        subprocess.run([sys.executable, "build/construire.py"], cwd=RACINE, check=True)


def main():
    """Captures (sauf --sans-captures), document HTML, PDF, puis l'empreinte des sources qui ont servi."""
    scenes = json.loads((MANUEL / "scenes.json").read_text(encoding="utf-8"))
    pages = VERIFICATEUR.chapitres()
    if "--apercus" in sys.argv:
        construire_si_besoin()
        problemes = asyncio.run(capturer(scenes, [nom for nom in scenes_des_apercus() if nom in scenes]))
        for probleme in problemes:
            print("  ✗", probleme)
        print(
            f"Aperçus de la version en ligne : {len(list(IMAGES.glob('*.png')))} capture(s) dans {IMAGES.relative_to(RACINE)}"
        )
        return 1 if problemes else 0
    problemes = []
    if "--sans-captures" not in sys.argv:
        construire_si_besoin()
        voulues = scenes_voulues(scenes, pages)
        problemes = asyncio.run(capturer(scenes, voulues))
        alleger(voulues)
    SORTIE.mkdir(parents=True, exist_ok=True)
    source = SORTIE / "manuel.html"
    source.write_text(document_html(sorted((MANUEL / "chapitres").glob("*.md"))), encoding="utf-8")
    asyncio.run(imprimer(source, PDF))
    (MANUEL / "empreinte.txt").write_text(VERIFICATEUR.empreinte_sources() + "\n", encoding="utf-8")
    for probleme in problemes:
        print("  ✗", probleme)
    print(f"Mode d'emploi : {PDF.relative_to(RACINE)} ({PDF.stat().st_size // 1024} Ko).")
    return 1 if problemes else 0


if __name__ == "__main__":
    sys.exit(main())
