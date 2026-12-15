"""Contrôle des signatures d'installateurs (outils/signer-appli.py), avec une clé et des signatures fabriquées ici.

Le format est celui de Minisign tel que Tauri l'écrit et que l'application le vérifie : clé « Ed » + identifiant +
clé publique ; signature « ED » (empreinte BLAKE2b-512 du fichier) ; commentaire de confiance signé, qui nomme le fichier.
"""

import base64
import hashlib
import json
import os
import tempfile
import unittest
from pathlib import Path

import aide
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

signer_appli = aide.charger("signer-appli.py")
NOM = "Glacis_6.0.0-beta.30_x64-setup-essai.exe"


def enrober(*lignes):
    """Texte de clé ou de signature tel que Tauri l'écrit : les lignes, encodées en base64."""
    return base64.b64encode(("\n".join(lignes) + "\n").encode("utf-8")).decode()


def cle_publique(prive, identifiant):
    pub = prive.public_key().public_bytes_raw()
    return enrober("untrusted comment: clé de test", base64.b64encode(b"Ed" + identifiant + pub).decode())


def signature(prive, identifiant, fichier, nom=NOM):
    """Fabrique une signature de test d'un fichier, au format de l'outil de signature de l'application."""
    empreinte = hashlib.blake2b(fichier.read_bytes()).digest()
    signature_brute = b"ED" + identifiant + prive.sign(empreinte)
    commentaire = f"timestamp:1\tfile:{nom}"
    globale = prive.sign(signature_brute[10:] + commentaire.encode("utf-8"))
    return enrober(
        "untrusted comment: signature de test",
        base64.b64encode(signature_brute).decode(),
        "trusted comment: " + commentaire,
        base64.b64encode(globale).decode(),
    )


class Paquets(unittest.TestCase):
    def setUp(self):
        """Un paquet de version minimal : latest.json et les fichiers qu'il annonce."""
        self.dossier = Path(tempfile.mkdtemp())
        self.fiche = self.dossier / "latest.json"

    def ecrire(self, plateformes, poser=None):
        """latest.json annonçant `plateformes` ({plateforme: nom}) ; `poser` : les noms réellement posés à côté."""
        annonces = {
            nom: {"signature": "", "url": f"https://glacis-classe.fr/appli/{fichier}"}
            for nom, fichier in plateformes.items()
        }
        self.fiche.write_text(json.dumps({"version": "6.1.0", "platforms": annonces}), encoding="utf-8")
        for fichier in plateformes.values() if poser is None else poser:
            (self.dossier / fichier).write_bytes(b"x")

    def test_windows_et_linux(self):
        self.ecrire(
            {
                "windows-x86_64": "Glacis_6.1.0_x64-setup.exe",
                "linux-x86_64-deb": "Glacis_6.1.0_amd64.deb",
                "linux-x86_64-appimage": "Glacis_6.1.0_amd64.AppImage",
            }
        )
        _, trouves = signer_appli.paquets(self.fiche)
        self.assertEqual([nom for nom, _ in trouves], ["windows-x86_64", "linux-x86_64-deb", "linux-x86_64-appimage"])

    def test_paquet_annonce_mais_absent(self):
        self.ecrire(
            {"windows-x86_64": "Glacis_6.1.0_x64-setup.exe", "linux-x86_64-deb": "Glacis_6.1.0_amd64.deb"},
            poser=["Glacis_6.1.0_x64-setup.exe"],
        )
        with self.assertRaises(SystemExit) as arret:
            signer_appli.paquets(self.fiche)
        self.assertIn("Glacis_6.1.0_amd64.deb manquant", str(arret.exception))

    def test_sans_installateur_windows(self):
        self.ecrire({"linux-x86_64-deb": "Glacis_6.1.0_amd64.deb"})
        with self.assertRaises(SystemExit):
            signer_appli.paquets(self.fiche)


class Verification(unittest.TestCase):
    def setUp(self):
        """Prépare un faux installateur dans un dossier temporaire et une clé de test avec son identifiant."""
        self.dossier = Path(tempfile.mkdtemp())
        self.exe = self.dossier / NOM
        self.exe.write_bytes(os.urandom(4096))
        self.prive = Ed25519PrivateKey.generate()
        self.id = b"\x01\x02\x03\x04\x05\x06\x07\x08"
        self.cle = cle_publique(self.prive, self.id)

    def test_bonne_signature(self):
        signer_appli.verifier(self.exe, signature(self.prive, self.id, self.exe), self.cle, "6.0.0-beta.30")

    def test_autre_cle(self):
        """Une signature faite par une autre clé est refusée."""
        autre = Ed25519PrivateKey.generate()
        sig = signature(autre, b"\x09" * 8, self.exe)
        with self.assertRaisesRegex(ValueError, "autre clé"):
            signer_appli.verifier(self.exe, sig, self.cle, "6.0.0-beta.30")

    def test_meme_identifiant_mauvaise_cle(self):
        autre = Ed25519PrivateKey.generate()
        with self.assertRaisesRegex(ValueError, "invalide"):
            signer_appli.verifier(self.exe, signature(autre, self.id, self.exe), self.cle, "6.0.0-beta.30")

    def test_fichier_modifie(self):
        """Un installateur modifié après sa signature est refusé."""
        sig = signature(self.prive, self.id, self.exe)
        self.exe.write_bytes(self.exe.read_bytes() + b"!")
        with self.assertRaisesRegex(ValueError, "invalide"):
            signer_appli.verifier(self.exe, sig, self.cle, "6.0.0-beta.30")

    def test_paquets_linux(self):
        """Le contrôle vaut aussi pour un .deb et une AppImage (le nom signé en donne le format)."""
        for nom in ("Glacis_6.1.0_amd64.deb", "Glacis_6.1.0-beta.1_amd64-essai.AppImage"):
            fichier = self.dossier / nom
            fichier.write_bytes(os.urandom(2048))
            version = "6.1.0-beta.1" if "beta" in nom else "6.1.0"
            signer_appli.verifier(fichier, signature(self.prive, self.id, fichier, nom), self.cle, version)

    def test_autre_nom_signe(self):
        sig = signature(self.prive, self.id, self.exe, nom="Glacis_6.0.0-beta.29_x64-setup-essai.exe")
        with self.assertRaisesRegex(ValueError, "sans le nom"):
            signer_appli.verifier(self.exe, sig, self.cle, "6.0.0-beta.30")

    def test_autre_version(self):
        with self.assertRaisesRegex(ValueError, "version"):
            signer_appli.verifier(self.exe, signature(self.prive, self.id, self.exe), self.cle, "6.0.0-beta.31")

    def test_une_des_cles_acceptees(self):
        """Pendant un changement de clé : la signature passe avec l'une des clés acceptées."""
        autre = cle_publique(Ed25519PrivateKey.generate(), b"\x09" * 8)
        sig = signature(self.prive, self.id, self.exe)
        signer_appli.verifier_une(self.exe, sig, [autre, self.cle], "6.0.0-beta.30")
        with self.assertRaises(ValueError):
            signer_appli.verifier_une(self.exe, sig, [autre], "6.0.0-beta.30")

    def test_cle_de_l_application(self):
        """La clé publique lue dans tauri/src-tauri/src/lib.rs est une clé Minisign (« Ed » + identifiant + 32 octets)."""
        k = base64.b64decode(signer_appli.lignes(signer_appli.cle_application())[1])
        self.assertEqual((k[:2], len(k)), (b"Ed", 42))


if __name__ == "__main__":
    unittest.main()
