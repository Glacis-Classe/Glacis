"""Paquets de version (outils/paquet.py), rangement dans site/ (outils/assembler.py) et choix des Releases
(outils/releases.py), sans réseau ni installateur réel."""

import json
import shutil
import tempfile
import unittest
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
from unittest import mock

import aide

import regles

paquet = aide.charger("paquet.py")
assembler = aide.charger("assembler.py")
releases = aide.charger("releases.py")


def faux_paquet(dossier, version, signe=True, linux=False, en_ligne=True):
    """Un paquet de version minimal, comme outils/paquet.py l'écrit (page factice, installateur factice) ; `linux` : avec
    le .deb ; `en_ligne` : avec la version en ligne, que les bêtas d'avant la 6.2.0-beta.3 n'ont pas."""
    dossier.mkdir(parents=True)
    page = f'<meta name="glacis-version" content="{version}">'.encode()
    (dossier / "Glacis.html").write_bytes(page)
    (dossier / paquet.nom_installateur(version)).write_bytes(b"MZ")
    fiche = {"version": version, "date": "2026-12-13", "titre": "t", "notes": ["n"]}
    fiche["fichiers"] = {"classe": {"url": "Glacis.html", "taille": len(page), "sha256": "0"}}
    (dossier / "fiche.json").write_text(json.dumps(fiche), encoding="utf-8")
    plateformes = ["windows-x86_64"] + (list(regles.PLATEFORMES_LINUX) if linux else [])
    for nom_plateforme in plateformes:
        # le .deb sert de gros paquet (pour essayer la limite du site) : ici trois cents octets contre deux
        gros = nom_plateforme.endswith("deb")
        (dossier / regles.nom_paquet(nom_plateforme, version)).write_bytes(b"paquet" * (50 if gros else 1))
    fiche_appli = {
        "version": version,
        "notes": "n",
        "pub_date": "x",
        "platforms": {
            nom_plateforme: {"signature": "sig" if signe else "", "url": paquet.adresse_paquet(nom_plateforme, version)}
            for nom_plateforme in plateformes
        },
    }
    (dossier / "latest.json").write_text(json.dumps(fiche_appli), encoding="utf-8")
    if en_ligne:
        paquet.zipper(_en_ligne(dossier.parent, version), dossier / "essayer.zip")


def _en_ligne(racine, version):
    """La version en ligne factice d'une version : index.html, qui dit son numéro, et un aperçu."""
    dossier = racine / f"en-ligne-{version}"
    (dossier / "apercus").mkdir(parents=True, exist_ok=True)
    (dossier / "index.html").write_text(version, encoding="utf-8")
    (dossier / "apercus" / "a.jpg").write_bytes(b"jpg")
    return dossier


class Noms(unittest.TestCase):
    def test_installateur_et_adresse(self):
        self.assertEqual(paquet.nom_installateur("6.0.1"), "Glacis_6.0.1_x64-setup.exe")
        self.assertEqual(paquet.nom_installateur("6.1.0-beta.1"), "Glacis_6.1.0-beta.1_x64-setup-essai.exe")
        self.assertEqual(
            paquet.adresse_installateur("6.1.0-rc.2"),
            "https://glacis-classe.fr/appli/essai/Glacis_6.1.0-rc.2_x64-setup-essai.exe",
        )
        self.assertEqual(
            paquet.adresse_installateur("6.0.1"), "https://glacis-classe.fr/appli/Glacis_6.0.1_x64-setup.exe"
        )

    def test_paquets_linux(self):
        """Les paquets Linux portent le milieu « amd64 » ; « -essai » avant l'extension pour une pré-version."""
        self.assertEqual(regles.nom_paquet("linux-x86_64-deb", "6.1.0"), "Glacis_6.1.0_amd64.deb")
        self.assertEqual(regles.nom_paquet("linux-x86_64-deb", "6.1.0-beta.1"), "Glacis_6.1.0-beta.1_amd64-essai.deb")
        self.assertEqual(
            paquet.adresse_paquet("linux-x86_64-deb", "6.1.0-beta.1"),
            "https://glacis-classe.fr/appli/essai/Glacis_6.1.0-beta.1_amd64-essai.deb",
        )

    def test_notes_de_la_version_du_code(self):
        """La version du code a ses notes : un titre et au moins une note."""
        titre, notes = paquet.lire_notes(paquet.version_du_code())
        self.assertTrue(titre)
        self.assertTrue(notes)


