"""Répartir une suite de scénarios sur plusieurs machines, sans en perdre un seul (appelé par tests/cibles.py).

    python3 tests/cibles.py --publication --machine 2/6 --compte-rendu 2.json   joue la part de la deuxième machine sur six
    python3 tests/cibles.py --publication --controler DOSSIER                   relit les comptes rendus des six machines

Chaque machine calcule la même répartition à partir du même code (durées de tests/carte-scenarios.json), joue sa part et
écrit ce qu'elle a joué. Le contrôle repart de la liste complète de la suite, et non de ce que les machines disaient devoir
jouer : chaque scénario doit y être une fois, et une seule, réussi. Une machine absente, un scénario oublié, joué deux fois,
inconnu ou en échec, et le contrôle échoue. L'action « Vérifier » joue ainsi la suite Chromium et le jeu WebKit
(docs/TESTS.md § 5)."""

import collections
import json


def lire_machine(machine):
    """« 2/6 » → (2, 6), ou une erreur si cette machine n'existe pas."""
    rang, _, nombre = machine.partition("/")
    if not (rang.isdecimal() and nombre.isdecimal() and 1 <= int(rang) <= int(nombre)):
        raise ValueError(f"--machine {machine} : il faut k/n avec 1 ≤ k ≤ n")
    return int(rang), int(nombre)


def repartir(noms, duree_de, nombre):
    """Les noms en autant de parts de durées voisines : le plus long d'abord, dans la part la moins chargée.
    Toujours la même réponse pour les mêmes noms ; dans une part, l'ordre d'origine est gardé."""
    charges, parts = [0] * nombre, [set() for _ in range(nombre)]
    for nom in sorted(noms, key=lambda nom: (-duree_de(nom), noms.index(nom))):
        legere = charges.index(min(charges))
        parts[legere].add(nom)
        charges[legere] += duree_de(nom)
    return [[nom for nom in noms if nom in part] for part in parts]


def ecrire_le_compte_rendu(chemin, machine, moteur, joues, echecs):
    """Ce qu'une machine a joué : son rang, le moteur, et pour chaque scénario s'il a réussi (relances comprises)."""
    resultats = {nom: nom not in echecs for nom in joues}
    contenu = {"machine": machine, "moteur": moteur, "scenarios": resultats}
    chemin.parent.mkdir(parents=True, exist_ok=True)
    chemin.write_text(json.dumps(contenu, ensure_ascii=False, indent=1), encoding="utf-8")


def defauts_des_comptes_rendus(comptes_rendus, attendus, moteur):
    """Tout ce qui manque pour que ces comptes rendus prouvent la suite entière (liste vide : la preuve est complète)."""
    defauts = []
    machines = collections.Counter(compte_rendu["machine"] for compte_rendu in comptes_rendus)
    nombres = {lire_machine(machine)[1] for machine in machines}
    if len(nombres) != 1:
        return [f"machines incompatibles ou absentes : {', '.join(sorted(machines)) or 'aucun compte rendu'}"]
    nombre = nombres.pop()
    for machine in (f"{rang}/{nombre}" for rang in range(1, nombre + 1)):
        if machines[machine] != 1:
            defauts.append(f"machine {machine} : {machines[machine]} compte(s) rendu(s) au lieu d'un")
    autres = {compte_rendu["moteur"] for compte_rendu in comptes_rendus} - {moteur}
    if autres:
        defauts.append(f"joué dans {', '.join(sorted(autres))} au lieu de {moteur}")
    fois = collections.Counter(nom for compte_rendu in comptes_rendus for nom in compte_rendu["scenarios"])
    defauts += [f"« {nom} » n'a pas été joué" for nom in attendus if not fois[nom]]
    defauts += [f"« {nom} » a été joué {fois[nom]} fois" for nom in attendus if fois[nom] > 1]
    defauts += [f"« {nom} » n'est pas dans la suite" for nom in fois if nom not in attendus]
    for compte_rendu in comptes_rendus:
        rates = [nom for nom, reussi in compte_rendu["scenarios"].items() if reussi is not True]
        defauts += [f"« {nom} » a échoué (machine {compte_rendu['machine']})" for nom in rates]
    return defauts


def controler(dossier, attendus, moteur, ecrire):
    """Relit les comptes rendus rangés dans ce dossier et dit si, ensemble, ils prouvent toute la suite."""
    fichiers = sorted(dossier.rglob("*.json"))
    comptes_rendus = [json.loads(fichier.read_text(encoding="utf-8")) for fichier in fichiers]
    defauts = (
        defauts_des_comptes_rendus(comptes_rendus, attendus, moteur) if attendus else ["la suite attendue est vide"]
    )
    for compte_rendu in sorted(comptes_rendus, key=lambda compte_rendu: lire_machine(compte_rendu["machine"])):
        ecrire(f"  machine {compte_rendu['machine']} : {len(compte_rendu['scenarios'])} scénario(s)")
    for defaut in defauts:
        ecrire("✗ " + defaut)
    if not defauts:
        ecrire(f"✓ {len(attendus)} scénarios attendus, chacun joué une fois et réussi ({moteur}).")
    return not defauts
