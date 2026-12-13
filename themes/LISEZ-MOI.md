# Thèmes de Glacis — atelier de dessin

**En bref.** Les thèmes diffusés avec Glacis sont **dessinés ici, en code** (formes vectorielles SVG), jamais avec des
images générées ou reprises ailleurs. Règles, zones encore visibles et contrôle : [`../docs/THEMES.md`](../docs/THEMES.md).

| Fichier | Rôle |
|---|---|
| `atelier.py` | Petites fonctions de dessin communes (sapin, boule, cadeau, houx, flocon, guirlande, maison, dégradés, courbes lissées) et `ecrire()`, qui écrit le fichier de thèmes puis lance `build/verifier-theme.py --rendu` |

Les cinq thèmes de saison à l'aquarelle livrés jusqu'à la 6.0.0 (« Automne », « Saint-Nicolas », « Village sous la
neige », « Noël au coin du feu », « Hiver ») ont été **retirés le 13 décembre 2026** avec leurs générateurs et leurs
textures (`docs/THEMES.md` § 2 bis) : Glacis ne livre plus que son thème d'origine. Ils restent dans l'historique de Git.

Un nouveau thème = un nouveau fichier `themes/<nom>.py` qui importe `atelier.py` et suit le même plan : palette (quatre
couleurs, `motif` clair), **fond** 1600 × 900 (sujet en bas et sur les côtés, haut, centre et bord droit calmes),
ornements de l'écran d'accueil (`start`), un détail récurrent dans les coins des cartes (`now`, `next`), `sansFormes`.
Les fichiers produits ne sont pas suivis par Git : seul le générateur l'est. **Livrer un thème avec Glacis** : définir
`pack_integre()` et sa place `ORDRE` (ordre du calendrier) dans le générateur ; `build/construire.py` l'insère dans la page après le contrôle
(une erreur arrête la construction). Seulement pour un thème validé.