class SansLinux(unittest.TestCase):
    NOTES = ["Numération. La palette ne cache plus rien.", "Sans paquet Linux : il suivra avec la prochaine version."]

    def test_annonce_par_une_note(self):
        """Seule une note qui commence par ces mots compte : parler de Linux ne suffit pas."""
        self.assertTrue(paquet.sans_linux(self.NOTES))
        for ecriture in ("Sans paquet Linux\N{NO-BREAK SPACE}: il suivra.", "**Sans paquet Linux :** il suivra."):
            self.assertTrue(paquet.sans_linux([ecriture]), ecriture)
        self.assertFalse(paquet.sans_linux(["Linux. Une version sans paquet Linux : plus jamais."]))

    def test_un_deb_absent_s_annonce(self):
        """Sans .deb et sans note, ou avec les deux, rien ne part."""
        paquet.controler_linux(self.NOTES, None)
        paquet.controler_linux(self.NOTES[:1], "Glacis_6.2.2_amd64.deb")
        for notes, deb in ((self.NOTES[:1], None), (self.NOTES, "Glacis_6.2.2_amd64.deb")):
            with self.subTest(deb=deb), self.assertRaises(SystemExit):
                paquet.controler_linux(notes, deb)


class Rangement(unittest.TestCase):
    def setUp(self):
        """site/ de test dans un dossier temporaire (assembler.SITE remplacé le temps du test)."""
        self.dossier = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.dossier)
        self.site = self.dossier / "site"
        self.site.mkdir()
        ancien = assembler.SITE
        assembler.SITE = self.site
        self.addCleanup(setattr, assembler, "SITE", ancien)

    def ranger(self, *versions, signe=True, linux=(), sans_en_ligne=()):
        """Fabrique un paquet par version (avec les paquets Linux pour les versions de `linux`, sans la version en ligne pour
        celles de `sans_en_ligne`) et les range comme le ferait l'action."""
        paquets = []
        for version in versions:
            faux_paquet(
                self.dossier / version, version, signe, linux=version in linux, en_ligne=version not in sans_en_ligne
            )
            paquets.append(self.dossier / version)
        lus = [(dossier, *assembler.lire_paquet(dossier)) for dossier in paquets]
        with redirect_stdout(StringIO()):
            for dossier, fiche, fiche_appli, canal in lus:
                assembler.ranger(dossier, fiche, fiche_appli, canal)
            assembler.ranger_la_version_en_ligne([(dossier, fiche["version"]) for dossier, fiche, *_ in lus])
            assembler.essai_suit_stable()
            assembler.controler(signe=True)

    def lire(self, chemin):
        return json.loads((self.site / chemin).read_text(encoding="utf-8"))

    def test_stable_seule(self):
        """Une stable seule : sa page, sa fiche, son installateur ; l'essai annonce la stable."""
        self.ranger("6.0.1")
        self.assertEqual(self.lire("entrees/stable.json")["fichiers"]["classe"]["url"], "stable/Glacis.txt")
        dossier = self.site / "stable"
        self.assertEqual((dossier / "Glacis.txt").read_bytes(), (dossier / "Glacis.html").read_bytes())
        self.assertTrue((self.site / "appli" / "Glacis_6.0.1_x64-setup.exe").is_file())
        self.assertEqual(self.lire("appli/essai/latest.json")["version"], "6.0.1")
        self.assertTrue((self.site / "essayer" / "apercus" / "a.jpg").is_file())

    def version_en_ligne(self):
        """Le numéro de la version que le site montre dans essayer/."""
        return (self.site / "essayer" / "index.html").read_text(encoding="utf-8")

    def test_la_version_en_ligne_suit_la_plus_recente(self):
        """Une bêta plus récente que la stable montre la sienne ; l'ordre des paquets n'y change rien."""
        self.ranger("6.1.0-beta.10", "6.0.1")
        self.assertEqual(self.version_en_ligne(), "6.1.0-beta.10")

    def test_une_beta_sans_version_en_ligne_laisse_celle_de_la_stable(self):
        """Les bêtas publiées avant la 6.2.0-beta.3 n'ont pas de version en ligne."""
        self.ranger("6.0.1", "6.1.0-beta.1", sans_en_ligne=("6.1.0-beta.1",))
        self.assertEqual(self.version_en_ligne(), "6.0.1")

    def test_la_stable_reprend_la_version_en_ligne(self):
        """Une stable plus récente que la bêta montre de nouveau la sienne."""
        self.ranger("6.1.0", "6.1.0-rc.1")
        self.assertEqual(self.version_en_ligne(), "6.1.0")

    def test_une_stable_sans_version_en_ligne_refusee(self):
        with self.assertRaises(SystemExit):
            self.ranger("6.0.1", sans_en_ligne=("6.0.1",))

    def test_tutoriel_vivant_de_la_beta(self):
        """La liste du dépôt suit la version en ligne : ici, celle de la bêta, à la version du dépôt."""
        with mock.patch.object(assembler, "version_du_code", lambda: "6.1.0-beta.1"):
            self.ranger("6.0.1", "6.1.0-beta.1")
        self.assertTrue((self.site / "essayer" / "tutoriel-vivant.json").is_file())

    def test_tutoriel_vivant_du_depot(self):
        """La liste du dépôt se pose à côté de la version en ligne quand le dépôt est à la version publiée."""
        with mock.patch.object(assembler, "version_du_code", lambda: "6.0.1"):
            self.ranger("6.0.1")
        self.assertTrue((self.site / "essayer" / "tutoriel-vivant.json").is_file())

    def test_tutoriel_vivant_d_une_autre_version(self):
        """Un dépôt déjà passé à la suite ne change pas la version en ligne : sa liste citerait des boutons absents."""
        with mock.patch.object(assembler, "version_du_code", lambda: "6.1.0-beta.1"):
            self.ranger("6.0.1")
        self.assertFalse((self.site / "essayer" / "tutoriel-vivant.json").exists())

    def test_essai_plus_recent(self):
        """Une pré-version plus récente garde sa propre fiche d'application et son installateur."""
        self.ranger("6.0.1", "6.1.0-beta.1")
        self.assertEqual(self.lire("appli/essai/latest.json")["version"], "6.1.0-beta.1")
        self.assertTrue((self.site / "appli" / "essai" / "Glacis_6.1.0-beta.1_x64-setup-essai.exe").is_file())
        self.assertEqual(self.lire("entrees/essai.json")["fichiers"]["classe"]["url"], "essai/Glacis.txt")

    def test_essai_depasse(self):
        """Une pré-version dépassée par la stable n'est plus annoncée, et son installateur n'est plus publié."""
        self.ranger("6.1.0", "6.1.0-rc.1")
        self.assertEqual(self.lire("appli/essai/latest.json")["version"], "6.1.0")
        self.assertEqual(list((self.site / "appli" / "essai").glob("*.exe")), [])

    def test_paquets_linux_ranges(self):
        """Le .deb rejoint l'installateur dans appli/ et est annoncé par latest.json (l'AppImage n'est plus publiée)."""
        self.ranger("6.1.0", linux=("6.1.0",))
        self.assertEqual(
            sorted(self.lire("appli/latest.json")["platforms"]),
            ["linux-x86_64-deb", "windows-x86_64"],
        )
        for nom in ("Glacis_6.1.0_amd64.deb", "Glacis_6.1.0_x64-setup.exe"):
            self.assertTrue((self.site / "appli" / nom).is_file(), nom)

    def test_paquet_trop_gros_pour_le_site_reste_dans_la_release(self):
        """Cloudflare Pages refuse un fichier de plus de 25 Mio : un paquet trop gros n'est ni copié sur le site ni annoncé par
        son latest.json ; l'installateur reste."""
        ancienne = assembler.LIMITE_FICHIER_SITE
        assembler.LIMITE_FICHIER_SITE = 100
        self.addCleanup(setattr, assembler, "LIMITE_FICHIER_SITE", ancienne)
        self.ranger("6.1.0-beta.2", linux=("6.1.0-beta.2",))
        self.assertEqual(sorted(self.lire("appli/essai/latest.json")["platforms"]), ["windows-x86_64"])
        self.assertEqual(list((self.site / "appli" / "essai").glob("*.deb")), [])
        self.assertTrue((self.site / "appli" / "essai" / "Glacis_6.1.0-beta.2_x64-setup-essai.exe").is_file())

    def test_installateur_windows_trop_gros_refuse(self):
        """Sans installateur Windows sur le site, rien ne serait proposé : l'assemblage s'arrête."""
        ancienne = assembler.LIMITE_FICHIER_SITE
        assembler.LIMITE_FICHIER_SITE = 1
        self.addCleanup(setattr, assembler, "LIMITE_FICHIER_SITE", ancienne)
        with self.assertRaises(SystemExit):
            self.ranger("6.0.1")

    def test_essai_depasse_sans_paquets_linux(self):
        """Une pré-version dépassée par la stable ne laisse aucun paquet, Linux compris."""
        self.ranger("6.1.0", "6.1.0-rc.1", linux=("6.1.0-rc.1",))
        self.assertEqual(
            sorted((self.site / "appli" / "essai").iterdir()), [self.site / "appli" / "essai" / "latest.json"]
        )

    def test_paquet_linux_non_signe_refuse(self):
        with self.assertRaises(SystemExit):
            self.ranger("6.1.0", signe=False, linux=("6.1.0",))

    def test_non_signe_refuse(self):
        with self.assertRaises(SystemExit):
            self.ranger("6.0.1", signe=False)


