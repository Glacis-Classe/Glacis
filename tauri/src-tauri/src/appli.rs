//! Règles de l'application qui ne dépendent pas de Tauri : le type des fichiers servis aux applis (adresse
//! appli://), les chemins qu'une appli n'a pas le droit de demander, le nom des fenêtres de sites et les adresses
//! web permises. Sorties de `lib.rs` au lot 14 de la restructuration (26 novembre 2026) pour être testées seules,
//! comme `chemins.rs` : `cd src-tauri && rustc --edition 2021 --test src/appli.rs -o /tmp/appli && /tmp/appli`.
//! Aucun changement de comportement : le code est celui qui était dans `lib.rs`.

use std::path::Path;

/// Type MIME d'un fichier d'appli, d'après son extension (sans tenir compte des majuscules).
pub fn type_fichier(p: &Path) -> &'static str {
    let ext = p
        .extension()
        .map(|e| e.to_string_lossy().to_lowercase())
        .unwrap_or_default();
    match ext.as_str() {
        "html" | "htm" => "text/html; charset=utf-8",
        "js" | "mjs" => "text/javascript; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "json" => "application/json; charset=utf-8",
        "txt" | "md" => "text/plain; charset=utf-8",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "avif" => "image/avif",
        "ico" => "image/x-icon",
        "mp3" => "audio/mpeg",
        "wav" => "audio/wav",
        "ogg" | "oga" => "audio/ogg",
        "m4a" => "audio/mp4",
        "webm" => "audio/webm",
        "mp4" => "video/mp4",
        "woff" => "font/woff",
        "woff2" => "font/woff2",
        "ttf" => "font/ttf",
        "otf" => "font/otf",
        "pdf" => "application/pdf",
        "wasm" => "application/wasm",
        _ => "application/octet-stream",
    }
}

/// Les morceaux non vides d'un chemin d'adresse appli:// (« /echecs/index.html » → [« echecs », « index.html »]).
pub fn parties_du_chemin(chemin: &str) -> Vec<&str> {
    chemin.split('/').filter(|s| !s.is_empty()).collect()
}

/// Vrai si une appli n'a pas le droit de demander ce chemin : « . » et « .. », fichiers cachés, barres inverses,
/// lecteurs (« C: »), noms finissant par un point ou une espace, et le dossier « donnees » d'une appli (que seul le
/// pont lit et écrit, pour elle seule).
/// Les noms finissant par un point ou une espace sont refusés parce que Windows les efface : « donnees. » ou
/// « donnees%20 » y désigneraient le dossier « donnees » (audit de sécurité, lot A, 1er décembre 2026). Le même
/// contrôle repasse sur le chemin réel du fichier (lib.rs, servir_appli), ce qui écarte aussi les noms courts de
/// Windows (« DONNEE~1 ») et les liens.
pub fn acces_refuse<S: AsRef<str>>(parties: &[S]) -> bool {
    let refuse = parties.iter().map(AsRef::as_ref).any(|x| {
        x == "."
            || x == ".."
            || x.starts_with('.')
            || x.ends_with('.')
            || x.ends_with(' ')
            || x.contains('\\')
            || x.contains(':')
    });
    refuse || (parties.len() > 1 && parties[1].as_ref().eq_ignore_ascii_case("donnees"))
}

/// Nom de la fenêtre d'un site : une par site (« www.google.fr » → « site-www_google_fr »), rouverte si elle existe déjà.
/// Tauri n'accepte dans un nom de fenêtre que lettres, chiffres, « - », « _ », « / » et « : ». Chaque caractère de
/// l'hôte a sa propre écriture, pour que deux sites différents n'aient jamais la même fenêtre (« a-b.fr » et « a.b.fr ») :
/// lettres, chiffres et « - » restent tels quels, « . » devient « _ », et tout autre caractère (« _ » compris, « : »
/// et crochets d'une adresse IPv6) s'écrit par son code entre deux « : » (« _ » → « :5f: »).
pub fn etiquette_fenetre_site(hote: Option<&str>) -> String {
    let mut etiquette = String::from("site-");
    for caractere in hote.unwrap_or("site").chars() {
        match caractere {
            'a'..='z' | 'A'..='Z' | '0'..='9' | '-' => etiquette.push(caractere),
            '.' => etiquette.push('_'),
            autre => etiquette.push_str(&format!(":{:x}:", u32::from(autre))),
        }
    }
    etiquette
}

