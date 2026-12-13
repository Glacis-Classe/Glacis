"""Le vrai script de chargement doit sortir en échec sur console.error et pageerror."""

import pathlib, subprocess, sys
from urllib.parse import quote

ICI = pathlib.Path(__file__).resolve().parent


def verifier(html, doit_reussir):
    """Rejoue le test de chargement sur une page donnée et vérifie qu'il réussit ou échoue comme prévu."""
    programme = "\n".join(
        [
            "import sys, runpy",
            f"sys.path.insert(0, {str(ICI)!r})",
            "import commun",
            f"commun.url = lambda: {'data:text/html,' + quote(html)!r}",
            f"runpy.run_path({str(ICI / 'chargement.py')!r}, run_name='__main__')",
        ]
    )
    execution = subprocess.run([sys.executable, "-c", programme], capture_output=True, text=True, timeout=30)
    if doit_reussir:
        assert execution.returncode == 0, execution.stdout + execution.stderr
    else:
        assert execution.returncode != 0, "Le test de chargement accepte une erreur volontaire : " + execution.stdout
        assert "volontaire" in execution.stdout + execution.stderr, execution.stdout + execution.stderr


verifier("<p>Page sans erreur</p>", True)
verifier("<script>console.error('Erreur console volontaire')</script>", False)
verifier("<script>setTimeout(() => { throw new Error('Exception volontaire'); }, 0)</script>", False)
print("chargement : succès réel, erreur console et exception JavaScript vérifiés")
print("erreurs: aucune")