class Choix(unittest.TestCase):
    def test_stable_et_essai(self):
        self.assertEqual(
            releases.choisir(["6.0.0", "6.0.1", "6.1.0-beta.1", "6.1.0-beta.2"]),
            {"stable": "6.0.1", "essai": "6.1.0-beta.2"},
        )

    def test_essai_depasse(self):
        self.assertEqual(releases.choisir(["6.1.0-rc.1", "6.1.0"]), {"stable": "6.1.0"})

    def test_etiquettes(self):
        self.assertTrue(releases.ETIQUETTE.match("v6.1.0-beta.1"))
        self.assertFalse(releases.ETIQUETTE.match("6.1.0"))
        self.assertFalse(releases.ETIQUETTE.match("v6.1"))

    def test_retirer_une_version(self):
        """La Release retirée redevient un brouillon : la stable d'avant reprend sa place, et une relance ne change rien."""
        publiees = {"v6.2.1": False, "v6.2.2": False, "v6.3.0-beta.1": False}

        def faux_gh(*arguments):
            """GitHub en mémoire : la liste des Releases, et le passage en brouillon."""
            if arguments[0] == "api":
                return json.dumps([{"tag_name": nom, "draft": brouillon} for nom, brouillon in publiees.items()])
            publiees[arguments[2]] = "--draft=true" in arguments
            return ""

        with mock.patch.object(releases, "gh", faux_gh), redirect_stdout(StringIO()):
            releases.retirer("o/n", "6.2.2")
            releases.retirer("o/n", "6.2.2")
            choix = releases.choisir(releases.versions_du_depot("o/n"))
            self.assertEqual(choix, {"stable": "6.2.1", "essai": "6.3.0-beta.1"})
            for refusee in ("6.2.1", "6.9.9"):  # la seule stable qui reste ; une version inconnue
                with self.subTest(refusee), self.assertRaises(SystemExit):
                    releases.retirer("o/n", refusee)
        self.assertEqual(publiees, {"v6.2.1": False, "v6.2.2": True, "v6.3.0-beta.1": False})


if __name__ == "__main__":
    unittest.main()
