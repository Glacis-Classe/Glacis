#!/usr/bin/env python3
"""Pose ou met à jour le CANEVAS COMMUN des applis de Glacis (_canevas/) dans une page écrite à la main.

    python outils/canevas.py mon-appli/index.html      # une page
    python outils/canevas.py --verifier mon-appli/index.html

La page porte deux marqueurs (le modèle _modele/index.html les a déjà) :
    /* @canevas-css début */ … /* @canevas-css fin */   dans son <style> : police Glacis Lecture et styles du canevas
    /* @canevas-js début */ … /* @canevas-js fin */     dans son <script> : l'objet Canevas
Tout ce qui est entre les marqueurs est remplacé ; le reste de la page n'est pas touché.
Les applis construites par un script (_sources/<appli>/construire.py) prennent le canevas elles-mêmes.
"""
import base64, pathlib, re, sys

RACINE = pathlib.Path(__file__).resolve().parent.parent
CANEVAS = RACINE / "_canevas"


def morceaux():
    polices = "".join(
        f'@font-face{{font-family:"Glacis Lecture";font-weight:{p};font-style:normal;src:url(data:font/woff2;base64,'
        + base64.b64encode((CANEVAS / "polices" / f"glacis-lecture-{p}.woff2").read_bytes()).decode("ascii") + ') format("woff2")}\n'
        for p in ("400", "700"))
    return {"css": polices + (CANEVAS / "canevas.css").read_text(encoding="utf-8").strip(),
            "js": (CANEVAS / "canevas.js").read_text(encoding="utf-8").strip()}


def poser(page):
    m = morceaux()
    for cle in ("css", "js"):
        motif = re.compile(r"(/\* @canevas-" + cle + r" début \*/)(.*?)(/\* @canevas-" + cle + r" fin \*/)", re.S)
        if not motif.search(page):
            sys.exit(f"marqueurs « @canevas-{cle} » introuvables dans la page")
        page = motif.sub(lambda x: x.group(1) + "\n" + m[cle] + "\n" + x.group(3), page, count=1)
    return page


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) != 1: sys.exit(__doc__)
    f = pathlib.Path(args[0]); avant = f.read_text(encoding="utf-8"); apres = poser(avant)
    if "--verifier" in sys.argv:
        print("canevas à jour" if avant == apres else "canevas PAS à jour : relancer outils/canevas.py"); sys.exit(0 if avant == apres else 1)
    f.write_text(apres, encoding="utf-8", newline="\n"); print(f"canevas posé dans {f}")


if __name__ == "__main__":
    main()