/// Faut-il conduire la fenêtre déjà ouverte d'un site vers l'adresse demandée ? Oui si elle diffère de la dernière
/// adresse demandée pour cette fenêtre (un autre lien du même site) ; non si c'est la même (le même bouton, cliqué
/// une 2e fois) : la fenêtre revient alors au premier plan telle que l'enseignant l'a laissée.
pub fn faut_naviguer(derniere_demandee: Option<&str>, demandee: &str) -> bool {
    derniere_demandee != Some(demandee)
}

/// Seules les adresses « http » et « https » s'ouvrent (jamais « file », « javascript »…).
pub fn schema_web_permis(schema: &str) -> bool {
    matches!(schema, "http" | "https")
}

/// Adresse permise dans une fenêtre de site : un site du web, jamais une adresse de l'application elle-même
/// (« localhost » et « *.localhost » : la page de Glacis, http://tauri.localhost, les applis, http://appli.localhost,
/// et le canal des commandes, http://ipc.localhost). Tauri traite ces adresses comme « locales » : une fenêtre de
/// site qui y serait conduite par un lien ou un script du site recevrait de quoi appeler les commandes de Glacis.
/// Vérifiée à l'ouverture et à chaque navigation de la fenêtre (audit de sécurité, lot A, 1er décembre 2026).
pub fn site_web_permis(schema: &str, hote: Option<&str>) -> bool {
    let Some(hote) = hote else {
        return false;
    };
    let hote = hote.trim_end_matches('.').to_ascii_lowercase();
    schema_web_permis(schema) && !hote.is_empty() && hote != "localhost" && !hote.ends_with(".localhost")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn types_des_fichiers_servis() {
        assert_eq!(type_fichier(Path::new("index.html")), "text/html; charset=utf-8");
        assert_eq!(type_fichier(Path::new("a/b/page.HTM")), "text/html; charset=utf-8");
        assert_eq!(type_fichier(Path::new("app.mjs")), "text/javascript; charset=utf-8");
        assert_eq!(type_fichier(Path::new("style.css")), "text/css; charset=utf-8");
        assert_eq!(
            type_fichier(Path::new("donnees.json")),
            "application/json; charset=utf-8"
        );
        assert_eq!(type_fichier(Path::new("LISEZ-MOI.md")), "text/plain; charset=utf-8");
        assert_eq!(type_fichier(Path::new("icone.svg")), "image/svg+xml");
        assert_eq!(type_fichier(Path::new("PHOTO.PNG")), "image/png");
        assert_eq!(type_fichier(Path::new("photo.jpeg")), "image/jpeg");
        assert_eq!(type_fichier(Path::new("police.woff2")), "font/woff2");
        assert_eq!(type_fichier(Path::new("moteur.wasm")), "application/wasm");
    }

    #[test]
    fn type_inconnu_ou_sans_extension() {
        assert_eq!(type_fichier(Path::new("fichier.xyz")), "application/octet-stream");
        assert_eq!(type_fichier(Path::new("Makefile")), "application/octet-stream");
        assert_eq!(type_fichier(Path::new("")), "application/octet-stream");
    }

    #[test]
    fn parties_sans_morceaux_vides() {
        assert_eq!(parties_du_chemin("/echecs/index.html"), vec!["echecs", "index.html"]);
        assert_eq!(parties_du_chemin("//a///b/"), vec!["a", "b"]);
        assert_eq!(parties_du_chemin("/"), Vec::<&str>::new());
        assert_eq!(parties_du_chemin(""), Vec::<&str>::new());
    }

    #[test]
    fn chemins_permis_a_une_appli() {
        assert!(!acces_refuse(&["echecs"]));
        assert!(!acces_refuse(&["echecs", "index.html"]));
        assert!(!acces_refuse(&["echecs", "images", "roi.png"]));
        // seul le deuxième morceau nomme le dossier de données d'une appli
        assert!(!acces_refuse(&["donnees", "index.html"]));
        assert!(!acces_refuse(&["echecs", "donnees-autres"]));
    }

    #[test]
    fn chemins_refuses_a_une_appli() {
        assert!(acces_refuse(&[".."]));
        assert!(acces_refuse(&["echecs", ".."]));
        assert!(acces_refuse(&["."]));
        assert!(acces_refuse(&["echecs", ".cache"]));
        assert!(acces_refuse(&[".git", "config"]));
        assert!(acces_refuse(&["C:"]));
        assert!(acces_refuse(&["echecs", "a:b"]));
        assert!(acces_refuse(&["echecs", "a\\b"]));
        assert!(acces_refuse(&["echecs", "donnees"]));
        assert!(acces_refuse(&["echecs", "DONNEES", "echecs.json"]));
        assert!(acces_refuse(&["echecs", "Donnees"]));
        // Windows efface le point ou l'espace final : ces noms désigneraient « donnees »
        assert!(acces_refuse(&["echecs", "donnees.", "echecs.json"]));
        assert!(acces_refuse(&["echecs", "donnees ", "echecs.json"]));
        assert!(acces_refuse(&["echecs", "donnees. .", "echecs.json"]));
        assert!(acces_refuse(&["echecs", "images", "roi.png."]));
        // le chemin réel (morceaux possédés, lib.rs) passe par la même règle
        let reel: Vec<String> = vec!["echecs".into(), "donnees".into(), "x.json".into()];
        assert!(acces_refuse(&reel));
    }

    #[test]
    fn nom_de_la_fenetre_d_un_site() {
        assert_eq!(etiquette_fenetre_site(Some("www.google.fr")), "site-www_google_fr");
        assert_eq!(
            etiquette_fenetre_site(Some("solaire.eduplateforme.com")),
            "site-solaire_eduplateforme_com"
        );
        assert_eq!(etiquette_fenetre_site(Some("ent-metz.fr")), "site-ent-metz_fr");
        assert_eq!(etiquette_fenetre_site(Some("localhost")), "site-localhost");
        assert_eq!(etiquette_fenetre_site(None), "site-site");
        assert_eq!(etiquette_fenetre_site(Some("a_b.fr")), "site-a:5f:b_fr");
        assert_eq!(etiquette_fenetre_site(Some("[::1]")), "site-:5b::3a::3a:1:5d:");
    }

    /// Deux sites différents n'ont jamais la même fenêtre, et un nom n'a que des caractères permis par Tauri.
    #[test]
    fn deux_sites_deux_fenetres() {
        let hotes = [
            "a-b.fr",
            "a.b.fr",
            "a_b.fr",
            "a--b.fr",
            "a-.b.fr",
            "a.-b.fr",
            "ab.fr",
            "a.fr",
            "b.fr",
            "site",
            "5f",
            ":5f:",
            "192.168.1.10",
            "192-168-1-10",
            "[::1]",
            "[2001:db8::1]",
            "xn--lve-6lad.fr",
        ];
        let mut vues = std::collections::HashMap::new();
        for hote in hotes {
            let etiquette = etiquette_fenetre_site(Some(hote));
            assert!(
                etiquette
                    .chars()
                    .all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '/' | ':')),
                "caractère refusé par Tauri dans {etiquette}"
            );
            if let Some(autre) = vues.insert(etiquette.clone(), hote) {
                panic!("{autre} et {hote} partagent la fenêtre {etiquette}");
            }
        }
    }

    #[test]
    fn deuxieme_adresse_du_meme_site() {
        assert!(
            faut_naviguer(None, "https://www.google.fr/"),
            "fenêtre ouverte autrement"
        );
        assert!(
            faut_naviguer(Some("https://www.google.fr/"), "https://www.google.fr/maps"),
            "autre lien du même site"
        );
        assert!(
            !faut_naviguer(Some("https://www.google.fr/maps"), "https://www.google.fr/maps"),
            "même bouton cliqué une 2e fois : la fenêtre reste où elle est"
        );
    }

    #[test]
    fn seules_les_adresses_web_s_ouvrent() {
        assert!(schema_web_permis("http"));
        assert!(schema_web_permis("https"));
        assert!(!schema_web_permis("file"));
        assert!(!schema_web_permis("javascript"));
        assert!(!schema_web_permis("ftp"));
        assert!(!schema_web_permis(""));
    }

    #[test]
    fn fenetres_de_sites_gardees_sur_le_web() {
        assert!(site_web_permis("https", Some("solaire.eduplateforme.com")));
        assert!(site_web_permis("http", Some("www.google.fr")));
        assert!(site_web_permis("https", Some("192.168.1.10")));
        // adresses de l'application elle-même : jamais dans une fenêtre de site
        assert!(!site_web_permis("http", Some("tauri.localhost")));
        assert!(!site_web_permis("http", Some("appli.localhost")));
        assert!(!site_web_permis("http", Some("ipc.localhost")));
        assert!(!site_web_permis("http", Some("APPLI.LOCALHOST")));
        assert!(!site_web_permis("http", Some("appli.localhost.")));
        assert!(!site_web_permis("http", Some("localhost")));
        assert!(!site_web_permis("tauri", Some("localhost")));
        assert!(!site_web_permis("appli", Some("localhost")));
        // autres schémas, adresse sans hôte
        assert!(!site_web_permis("file", Some("serveur")));
        assert!(!site_web_permis("data", None));
        assert!(!site_web_permis("https", None));
        assert!(!site_web_permis("https", Some("")));
    }
}
