"""Compare la licence du chargeur WebView2 gardée dans le dépôt avec celle du paquet NuGet officiel.

Le texte de tauri/src-tauri/licences/webview2-sdk.txt a été relevé dans un dépôt qui redistribue le chargeur, nuget.org
n'étant pas joignable depuis le poste de travail des assistants. Ce script se lance sur un poste qui a téléchargé le
paquet officiel :

    1. télécharger https://www.nuget.org/api/v2/package/Microsoft.Web.WebView2/1.0.3800.47
       (un fichier .nupkg, qui est une archive zip) ;
    2. python build/verifier-licence-webview2.py microsoft.web.webview2.1.0.3800.47.nupkg

Il dit « identique » (rien à faire) ou montre les lignes qui diffèrent (recopier alors le texte du paquet dans le
fichier du dépôt, puis relancer python build/licences-rust.py).
"""

import difflib
import sys
import zipfile
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
LICENCE_DU_DEPOT = RACINE / "tauri" / "src-tauri" / "licences" / "webview2-sdk.txt"


def lignes_utiles(texte):
    """Les lignes du texte sans espaces de fin ni lignes vides (la mise en page ne compte pas)."""
    return [ligne.rstrip() for ligne in texte.replace("\r\n", "\n").split("\n") if ligne.strip()]


def licence_du_paquet(chemin_paquet):
    """Le texte du fichier LICENSE.txt rangé dans le paquet NuGet (refuse un paquet sans licence)."""
    with zipfile.ZipFile(chemin_paquet) as archive:
        noms = [nom for nom in archive.namelist() if nom.lower().endswith("license.txt")]
        if not noms:
            sys.exit(f"Aucun LICENSE.txt dans {chemin_paquet}")
        return archive.read(noms[0]).decode("utf-8-sig")


def main():
    """Compare les deux textes et le dit."""
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    du_paquet = lignes_utiles(licence_du_paquet(sys.argv[1]))
    du_depot = lignes_utiles(LICENCE_DU_DEPOT.read_text(encoding="utf-8"))
    if du_paquet == du_depot:
        print("Licence du chargeur WebView2 : identique au paquet officiel.")
        return
    print("Licence du chargeur WebView2 : DIFFÉRENTE du paquet officiel.")
    for ligne in difflib.unified_diff(du_depot, du_paquet, "dépôt", "paquet", lineterm=""):
        print(ligne)
    sys.exit(1)


if __name__ == "__main__":
    main()
