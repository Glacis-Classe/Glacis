"""Le classeur Excel des résultats dans un essai à l'écran : le lire, et le changer comme le ferait un tableur (le dossier de la classe
est celui du navigateur). Employé par tests/resultats_excel.py et tests/eleve_temoin_gestes.py."""

FICHIER = """const racine = await navigator.storage.getDirectory(), dossier = await racine.getDirectoryHandle('resultats'),
      fichier = await dossier.getFileHandle('resultats.xlsx'),
      feuilles = await lireXlsx(await (await fichier.getFile()).arrayBuffer());"""
LIRE = f"(async () => {{ {FICHIER} return feuilles; }})()"


def dans_excel(geste):
    """Ouvre le classeur, y fait ce geste (du JavaScript : « feuilles » donne les lignes de chaque feuille), puis l'enregistre."""
    return f"""(async () => {{ {FICHIER}
      {geste};
      const enTableau = ligne => [...(ligne || [])].map(valeur => valeur ?? "");
      const enregistre = Xlsx.creer(Object.entries(feuilles).map(([nom, lignes]) => ({{ nom, lignes: [...lignes].map(enTableau) }})));
      const ecriture = await fichier.createWritable(); await ecriture.write(enregistre); await ecriture.close(); }})()"""
