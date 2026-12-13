# Banque des attendus PS → CM2

Sources de `src/resultats/programmes-niveaux.js` (le CP reste dans `programme-cp.js`).

- `mat.txt`, `m_eps.txt` : maternelle, une ligne par attendu `discipline|domaine|PS/MS/GS|texte`.
- `CP.txt` (compléments du CP), `CE1.txt` … `CM2.txt` : sections `# discipline | domaine` puis un attendu par ligne.
- `arts_c2.txt`, `arts_c3.txt` : arts plastiques et éducation musicale, ajoutés à chaque niveau du cycle.

`python3 gen.py > data.js` produit le tableau `PROG_NIV_SRC`. Les identifiants (`ce1-fr3`…) dépendent
de l'ordre des lignes : pour ne pas casser les liens déjà posés dans les classes, **ajouter un attendu
après le dernier attendu de sa discipline dans le fichier du niveau ; ne jamais insérer ni supprimer avant**.
