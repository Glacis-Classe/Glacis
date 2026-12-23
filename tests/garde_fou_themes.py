"""Fautes glissées du contrôle des thèmes (build/verifier-theme.py) : un thème « bon » passe sans erreur ni attention, et
chacune de ses variantes abîmées (format, couleurs, zones, identifiants, dessins, textes, styles, dessins cuits) donne au
moins les codes attendus ; le thème d'origine de Glacis passe aussi sans rien. Test sans navigateur."""

import importlib.util
import json
import pathlib
import sys

RACINE = pathlib.Path(__file__).resolve().parent.parent
_specification = importlib.util.spec_from_file_location("verifier_theme", RACINE / "build" / "verifier-theme.py")
controle = importlib.util.module_from_spec(_specification)
_specification.loader.exec_module(controle)

SVG_BON = "<g><circle cx='5' cy='5' r='4' fill='#2f8f4e'/><path d='M1 9h8' stroke='#7a4a2a' stroke-width='1'/></g>"


def _collection_bonne():
    """La collection « bon » : elle passe tous les contrôles ; chaque cas d'essai en est une variante abîmée."""
    # des couleurs qui passent tous les contrôles : socle du thème « bon »
    base = {"bg": "#f7f4ec", "accent": "#2f4fa8", "soft": "#e6edfb", "motif": "#cfe3ff"}
    return {
        "format": "ma-classe-themes",
        "nom": "Essai bon",
        "auteur": "Franck VARAULT",
        "description": "Sapins et neige.",
        "illustrations": {
            "sapin": {"viewBox": "0 0 10 10", "svg": SVG_BON},
            "fond": {
                "viewBox": "0 0 160 90",
                "svg": "<rect width='160' height='90' fill='#f4f1ea'/><path d='M0 80h160v10H0z' fill='#ffffff'/>",
            },
            "degr": {
                "viewBox": "0 0 10 10",
                "svg": "<defs><linearGradient id='essai-bon-ciel'><stop offset='0' stop-color='#ffffff'/></linearGradient></defs><rect width='10' height='10' fill='url(#essai-bon-ciel)'/>",
            },
        },
        "themes": {
            "hiver": {
                **base,
                "nom": "Hiver",
                "fond": "fond",
                "scene": "sapin",
                "ornements": [
                    {"ill": "sapin", "zone": "start", "x": 12, "y": 80, "w": 8},
                    {"ill": "sapin", "zone": "now", "x": 94, "y": 90, "w": 6},
                    {"ill": "degr", "zone": "start", "x": 88, "y": 20, "w": 6},
                ],
            }
        },
    }


class _CasDEssai:
    """Les cas d'essai : la collection « bon » et ses variantes abîmées, avec les codes attendus pour chacune."""

    def __init__(self, bon):
        self.bon = bon
        # un cas = un nom, un fichier, les erreurs et les attentions attendues
        self.liste = [("bon", bon, set(), set())]

    def variante(self, nom, modif, erreurs, attentions=frozenset()):
        """Ajoute une copie de « bon » modifiée par « modif », avec les erreurs et attentions attendues."""
        collection = json.loads(json.dumps(self.bon))
        modif(collection)
        self.liste.append((nom, collection, set(erreurs), set(attentions)))


def _variantes_de_format_et_de_zones(cas):
    """Variantes sur le format (F), les couleurs (C) et les zones des ornements (Z)."""
    # le format du fichier (F1) et les couleurs de base (F7, C1, C2, C6)
    cas.variante("format", lambda collection: collection.update(format="autre"), {"F1"})
    cas.variante("couleur invalide", lambda collection: collection["themes"]["hiver"].update(accent="bleu"), {"F7"})
    cas.variante(
        "accent trop clair", lambda collection: collection["themes"]["hiver"].update(accent="#9db7e8"), {"C1", "C2"}
    )
    cas.variante(
        "accent = sélection", lambda collection: collection["themes"]["hiver"].update(accent="#2f6fd5"), set(), {"C6"}
    )
    cas.variante(
        "zone invisible",
        lambda collection: collection["themes"]["hiver"]["ornements"].append(
            {"ill": "sapin", "zone": "top", "x": 5, "y": 5, "w": 5}
        ),
        {"Z1"},
    )
    cas.variante(
        "zone réécrite",
        lambda collection: collection["themes"]["hiver"]["ornements"].append(
            {"ill": "sapin", "zone": "date", "x": 5, "y": 5, "w": 5}
        ),
        set() if controle.MOTEUR_REPOSE else {"Z2"},
        {"Z2"} if controle.MOTEUR_REPOSE else set(),
    )
    cas.variante(
        "sous le texte",
        lambda collection: collection["themes"]["hiver"]["ornements"].append(
            {"ill": "sapin", "zone": "now", "x": 50, "y": 50, "w": 10}
        ),
        set(),
        {"Z4"},
    )
    cas.variante(
        "dessus",
        lambda collection: collection["themes"]["hiver"]["ornements"].append(
            {"ill": "sapin", "zone": "next", "x": 95, "y": 5, "w": 5, "dessus": True}
        ),
        {"Z4"},
    )
    cas.variante(
        "id de la page",
        lambda collection: collection["illustrations"]["degr"].update(
            svg=collection["illustrations"]["degr"]["svg"].replace("essai-bon-ciel", "date")
        ),
        {"I1"} if controle.ids_de_la_page() and not controle.MOTEUR_ISOLE else set(),
    )


