//! Les réglages que Glacis pose dans son environnement pour son seul moteur d'affichage (rendu et polices sous Linux).
//! Un programme lancé par Glacis hérite de cet environnement : le navigateur ouvert depuis Glacis écrirait dans la
//! liste de polices de Glacis (celle que src/polices_linux.rs met à l'abri) et dessinerait parfois sans la carte
//! graphique ; une nouvelle version, rouverte après une mise à jour, garderait les réglages de l'ancienne. Ce module
//! retient donc ce que Glacis a posé, et le retire des programmes qu'il lance.
//! Une variable déjà réglée par la personne n'est jamais changée ni retirée. Sous Windows, rien n'est posé.
//! Ce module ne dépend d'aucune bibliothèque : ses tests se lancent seuls (rustc --test src/environnement.rs).

use std::{
    ffi::OsStr,
    process::Command,
    sync::{Mutex, PoisonError},
};

/// Les noms des variables posées par Glacis depuis son démarrage.
static POSEES: Mutex<Vec<&'static str>> = Mutex::new(Vec::new());

/// Pose une variable, sauf si elle existe déjà ; rend vrai si Glacis l'a posée. À n'appeler qu'au tout début du
/// programme, avant qu'il ait plusieurs fils : changer l'environnement n'est pas sûr ensuite.
#[cfg_attr(not(target_os = "linux"), allow(dead_code))]
pub fn poser(nom: &'static str, valeur: impl AsRef<OsStr>) -> bool {
    if std::env::var_os(nom).is_some() {
        return false;
    }
    std::env::set_var(nom, valeur);
    POSEES.lock().unwrap_or_else(PoisonError::into_inner).push(nom);
    true
}

/// Retire d'une commande, avant de la lancer, tout ce que Glacis a posé pour lui-même.
pub fn retirer_de(commande: &mut Command) {
    for nom in POSEES.lock().unwrap_or_else(PoisonError::into_inner).iter() {
        commande.env_remove(nom);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn seules_les_variables_de_glacis_sont_retirees() {
        std::env::set_var("GLACIS_ESSAI_PERSONNE", "choix");
        assert!(!poser("GLACIS_ESSAI_PERSONNE", "glacis"));
        assert!(poser("GLACIS_ESSAI_POSEE", "glacis"));
        assert_eq!(std::env::var("GLACIS_ESSAI_PERSONNE").unwrap(), "choix");
        assert_eq!(std::env::var("GLACIS_ESSAI_POSEE").unwrap(), "glacis");
        let mut commande = Command::new("programme");
        retirer_de(&mut commande);
        let retirees: Vec<_> = commande.get_envs().collect();
        assert_eq!(retirees, [(OsStr::new("GLACIS_ESSAI_POSEE"), None)]);
    }
}
