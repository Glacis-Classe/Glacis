//! Ce qui enferme une appli du dossier « Glacis/Applis » : une adresse à elle, une politique de contenu, et le refus des
//! commandes de Glacis à toute page qui n'est pas celle de Glacis. Module sans dépendance, testé seul :
//! `cd src-tauri && rustc --edition 2021 --test src/cloison.rs -o /tmp/cloison && /tmp/cloison`.
//!
//! Pourquoi une adresse par appli ? Sous Windows, WebView2 donne à TOUS les cadres de la fenêtre le script qui sait
//! appeler les commandes de Glacis (lister, lire, ecrire…) ; sous Linux et macOS, à la page principale seulement. Tauri
//! trie alors les appels d'après l'adresse de la page qui appelle, et tient pour siennes les pages de
//! « http://appli.localhost », le nom exact du protocole. Une appli servie à « http://appli.<cloison>.localhost » est au
//! contraire une page étrangère : Tauri lui refuse toutes les commandes, les siennes comme celles de Glacis. La même
//! adresse sépare les applis entre elles : le navigateur ne laisse pas l'une lire ce que l'autre y garde.

/// Ce que l'adresse d'une appli ajoute après sa cloison ; « localhost » n'est jamais cherché sur Internet.
const FIN_D_HOTE: &str = ".localhost";
/// Longueur d'un morceau d'hôte (63 caractères au plus dans une adresse), et de l'hôte entier (253 au plus).
const MORCEAU_D_HOTE: usize = 60;
const HOTE_MAX: usize = 240;

/// L'hôte propre à une appli, d'après son nom dans « Applis » (son dossier, ou sa page seule) : deux noms différents
/// n'ont jamais le même. Une adresse n'a ni majuscules, ni accents, ni espaces : les minuscules sans accent et les
/// chiffres restent tels quels, tout autre octet s'écrit « - » et son code (« Jeu 1 » → « -4aeu-201 »). Rien pour un nom
/// vide, ou trop long pour une adresse.
pub fn hote_de_l_appli(nom: &str) -> Option<String> {
    let mut cloison = String::new();
    for octet in nom.bytes() {
        match octet {
            b'a'..=b'z' | b'0'..=b'9' => cloison.push(char::from(octet)),
            autre => cloison.push_str(&format!("-{autre:02x}")),
        }
    }
    // la cloison n'a que des caractères d'un octet : la couper tous les 60 octets ne tranche aucun caractère
    let morceaux: Vec<&str> = cloison
        .as_bytes()
        .chunks(MORCEAU_D_HOTE)
        .filter_map(|morceau| std::str::from_utf8(morceau).ok())
        .collect();
    let hote = morceaux.join(".") + FIN_D_HOTE;
    (!nom.is_empty() && hote.len() <= HOTE_MAX).then_some(hote)
}

/// Le début de l'adresse d'une appli (« http://appli.echecs.localhost » sous Windows, où les protocoles d'une
/// application s'écrivent ainsi ; « appli://echecs.localhost » ailleurs).
pub fn origine_de_l_appli(nom: &str, windows: bool) -> Option<String> {
    let debut = if windows { "http://appli." } else { "appli://" };
    hote_de_l_appli(nom).map(|hote| format!("{debut}{hote}"))
}

/// Une page demandée à cet hôte peut-elle être une appli ? Non pour « localhost » seul, l'ancienne adresse commune : elle
/// passerait pour une page de Glacis (voir en tête). Une appli qui s'y conduirait elle-même n'y trouve plus rien.
pub fn hote_cloisonne(hote: &str) -> bool {
    hote.strip_suffix(FIN_D_HOTE).is_some_and(|cloison| !cloison.is_empty())
}