def _variantes_d_identifiants_et_de_dessins(cas):
    """Variantes sur les identifiants (I), les images et balises (N) et le flou (P4)."""
    # les identifiants : collision avec la page (I1), préfixe (I2), doublon (I3), zone masquée (I4), référence absente (I6)
    cas.variante(
        "id sans préfixe",
        lambda collection: collection["illustrations"]["degr"].update(
            svg=collection["illustrations"]["degr"]["svg"].replace("essai-bon-ciel", "ciel")
        ),
        set(),
        set() if controle.MOTEUR_ISOLE else {"I2"},
    )
    cas.variante(
        "id en double",
        lambda collection: collection["illustrations"].update(degr2=dict(collection["illustrations"]["degr"])),
        set() if controle.MOTEUR_ISOLE else {"I3"},
    )
    cas.variante(
        "id dans zone masquée",
        lambda collection: collection["themes"]["hiver"]["ornements"].append(
            {"ill": "degr", "zone": "top", "x": 5, "y": 5, "w": 5}
        ),
        {"Z1"} if controle.MOTEUR_ISOLE else {"I4", "Z1"},
    )
    cas.variante(
        "référence à un autre dessin",
        lambda collection: collection["illustrations"]["sapin"].update(
            svg="<rect width='10' height='10' fill='url(#essai-bon-ciel)'/>"
        ),
        {"I6"},
    )
    cas.variante(
        "image matricielle",
        lambda collection: collection["illustrations"]["sapin"].update(
            svg="<image href='data:image/png;base64,iVBORw0KGgo=' width='10' height='10'/>"
        ),
        {"N6"},
    )
    cas.variante(
        "lien externe",
        lambda collection: collection["illustrations"]["sapin"].update(
            svg="<image href='https://exemple.fr/a.png' width='10' height='10'/>"
        ),
        {"N3", "N6"},
    )
    cas.variante(
        "balise retirée",
        lambda collection: collection["illustrations"]["sapin"].update(svg=SVG_BON + "<text x='1' y='5'>Noël</text>"),
        set(),
        {"N4"},
    )
    cas.variante(
        "flou",
        lambda collection: collection["illustrations"]["sapin"].update(
            svg="<defs><filter id='essai-bon-f'><feGaussianBlur stdDeviation='2'/></filter></defs><circle cx='5' cy='5' r='4' filter='url(#essai-bon-f)'/>"
        ),
        {"P4"},
    )


def _variantes_de_textes_et_de_styles(cas):
    """Variantes sur les textes (T), le diaporama (Z5) et les styles (F10, P4)."""
    cas.variante("IA", lambda collection: collection.update(description="Images générées par IA."), {"T1"})
    cas.variante(
        "laïcité",
        lambda collection: collection["illustrations"].update(creche={"viewBox": "0 0 10 10", "svg": SVG_BON}),
        {"T2"},
    )
    cas.variante("personnage", lambda collection: collection["themes"]["hiver"].update(nom="Olaf et la neige"), {"T3"})
    cas.variante(
        "diaporama", lambda collection: collection["themes"]["hiver"].update(scene=["sapin", "fond"]), set(), {"Z5"}
    )
    cas.variante(
        "style doux",
        lambda collection: collection["themes"]["hiver"].update(style={"doux": True, "seyes": True}),
        set(),
        set() if "doux" in controle.STYLE_BOOL else {"F10"},
    )
    cas.variante(
        "style inconnu",
        lambda collection: collection["themes"]["hiver"].update(style={"brillant": True}),
        set(),
        {"F10"},
    )
    cas.variante(
        "aquarelle", lambda collection: collection["themes"]["hiver"].update(style={"aquarelle": True}), {"P4"}
    )


