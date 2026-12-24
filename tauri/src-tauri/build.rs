//! Préparation de la compilation par Tauri, avec la liste des commandes de Glacis.
//!
//! Pourquoi une liste ? Sans elle, Tauri autorise les commandes de l'application (lister, lire, ecrire…) à TOUTE
//! page servie par l'application elle-même, quelle que soit la fenêtre : le fichier capabilities/default.json
//! (« fenêtre main seulement ») ne s'appliquait qu'aux fonctions de Tauri (fenêtre, dialogues…), pas à ces
//! commandes. Avec la liste, Tauri fabrique une permission « allow-<commande> » pour chacune, et seule une fenêtre
//! qui la reçoit dans capabilities/default.json peut l'appeler : la fenêtre principale « main », et elle seule
//! (audit de sécurité, lot A, 1er décembre 2026).
//!
//! Ajouter une commande : l'écrire dans generate_handler! (src/lib.rs), dans COMMANDES ci-dessous, et sa
//! permission « allow-<commande> » (tirets à la place des « _ ») dans capabilities/default.json. Un oubli arrête la
//! compilation avec un message qui dit quoi corriger (verifier_commandes).

/// Les commandes de src/lib.rs (generate_handler!), dans le même ordre.
const COMMANDES: &[&str] = &[
    "lister",
    "infos",
    "lire",
    "ecrire",
    "creer_dossier",
    "supprimer",
    "choisir_dossier",
    "dossier_retenu",
    "reprendre_dossier",
    "plein_ecran",
    "ouvrir_url",
    "ouvrir_site",
    "installer_paquet",
    "systeme",
    "licences_rust",
    "origine_appli",
];

fn main() {
    verifier_commandes();
    tauri_build::try_build(
        tauri_build::Attributes::new().app_manifest(tauri_build::AppManifest::new().commands(COMMANDES)),
    )
    .expect("préparation de Tauri impossible");
}

/// Arrête la compilation si COMMANDES, generate_handler! (src/lib.rs) et capabilities/default.json ne disent pas
/// la même chose : une commande oubliée dans la liste serait refusée à la page (Glacis ne marcherait plus), une
/// commande oubliée dans generate_handler! n'existerait pas.
fn verifier_commandes() {
    println!("cargo:rerun-if-changed=src/lib.rs");
    println!("cargo:rerun-if-changed=capabilities");
    let lib = std::fs::read_to_string("src/lib.rs").expect("src/lib.rs illisible");
    let marque = "generate_handler![";
    let debut = lib.find(marque).expect("generate_handler! introuvable dans src/lib.rs") + marque.len();
    let fin = debut
        + lib[debut..]
            .find(']')
            .expect("generate_handler! sans « ] » dans src/lib.rs");
    let declarees: Vec<&str> = lib[debut..fin]
        .split(',')
        .map(str::trim)
        .filter(|nom| !nom.is_empty())
        .collect();
    if declarees != COMMANDES {
        panic!(
            "les commandes de generate_handler! (src/lib.rs) et la liste COMMANDES (build.rs) diffèrent :\n  \
             lib.rs   : {declarees:?}\n  build.rs : {COMMANDES:?}\nMettre les deux listes d'accord (même ordre)."
        );
    }
    let capacites = std::fs::read_to_string("capabilities/default.json").expect("capabilities/default.json illisible");
    for commande in COMMANDES {
        let permission = format!("\"allow-{}\"", commande.replace('_', "-"));
        if !capacites.contains(&permission) {
            panic!("la permission {permission} manque dans capabilities/default.json : la page ne pourrait pas appeler « {commande} »");
        }
    }
}