/// La politique de contenu envoyée avec chaque fichier d'une appli. L'appli emploie ses fichiers et ce que sa page
/// contient (scripts et styles écrits dedans, adresses « data: » et « blob: ») ; Internet lui est fermé, sauf si sa fiche
/// le permet (« "internet": true »). « http: » reste fermé dans tous les cas : c'est aussi le schéma des
/// adresses de Glacis sous Windows.
/// `chez_elle` est faux quand le fichier demandé n'est pas à l'appli de cet hôte : « sandbox » lui retire alors son
/// origine s'il est ouvert comme une page. Sans cela, une appli ouvrirait sa propre page à l'adresse d'une autre, et y
/// lirait ce que l'autre garde dans le navigateur. Une image ou un script ne sont pas concernés.
pub fn politique_de_contenu(chez_elle: bool, internet: bool) -> String {
    let dehors = if internet { " https: wss:" } else { "" };
    let mut politique = format!(
        "default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob: mediastream:{dehors}; \
         object-src 'none'; base-uri 'self'; form-action 'self'{dehors}"
    );
    if !chez_elle {
        politique.push_str("; sandbox allow-scripts");
    }
    politique
}

/// L'appel d'une commande vient-il de la page de Glacis ? `origine` est l'en-tête « Origin », que le moteur d'affichage
/// écrit lui-même et qu'une page ne peut pas changer : « http://tauri.localhost » sous Windows, « tauri://localhost »
/// ailleurs. Seconde barrière, après celle de Tauri (voir en tête). Sans en-tête, l'appel a pris l'autre chemin de Tauri
/// (« postMessage », son secours quand le premier est coupé), où Tauri a déjà jugé l'adresse de la page.
pub fn appel_de_glacis(origine: Option<&str>) -> bool {
    matches!(
        origine,
        None | Some("tauri://localhost" | "http://tauri.localhost" | "https://tauri.localhost")
    )
}

