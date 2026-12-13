# Thèmes de Glacis — atelier de dessin

**En bref.** Les thèmes diffusés avec Glacis sont **dessinés ici, en code** (formes vectorielles SVG), jamais avec des
images générées ou reprises ailleurs. Règles, zones encore visibles et contrôle : [`../docs/THEMES.md`](../docs/THEMES.md).

| Fichier | Rôle |
|---|---|
| `atelier.py` | Petites fonctions de dessin communes (sapin, boule, cadeau, houx, flocon, guirlande, maison, dégradés, courbes lissées) et `ecrire()`, qui écrit le fichier de thèmes puis lance `build/verifier-theme.py --rendu` |
| `saint_nicolas.py` | « Saint-Nicolas » : marché, pains d'épices, clémentines, l'âne ; sans attribut religieux (livré) |
| `noel.py` | « Village sous la neige » et « Noël au coin du feu » (livrés), et la maquette des deux pistes |
| `hiver.py` | « Hiver » : lac gelé, bouleaux, renard, glaçons, rouge-gorge (livré) |
| `aquarelle.py` | Aquarelle : lavis, blanc du papier gardé, trait d'encre, ciel mouillé, filtres d'un dessin à cuire, textures (`texture`, `filtre_textures`), convertisseur des dessins de l'atelier (`aquarelliser`, `theme_aquarelle`) ; `docs/THEMES.md` § 2 bis |
| `hiver_aquarelle.py` | « Hiver » repeint à la main à l'aquarelle (livré par `hiver.py` depuis le 21 novembre 2026) ; fond à cuire |
| `automne.py` | « Automne » à l'aquarelle (livré depuis l'essai 28) : grand chêne roux, bouleaux dorés, chemin, tas de feuilles, hérisson, cèpes ; guirlande de feuilles, hérisson, feuille de chêne |
| `textures/` | Textures sans sujet (papier, pigment, ciels, mur) et leur origine (`LISEZ-MOI.md`), préparées par `preparer.py` |

```
python themes/noel.py                 # écrit tests/sorties/themes/Thèmes - Noël (maquette).json (+ aperçus du fond), puis le contrôle
python themes/noel.py <dossier>       # ailleurs
```

Un nouveau thème = un nouveau fichier `themes/<nom>.py` qui importe `atelier.py` et suit le même plan : palette (quatre
couleurs, `motif` clair), **fond** 1600 × 900 (sujet en bas et sur les côtés, haut, centre et bord droit calmes),
ornements de l'écran d'accueil (`start`), un détail récurrent dans les coins des cartes (`now`, `next`), `sansFormes`.
Les fichiers produits ne sont pas suivis par Git : seul le générateur l'est. **Livrer un thème avec Glacis** : définir
`pack_integre()` et sa place `ORDRE` (ordre du calendrier) dans le générateur (voir `noel.py`) ; `build/construire.py` l'insère dans la page après le contrôle
(une erreur arrête la construction). Seulement pour un thème validé.
