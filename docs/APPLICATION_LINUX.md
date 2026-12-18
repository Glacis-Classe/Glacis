# Glacis sous Linux : installer, mettre à jour, dépanner

Ce document s'adresse à l'enseignant qui installe Glacis sur un ordinateur Linux (Zorin OS, Ubuntu, Linux Mint,
Debian…). Le fonctionnement interne (code Rust, fabrication des paquets) est dans
[`APPLICATION_WINDOWS.md`](APPLICATION_WINDOWS.md) § 7 et dans [`../tauri/LISEZ-MOI.md`](../tauri/LISEZ-MOI.md) › Linux.

## 1. Quel fichier choisir

Glacis pour Linux existe sous deux formes. Elles contiennent la même application.

| Fichier | Pour qui | Taille | Mise à jour |
|---|---|---|---|
| **`Glacis_<version>_amd64.deb`** | Zorin OS, Ubuntu, Linux Mint, Debian (Ubuntu 22.04 ou plus récent) | ≈ 6 Mo | Glacis demande le **mot de passe d'administrateur** |
| **`Glacis_<version>_amd64.AppImage`** | Toutes les distributions | ≈ 85 Mo | À la main (voir § 3) : pas de mise à jour automatique |

Le `.deb` est conseillé sous Zorin OS : il est petit, parce qu'il utilise le moteur d'affichage déjà installé sur
l'ordinateur (**WebKitGTK**, la pièce qui dessine les pages web dans les applications Linux). L'AppImage emporte son
propre moteur : elle marche partout, mais pèse plus lourd.

## 2. Installer

**Paquet `.deb`**
- Double-cliquer sur le fichier : la logithèque (« Logiciels ») s'ouvre, puis cliquer sur « Installer ».
- Ou, dans un terminal, dans le dossier du fichier : `sudo apt install ./Glacis_<version>_amd64.deb`.
- Glacis apparaît ensuite dans le menu des applications.
- Pour le désinstaller : `sudo apt remove glacis`. Le dossier « Glacis » de la classe n'est pas touché.

**AppImage**
- Clic droit sur le fichier › Propriétés › Permissions › cocher « Autoriser l'exécution » (ou `chmod +x` dans un terminal).
- Double-cliquer pour lancer. Rien n'est installé : le fichier est l'application. Le ranger une fois pour toutes
  (par exemple dans un dossier « Applications » du dossier personnel), car la mise à jour le remplace sur place.

Au premier lancement, Glacis demande où se trouve le dossier « Glacis » de la classe. Il le retient ensuite.
Pour passer de la maison à l'école, le plus simple est de le mettre dans **Nuage**, le cloud de l'Éducation nationale
(apps.education.fr), qui fonctionne sous Linux. Une clé USB convient aussi, seulement pour ce va-et-vient : sur un
seul ordinateur, elle n'apporte rien.

## 3. Mises à jour

Glacis vérifie lui-même s'il existe une nouvelle version (Réglages › Mises à jour) et propose de l'installer.
Chaque paquet est **signé** : Glacis refuse un fichier qui ne vient pas de glacis-classe.fr, ou qui est prévu pour une
autre installation (un `.deb` n'est jamais installé à la place d'une AppImage, ni l'inverse).

- **`.deb`** : une fenêtre demande le mot de passe d'administrateur, puis Glacis se ferme, s'installe et se rouvre.
- **AppImage** : **pas de mise à jour automatique pour l'instant.** Le site de Glacis (Cloudflare Pages) refuse les
  fichiers de plus de 25 Mo et l'AppImage en pèse environ 85 ; l'application ne peut télécharger que depuis
  glacis-classe.fr. L'AppImage se prend donc dans la page des Releases du dépôt public (`Releases › la version ›
  Assets`) et remplace l'ancien fichier à la main. Le code de remplacement sur place existe dans l'application
  (`installation.rs`), mais aucune fiche ne l'annonce. Le `.deb` se met à jour seul.

## 4. Fenêtre vide : Secure Boot et pilote NVIDIA

**Ce qu'on voit** : la fenêtre de Glacis s'ouvre mais reste vide (fond gris ou bleu pâle), même après un moment.

**La cause la plus fréquente** : la carte graphique n'a pas de pilote en marche. C'est souvent le cas des cartes
**NVIDIA** quand **Secure Boot** est activé. Secure Boot est une protection du démarrage de l'ordinateur : elle
refuse tout pilote qui n'est pas signé par une clé connue. Le pilote NVIDIA est bien installé, mais il est
refusé au démarrage.

**Ce que fait Glacis tout seul** : avant d'ouvrir sa fenêtre, Glacis regarde si un pilote graphique est en marche.
S'il n'en trouve aucun, il dessine tout avec le processeur (« rendu logiciel ») : un peu plus lent, mais la page
s'affiche. Son choix est noté dans le fichier `~/.local/share/fr.glacis-classe.glacis/logs/rendu-linux.txt`.

**Réparer le pilote (pour retrouver un affichage rapide, et pour tous les autres logiciels)** :
1. Dans un terminal, taper `nvidia-smi`. Si la commande répond « NVIDIA-SMI has failed », le pilote ne tourne pas.
2. Taper `mokutil --sb-state`. Si la réponse est « SecureBoot enabled », c'est bien Secure Boot qui bloque.
3. Taper `sudo update-secureboot-policy --enroll-key` et choisir un mot de passe provisoire (8 caractères ou plus).
4. Redémarrer. Un écran bleu « MOK management » apparaît : choisir **Enroll MOK**, puis **Continue**, **Yes**, taper le
   mot de passe provisoire, puis **Reboot**.
5. Après le redémarrage, `nvidia-smi` affiche le nom de la carte : le pilote fonctionne.

Si `nvidia-smi` n'existe pas : ouvrir « Pilotes additionnels » (Logiciels et mises à jour), choisir le pilote
`nvidia-driver-…` conseillé, appliquer, puis reprendre à l'étape 1.

**Si la fenêtre reste vide malgré tout** : lancer Glacis depuis un terminal en imposant le rendu logiciel,
`GLACIS_RENDU=logiciel glacis` (ou `GLACIS_RENDU=logiciel ./Glacis_<version>_amd64.AppImage`), puis écrire à
contact@glacis-classe.fr en joignant ce que le terminal affiche.
`GLACIS_RENDU=materiel` fait l'inverse : il garde la carte graphique même si Glacis n'a trouvé aucun pilote.
