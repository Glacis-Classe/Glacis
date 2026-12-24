# Glacis sous Linux : installer, mettre à jour, dépanner

Ce document s'adresse à l'enseignant qui installe Glacis sur un ordinateur Linux (Zorin OS, Ubuntu, Linux Mint,
Debian…). Le fonctionnement interne (code Rust, fabrication des paquets) est dans
[`APPLICATION_WINDOWS.md`](APPLICATION_WINDOWS.md) § 7 et dans [`../tauri/LISEZ-MOI.md`](../tauri/LISEZ-MOI.md) › Linux.

## 1. Quel fichier choisir

Glacis pour Linux existe sous une seule forme : le paquet `.deb`. Il y a eu aussi une AppImage dans la première bêta de la
6.1 ; elle n'est plus proposée (décision du 18 décembre 2026 : elle pèse environ 80 Mo, ce que le site ne peut pas héberger
(limite de 25 Mo), et une mise à jour automatique aurait demandé un autre hébergement).

| Fichier | Pour qui | Taille | Mise à jour |
|---|---|---|---|
| **`Glacis_<version>_amd64.deb`** | Zorin OS, Ubuntu, Linux Mint, Debian (Ubuntu 22.04 ou plus récent) | ≈ 6 Mo | Glacis demande le **mot de passe d'administrateur** |

Le `.deb` est petit, parce qu'il utilise le moteur d'affichage déjà installé sur l'ordinateur (**WebKitGTK**, la pièce
qui dessine les pages web dans les applications Linux). Les distributions qui n'utilisent pas les paquets `.deb` (Fedora,
Arch…) ne sont pas prises en charge pour l'instant.

## 2. Installer

**Paquet `.deb`**
- Double-cliquer sur le fichier : la logithèque (« Logiciels ») s'ouvre, puis cliquer sur « Installer ».
- **« … est un paquet inconnu »** : Zorin OS affiche cette alerte pour tout fichier `.deb` ouvert d'un double-clic, sans
  l'avoir examiné. Elle ne dit rien de Glacis. Si le fichier vient bien de https://glacis-classe.fr, cliquer sur
  « Ouvrir quand même ». Les mises à jour faites depuis Glacis ne passent pas par cette alerte.
- **« Licence inconnue », « Fournie par un tiers »** : avant l'installation, la logithèque ne sait pas lire la licence
  d'un fichier `.deb`. Glacis est un logiciel libre (licence GNU GPL 3 ou ultérieure). « Fournie par un tiers » veut dire
  que le paquet ne vient pas des dépôts du système.
- Ou, dans un terminal, dans le dossier du fichier : `sudo apt install ./Glacis_<version>_amd64.deb`.
- Glacis apparaît ensuite dans le menu des applications.
- Pour le désinstaller : `sudo apt remove glacis`. Le dossier « Glacis » de la classe n'est pas touché.

Au premier lancement, Glacis demande où se trouve le dossier « Glacis » de la classe. Il le retient ensuite.
Pour passer de la maison à l'école, le plus simple est de le mettre dans **Nuage**, le cloud de l'Éducation nationale
(apps.education.fr), qui fonctionne sous Linux. Une clé USB convient aussi, seulement pour ce va-et-vient : sur un
seul ordinateur, elle n'apporte rien.

## 3. Mises à jour

Glacis vérifie lui-même s'il existe une nouvelle version (Réglages › Mises à jour) et propose de l'installer.
Chaque paquet est **signé** : Glacis refuse un fichier qui ne vient pas de glacis-classe.fr, ou qui est prévu pour une
autre installation (un paquet prévu pour un autre système n'est jamais installé).

- **`.deb`** : une fenêtre demande le mot de passe d'administrateur, puis Glacis se ferme, s'installe et se rouvre.

## 4. Fenêtre blanche ou vide

**Ce qu'on voit** : la fenêtre de Glacis s'ouvre mais reste blanche (ou grise, ou bleu pâle), même après un moment.
Deux causes sont connues. Glacis se protège des deux ; ce qui suit sert à une version plus ancienne, ou à réparer
l'ordinateur pour les autres logiciels.

Glacis note ses choix à chaque démarrage dans `~/.local/share/fr.glacis-classe.glacis/logs/rendu-linux.txt`.

### La liste des polices abîmée

**La cause** : Linux garde une liste des polices de caractères, commune à tous les logiciels (`~/.cache/fontconfig`).
Une version de Chrome et de Brave (la 154, automne 2026) y a écrit une liste que les autres logiciels lisent mal.
Le moteur d'affichage de Glacis y trouve des polices sans nom et tourne en rond sans rien dessiner. La carte graphique n'y est
pour rien, et la panne reste même après la mise à jour du navigateur. D'autres logiciels peuvent être touchés
(messagerie Evolution, aide de GNOME…).

**Ce que fait Glacis tout seul** (après la 6.1.0-beta.3) : il garde sa propre liste de polices dans
`~/.cache/fr.glacis-classe.glacis/polices`, qu'aucun autre logiciel ne remplit. Ce dossier peut être supprimé sans risque :
Glacis le refait au démarrage suivant.

**Réparer l'ordinateur** : dans un terminal, ces deux commandes mettent l'ancienne liste de côté et en refont une neuve
(aucune police n'est supprimée) :

    mv ~/.cache/fontconfig ~/.cache/fontconfig-ancien
    fc-cache -f

Mettre aussi le navigateur à jour, sinon il peut abîmer la liste de nouveau.

### Aucun pilote graphique en marche : Secure Boot et NVIDIA

**La cause** : la carte graphique n'a pas de pilote en marche. C'est souvent le cas des cartes **NVIDIA** quand
**Secure Boot** est activé. Secure Boot est une protection du démarrage de l'ordinateur : elle refuse tout pilote qui
n'est pas signé par une clé connue. Le pilote NVIDIA est bien installé, mais il est refusé au démarrage.

**Ce que fait Glacis tout seul** : avant d'ouvrir sa fenêtre, Glacis regarde si un pilote graphique est en marche.
S'il n'en trouve aucun, il dessine tout avec le processeur (« rendu logiciel ») : un peu plus lent, mais la page
s'affiche.

**Réparer le pilote (pour retrouver un affichage rapide, et pour tous les autres logiciels)** :
1. Dans un terminal, taper `nvidia-smi`. Si la commande répond « NVIDIA-SMI has failed », le pilote ne tourne pas.
2. Taper `mokutil --sb-state`. Si la réponse est « SecureBoot enabled », c'est bien Secure Boot qui bloque.
3. Taper `sudo update-secureboot-policy --enroll-key` et choisir un mot de passe provisoire (8 caractères ou plus).
4. Redémarrer. Un écran bleu « MOK management » apparaît : choisir **Enroll MOK**, puis **Continue**, **Yes**, taper le
   mot de passe provisoire, puis **Reboot**.
5. Après le redémarrage, `nvidia-smi` affiche le nom de la carte : le pilote fonctionne.

Si `nvidia-smi` n'existe pas : ouvrir « Pilotes additionnels » (Logiciels et mises à jour), choisir le pilote
`nvidia-driver-…` conseillé, appliquer, puis reprendre à l'étape 1.

### Si la fenêtre reste blanche malgré tout

Lancer Glacis depuis un terminal en imposant le rendu logiciel,
`GLACIS_RENDU=logiciel glacis`, puis écrire à
contact@glacis-classe.fr en joignant ce que le terminal affiche.
`GLACIS_RENDU=materiel` fait l'inverse : il garde la carte graphique même si Glacis n'a trouvé aucun pilote.
