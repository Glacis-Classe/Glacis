# Apprendre — parcours pour qui débute

**En bref.** Trois leçons courtes pour savoir faire seul ce qui compte le plus : **utiliser** les outils du dépôt,
**diagnostiquer** une erreur, **corriger** un petit défaut avec son test. Chaque leçon tient en une séance (30 à
45 minutes), finit par un exercice et donne son corrigé. Elles forment les paliers 1 à 3 de la
formation ; les paliers 4 (relire le travail d'un autre contributeur) et 5 (l'application Windows) viendront ensuite.

| Leçon | Vous saurez… | Validée quand, seul, vous… |
|---|---|---|
| [1. Utiliser](1-utiliser.md) | fabriquer la page, la vérifier, lancer un test, livrer un essai, annuler | modifiez un texte, le voyez dans `git diff`, l'annulez |
| [2. Diagnostiquer](2-diagnostiquer.md) | lire une erreur, ouvrir la console, retrouver le module en cause | retrouvez le module et la ligne d'une erreur, et dites ce qui s'est passé |
| [3. Corriger](3-corriger.md) | lire un petit module, faire une modification, la faire vérifier par un test | trouvez un défaut grâce au test qui échoue, le corrigez, ajoutez un cas au test |

**Avant de commencer** : les outils installés ([guide de survie](../GUIDE_DE_SURVIE.md) § 1), et le Terminal ouvert dans le dossier du dépôt (`cd` suivi
du chemin du dossier, voir le guide de survie). Les mots marqués ↗ sont au [glossaire](../GLOSSAIRE.md#mots-du-métier).

**Ce qu'on ne risque pas.** Rien de ce que vous faites dans ces leçons ne part sur GitHub tant que vous ne tapez pas
`git push`, et rien n'est publié sans la procédure de publication. Tout se défait avec `git restore`.

Les exercices ont été joués sur le dépôt du 29 novembre 2026 : les messages recopiés ici sont ceux
que les outils ont réellement affichés. Les numéros de ligne de la page fabriquée changent d'une version à l'autre ;
les leçons disent comment retrouver les vôtres.
