# Dossiers témoins des anciens formats

Un dossier de classe fictif par format publié, écrit par **la vraie page publiée** de cette version (prénoms fictifs de la
classe de démonstration, lundi 9 novembre 2026 à 10 h 40, hasard rejoué), lu par `tests/format_dossier.py` :

| Dossier | Page qui l'a écrit | Format |
|---|---|---|
| `6.0.0/` | `Glacis.html` de la version 6.0.0 (étiquette `v6.0.0` du dépôt public) | 1 (sans numéro ; noms abrégés d'avant le 13 décembre 2026 : `deroule.cur`) |
| `6.0.1/` | `Glacis.html` de la version 6.0.1 (étiquette `v6.0.1`) | 1 (sans numéro ; noms entiers) |

Fabrication (14 décembre 2026) : la procédure `refaire()` de `tests/dossier_temoin.py`, lancée sur la page publiée au lieu
de `dist/Glacis.html` (en remplaçant `url()` et `TEMOIN` le temps de l'appel). Ces dossiers ne se refont jamais : ils
gardent ce que l'ancienne version écrivait vraiment. Un nouveau format ajoute un dossier ici (`docs/reference/DONNEES.md`
§ 5 ter).
