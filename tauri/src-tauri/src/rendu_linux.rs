//! Rendu de la fenêtre sous Linux : par la carte graphique, ou par le processeur seul (rendu « logiciel »).
//! Le moteur d'affichage WebKitGTK dessine la page avec la carte graphique. Quand aucun pilote graphique n'est chargé
//! (cas vu sous Zorin OS : Secure Boot actif, pilote NVIDIA installé mais refusé au démarrage), il n'y a aucun
//! « nœud de rendu » dans /dev/dri (fichiers renderD128, renderD129…) : WebKitGTK ne trouve rien pour dessiner et la
//! fenêtre reste vide. Glacis le voit avant d'ouvrir la fenêtre et demande alors à WebKitGTK de tout dessiner avec
//! le processeur : plus lent, mais la page s'affiche. Le choix et sa raison sont écrits dans un petit journal.
//! La variable GLACIS_RENDU (« materiel » ou « logiciel ») permet d'imposer l'un ou l'autre pour un essai.
//! Ce module ne dépend d'aucune bibliothèque : ses tests se lancent seuls (rustc --test src/rendu_linux.rs).

use std::path::Path;

/// Les réglages de WebKitGTK et de Mesa (pilotes graphiques libres) qui font tout dessiner par le processeur.
pub const REGLAGES_LOGICIELS: [(&str, &str); 3] = [
    ("WEBKIT_DISABLE_COMPOSITING_MODE", "1"),
    ("WEBKIT_SKIA_ENABLE_CPU_RENDERING", "1"),
    ("LIBGL_ALWAYS_SOFTWARE", "1"),
];

/// Ce que Glacis a décidé pour le rendu, et pourquoi (phrase écrite au journal).
#[derive(Debug, PartialEq)]
pub struct ChoixDuRendu {
    pub logiciel: bool,
    pub raison: String,
}

/// Les noms des nœuds de rendu présents dans `dossier_dri` (d'ordinaire /dev/dri) : « renderD128 »…
/// Un dossier absent ou illisible donne une liste vide.
pub fn noeuds_de_rendu(dossier_dri: &Path) -> Vec<String> {
    let Ok(entrees) = std::fs::read_dir(dossier_dri) else {
        return Vec::new();
    };
    let mut noms: Vec<String> = entrees
        .filter_map(|entree| entree.ok())
        .map(|entree| entree.file_name().to_string_lossy().into_owned())
        .filter(|nom| nom.starts_with("renderD"))
        .collect();
    noms.sort();
    noms
}

/// Décide du rendu d'après la variable GLACIS_RENDU (`impose`) et les nœuds de rendu trouvés.
pub fn choisir(impose: Option<&str>, noeuds: &[String]) -> ChoixDuRendu {
    let choix = |logiciel: bool, raison: String| ChoixDuRendu { logiciel, raison };
    match impose {
        Some("logiciel") => choix(true, "rendu logiciel imposé par GLACIS_RENDU".into()),
        Some("materiel") => choix(false, "rendu par la carte graphique imposé par GLACIS_RENDU".into()),
        _ if noeuds.is_empty() => choix(
            true,
            "aucun pilote graphique chargé (aucun nœud de rendu dans /dev/dri) : rendu logiciel".into(),
        ),
        _ => choix(false, format!("rendu par la carte graphique ({})", noeuds.join(", "))),
    }
}

/// Les réglages à poser pour ce choix : ceux du rendu logiciel, sauf ceux que la personne a déjà donnés elle-même
/// (`deja_pose` dit si une variable existe déjà). Un rendu par la carte graphique ne pose rien.
pub fn reglages_a_poser(choix: &ChoixDuRendu, deja_pose: impl Fn(&str) -> bool) -> Vec<(&'static str, &'static str)> {
    if !choix.logiciel {
        return Vec::new();
    }
    REGLAGES_LOGICIELS
        .iter()
        .copied()
        .filter(|(nom, _)| !deja_pose(nom))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    fn noms(liste: &[&str]) -> Vec<String> {
        liste.iter().map(|nom| nom.to_string()).collect()
    }

    #[test]
    fn sans_noeud_de_rendu_le_rendu_est_logiciel() {
        let choix = choisir(None, &[]);
        assert!(choix.logiciel);
        assert!(choix.raison.contains("aucun pilote graphique"));
    }

    #[test]
    fn avec_un_noeud_de_rendu_la_carte_graphique_dessine() {
        let choix = choisir(None, &noms(&["renderD128"]));
        assert!(!choix.logiciel);
        assert!(choix.raison.contains("renderD128"));
    }

    #[test]
    fn la_variable_glacis_rendu_impose_son_choix() {
        assert!(choisir(Some("logiciel"), &noms(&["renderD128"])).logiciel);
        assert!(!choisir(Some("materiel"), &[]).logiciel);
        // une valeur inconnue est ignorée : on regarde les nœuds
        assert!(choisir(Some("autre"), &[]).logiciel);
    }

    #[test]
    fn les_reglages_deja_donnes_ne_sont_pas_remplaces() {
        let choix = choisir(None, &[]);
        let poses = reglages_a_poser(&choix, |nom| nom == "LIBGL_ALWAYS_SOFTWARE");
        assert_eq!(poses.len(), 2);
        assert!(poses.iter().all(|(nom, _)| *nom != "LIBGL_ALWAYS_SOFTWARE"));
    }

    #[test]
    fn la_carte_graphique_ne_demande_aucun_reglage() {
        let choix = choisir(None, &noms(&["renderD128"]));
        assert!(reglages_a_poser(&choix, |_| false).is_empty());
    }

    #[test]
    fn seuls_les_noeuds_de_rendu_sont_comptes() {
        let dossier = std::env::temp_dir().join(format!("glacis-dri-{}", std::process::id()));
        fs::create_dir_all(&dossier).unwrap();
        for nom in ["card0", "renderD129", "renderD128"] {
            fs::write(dossier.join(nom), "").unwrap();
        }
        assert_eq!(noeuds_de_rendu(&dossier), noms(&["renderD128", "renderD129"]));
        fs::remove_dir_all(&dossier).unwrap();
        assert!(noeuds_de_rendu(&dossier).is_empty());
    }
}