/// La fenêtre principale peut-elle aller à cette adresse ? Jamais sur le web : un lien malheureux y remplacerait Glacis,
/// sans bouton pour revenir (les sites ont leur fenêtre ou leur cadre). Les autres schémas (« mailto: », « blob: »…) ne
/// remplacent pas la page.
#[cfg(any(windows, test))]
pub fn navigation_permise(schema: &str, hote: Option<&str>) -> bool {
    !matches!(schema, "http" | "https") || hote == Some("tauri.localhost")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hote_lisible_pour_un_nom_simple() {
        assert_eq!(hote_de_l_appli("echecs").as_deref(), Some("echecs.localhost"));
        assert_eq!(
            hote_de_l_appli("labo-signes").as_deref(),
            Some("labo-2dsignes.localhost")
        );
        assert_eq!(
            hote_de_l_appli("Échecs 2").as_deref(),
            Some("-c3-89checs-202.localhost")
        );
        assert_eq!(
            hote_de_l_appli("jeu-des-sons.html").as_deref(),
            Some("jeu-2ddes-2dsons-2ehtml.localhost")
        );
    }

    /// Deux applis différentes n'ont jamais la même adresse, même si leurs noms se ressemblent, et une adresse n'a que
    /// des caractères permis.
    #[test]
    fn deux_applis_deux_hotes() {
        let long = "a".repeat(61);
        let presque = format!("{}.a", "a".repeat(60));
        let noms = [
            "echecs",
            "Echecs",
            "échecs",
            "e-checs",
            "e.checs",
            "e checs",
            "e2dchecs",
            "-",
            "2d",
            "xn--a",
            "localhost",
            "tauri",
            "ipc",
            "appli",
            &long,
            &presque,
        ];
        let mut vus = std::collections::HashMap::new();
        for nom in noms {
            let hote = hote_de_l_appli(nom).unwrap();
            assert!(
                hote.bytes()
                    .all(|octet| matches!(octet, b'a'..=b'z' | b'0'..=b'9' | b'-' | b'.')),
                "caractère refusé dans {hote}"
            );
            assert!(
                hote.split('.').all(|morceau| (1..=63).contains(&morceau.len())),
                "{hote}"
            );
            assert!(hote_cloisonne(&hote));
            if let Some(autre) = vus.insert(hote.clone(), nom) {
                panic!("{autre} et {nom} partagent {hote}");
            }
        }
    }

    #[test]
    fn nom_impossible() {
        assert_eq!(hote_de_l_appli(""), None);
        assert_eq!(hote_de_l_appli(&"é".repeat(60)), None, "trop long pour une adresse");
        assert!(
            hote_de_l_appli(&"a".repeat(80)).is_some(),
            "80 caractères : le plus long nom qu'Explorer donne"
        );
        assert!(hote_de_l_appli("Les sons complexes de la période 3, révisions du matin (CP et CE1)").is_some());
    }

    /// Tauri tient pour siennes, sous Windows, les adresses « http://<protocole>.localhost » : ce qui reste une fois
    /// « .localhost » retiré ne doit jamais être le nom d'un protocole.
    #[test]
    fn adresse_etrangere_a_tauri_sous_windows() {
        for nom in ["echecs", "appli", "tauri", "ipc", "localhost", "a"] {
            let origine = origine_de_l_appli(nom, true).unwrap();
            let protocole = origine
                .strip_prefix("http://")
                .and_then(|hote| hote.strip_suffix(".localhost"))
                .unwrap();
            assert!(!["appli", "tauri", "ipc"].contains(&protocole), "{origine}");
            assert!(
                origine.starts_with("http://appli."),
                "adresse servie par le protocole appli"
            );
        }
        assert_eq!(
            origine_de_l_appli("echecs", false).as_deref(),
            Some("appli://echecs.localhost")
        );
    }

    #[test]
    fn ancienne_adresse_commune_fermee() {
        assert!(!hote_cloisonne("localhost"));
        assert!(!hote_cloisonne(".localhost"));
        assert!(!hote_cloisonne(""));
        assert!(!hote_cloisonne("echecs.exemple.fr"));
        assert!(hote_cloisonne("echecs.localhost"));
    }

    #[test]
    fn internet_ferme_sauf_demande() {
        let fermee = politique_de_contenu(true, false);
        assert!(!fermee.contains("http"), "{fermee}");
        assert!(!fermee.contains("sandbox"), "{fermee}");
        let ouverte = politique_de_contenu(true, true);
        assert!(ouverte.contains(" https: wss:;"), "{ouverte}");
        assert!(!ouverte.contains("http:"), "les adresses de Glacis restent fermées");
        assert!(politique_de_contenu(false, false).ends_with("; sandbox allow-scripts"));
    }

    #[test]
    fn seule_la_page_de_glacis_commande() {
        assert!(appel_de_glacis(Some("tauri://localhost")));
        assert!(appel_de_glacis(Some("http://tauri.localhost")));
        assert!(appel_de_glacis(None), "secours de Tauri, déjà jugé par lui");
        assert!(!appel_de_glacis(Some("http://appli.localhost")));
        assert!(!appel_de_glacis(Some("http://appli.echecs.localhost")));
        assert!(!appel_de_glacis(Some("appli://echecs.localhost")));
        assert!(!appel_de_glacis(Some("null")));
        assert!(!appel_de_glacis(Some("")));
        assert!(!appel_de_glacis(Some("https://exemple.fr")));
        assert!(!appel_de_glacis(Some("http://tauri.localhost.exemple.fr")));
    }

    #[test]
    fn fenetre_principale_jamais_sur_le_web() {
        assert!(navigation_permise("http", Some("tauri.localhost")));
        assert!(navigation_permise("tauri", Some("localhost")));
        assert!(navigation_permise("about", None));
        assert!(navigation_permise("mailto", None));
        assert!(!navigation_permise("https", Some("exemple.fr")));
        assert!(!navigation_permise("http", Some("appli.echecs.localhost")));
        assert!(!navigation_permise("http", None));
    }
}