def _variantes_de_dessins_cuits(cas):
    """Variantes sur les dessins « cuits » (P4, P5) puis sur le bandeau, les références, le motif et le style."""
    # les dessins « cuits » (l'aquarelle) : un filtre n'est permis que dans un dessin cuit (P4), posé en fond (P5)
    cuit_svg = (
        "<defs><filter id='essai-bon-a'><feTurbulence type='fractalNoise' baseFrequency='.03' result='o'/>"
        "<feDisplacementMap in='SourceGraphic' in2='o' scale='4'/></filter></defs>"
        "<rect width='160' height='90' fill='#f4f1ea'/><g filter='url(#essai-bon-a)'><path d='M0 80h160v10H0z' fill='#dfe6f0'/></g>"
    )
    if controle.MOTEUR_CUIT:
        cas.variante(
            "aquarelle cuite",
            lambda collection: collection["illustrations"]["fond"].update(cuire=True, svg=cuit_svg),
            set(),
        )
        cas.variante(
            "cuite hors du fond",
            lambda collection: (
                collection["illustrations"]["fond"].update(cuire=True, svg=cuit_svg),
                collection["themes"]["hiver"]["ornements"].append(
                    {"ill": "fond", "zone": "start", "x": 50, "y": 90, "w": 20}
                ),
            ),
            set(),
            {"P5"},
        )
    cas.variante(
        "filtre sans cuisson", lambda collection: collection["illustrations"]["fond"].update(svg=cuit_svg), {"P4"}
    )
    cas.variante("bandeau", lambda collection: collection["themes"]["hiver"].update(bandeau="sapin"), {"Z1"})
    cas.variante(
        "illustration inconnue",
        lambda collection: collection["themes"]["hiver"]["ornements"].append(
            {"ill": "lutin", "zone": "start", "x": 5, "y": 5, "w": 5}
        ),
        {"F8"},
    )
    cas.variante(
        "motif foncé", lambda collection: collection["themes"]["hiver"].update(motif="#d8a45a"), set(), {"C11"}
    )
    cas.variante(
        "contraste de style",
        lambda collection: collection["themes"]["hiver"].update(style={"entete": "#16344a", "texteEntete": "#2a3f55"}),
        {"C8"},
    )


def essai():
    """Le contrôle sur des cas connus : chaque cas doit produire exactement les codes attendus (ou au moins)."""
    cas = _CasDEssai(_collection_bonne())
    # d'abord le format (F) et les couleurs (C), puis les zones (Z), les identifiants (I), les images et balises (N), le flou (P4)
    _variantes_de_format_et_de_zones(cas)
    _variantes_d_identifiants_et_de_dessins(cas)
    # les textes (T) : mention de l'IA, symbole religieux, personnage protégé ; puis le diaporama (Z5) et les styles (F10, P4)
    _variantes_de_textes_et_de_styles(cas)
    # les dessins « cuits » (l'aquarelle) : un filtre n'est permis que dans un dessin cuit (P4), posé en fond (P5)
    _variantes_de_dessins_cuits(cas)
    # le thème d'origine de Glacis doit passer sans erreur ni attention
    cas.liste.append(("Glacis d'origine", controle.theme_glacis(), set(), set()))
    tout_va_bien = True
    # « bon » et Glacis d'origine : aucune erreur ni attention ; les autres : au moins les erreurs et attentions attendues
    for nom, collection, erreurs_attendues, attentions_attendues in cas.liste:
        rapport = controle.verifier(collection, taille=len(json.dumps(collection)))
        erreurs = {ligne[1] for ligne in rapport.erreurs}
        attentions = {ligne[1] for ligne in rapport.attentions}
        bien = (erreurs == erreurs_attendues) if nom in ("bon", "Glacis d'origine") else erreurs_attendues <= erreurs
        bien = (
            bien and (attentions_attendues <= attentions) and (nom not in ("bon", "Glacis d'origine") or not attentions)
        )
        print(
            ("  ok   " if bien else "  ÉCHEC ")
            + f"{nom} : erreurs {sorted(erreurs) or '—'}, attentions {sorted(attentions) or '—'}"
        )
        if not bien:
            tout_va_bien = False
            for ligne in rapport.lignes:
                print("        ", *ligne)
    print(
        "Contrôle des thèmes : tout est bon."
        if tout_va_bien
        else "Contrôle des thèmes : des cas ne donnent pas le résultat attendu."
    )
    return tout_va_bien


if __name__ == "__main__":
    reussi = essai()
    print("erreurs:", "aucune" if reussi else "des cas ne donnent pas le résultat attendu")
    sys.exit(0 if reussi else 1)
