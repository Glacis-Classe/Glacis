//! Installer une mise à jour déjà vérifiée (signature, numéro, format : voir installer_paquet dans lib.rs), selon la
//! façon dont Glacis a été installé sur cet ordinateur (application Linux, 29 novembre 2026) :
//!  · « nsis » (Windows) : l'installateur est lancé en mode passif puis Glacis se ferme ; l'installateur le rouvre ;
//!  · « appimage » (Linux, fichier unique) : le fichier Glacis….AppImage est remplacé par le nouveau (écrit à côté puis
//!    renommé : jamais à moitié écrit), puis Glacis se rouvre ;
//!  · « deb » (Linux : Zorin OS, Ubuntu, Debian) : le paquet est installé par dpkg avec les droits d'administrateur,
//!    demandés par la fenêtre de mot de passe du système (pkexec), puis Glacis se rouvre.
//! Une application lancée depuis le dossier de fabrication n'a pas de format : pas de mise à jour automatique.

use std::{
    fs,
    path::{Path, PathBuf},
    process::Command,
};
use tauri::AppHandle;

use crate::environnement;

fn texte<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

/// Le programme en cours, tel qu'il s'appelle sur le disque (Linux ajoute « (deleted) » quand il vient d'être remplacé).
fn executable() -> Option<PathBuf> {
    let e = std::env::current_exe().ok()?;
    let s = e.to_string_lossy();
    Some(PathBuf::from(s.trim_end_matches(" (deleted)")))
}

/// Le fichier AppImage d'où Glacis a été lancé (variable APPIMAGE posée par l'AppImage elle-même).
fn fichier_appimage() -> Option<PathBuf> {
    let a = PathBuf::from(std::env::var_os("APPIMAGE")?);
    a.is_file().then_some(a)
}

/// Format sous lequel cette application a été installée : « nsis », « appimage » ou « deb » ; rien sinon.
pub fn format_installe() -> Option<&'static str> {
    if cfg!(windows) {
        return Some("nsis");
    }
    if cfg!(target_os = "linux") {
        if fichier_appimage().is_some() {
            return Some("appimage");
        }
        // le paquet .deb installe le programme dans /usr/bin (application lancée depuis target/ : aucun format)
        if executable()?.starts_with("/usr/") {
            return Some("deb");
        }
    }
    None
}

/// Un dossier temporaire neuf, lisible par ce seul utilisateur : sous Linux, /tmp est partagé, et un autre compte ne
/// doit pas pouvoir y remplacer le paquet entre son écriture et son installation avec les droits d'administrateur.
fn dossier_prive() -> Result<PathBuf, String> {
    let instant = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let d = std::env::temp_dir().join(format!("glacis-maj-{}-{instant}", std::process::id()));
    #[cfg_attr(not(unix), allow(unused_mut))]
    let mut constructeur = fs::DirBuilder::new();
    #[cfg(unix)]
    std::os::unix::fs::DirBuilderExt::mode(&mut constructeur, 0o700);
    constructeur.create(&d).map_err(texte)?; // refuse un dossier (ou un lien) déjà là
    Ok(d)
}

/// Rouvre Glacis deux secondes après sa fermeture (le temps que l'ancienne fenêtre soit partie : sinon le second
/// lancement ramènerait simplement l'ancienne, greffon « single-instance »). La nouvelle version refait elle-même les
/// réglages de son affichage : ceux de l'ancienne ne lui sont pas transmis.
fn relancer(programme: &Path) -> Result<(), String> {
    let mut commande = Command::new("/bin/sh");
    environnement::retirer_de(&mut commande);
    commande
        .args(["-c", "sleep 2; exec \"$0\""])
        .arg(programme)
        .spawn()
        .map(|_| ())
        .map_err(texte)
}

/// Windows : comme le module de mise à jour de Tauri (/P /UPDATE /R : barre de progression, pas de questions, relance).
fn windows(app: &AppHandle, version: &str, octets: &[u8]) -> Result<(), String> {
    // dossier privé neuf, comme pour le .deb : jamais de fichier à nom prévisible dans le dossier temporaire partagé.
    // Il n'est pas supprimé ici : l'installateur s'exécute après la fermeture de Glacis (le dossier temporaire du
    // compte Windows est de toute façon propre à l'utilisateur).
    let dossier = dossier_prive()?;
    let p = dossier.join(format!("Glacis_{version}_x64-setup.exe"));
    fs::write(&p, octets).map_err(texte)?;
    Command::new(&p).args(["/P", "/UPDATE", "/R"]).spawn().map_err(texte)?;
    app.exit(0);
    Ok(())
}

/// AppImage : le nouveau fichier est écrit à côté de l'ancien, rendu exécutable, puis prend sa place.
fn appimage(app: &AppHandle, octets: &[u8]) -> Result<(), String> {
    let cible = fichier_appimage().ok_or("fichier AppImage introuvable")?;
    let nom = cible
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_default();
    let tmp = cible.with_file_name(format!(".{nom}.maj"));
    fs::write(&tmp, octets).map_err(|e| format!("impossible d'écrire dans le dossier de {} ({e})", cible.display()))?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        fs::set_permissions(&tmp, fs::Permissions::from_mode(0o755)).map_err(texte)?;
    }
    if let Err(e) = fs::rename(&tmp, &cible) {
        let _ = fs::remove_file(&tmp);
        return Err(format!("impossible de remplacer {} ({e})", cible.display()));
    }
    relancer(&cible)?;
    app.exit(0);
    Ok(())
}

/// Paquet .deb : installé par dpkg avec les droits d'administrateur (fenêtre de mot de passe du système, pkexec).
async fn deb(app: &AppHandle, version: &str, octets: &[u8]) -> Result<(), String> {
    let programme = executable().ok_or("programme introuvable")?;
    let dossier = dossier_prive()?;
    let paquet = dossier.join(format!("Glacis_{version}_amd64.deb"));
    if let Err(e) = fs::write(&paquet, octets) {
        let _ = fs::remove_dir_all(&dossier);
        return Err(texte(e));
    }
    let p = paquet.clone();
    // attente hors du fil de la fenêtre : la fenêtre de mot de passe peut rester ouverte longtemps
    let statut = tauri::async_runtime::spawn_blocking(move || {
        Command::new("pkexec").arg("/usr/bin/dpkg").arg("-i").arg(&p).status()
    })
    .await
    .map_err(texte)?;
    let _ = fs::remove_dir_all(&dossier);
    match statut {
        Err(e) => Err(format!(
            "la fenêtre de mot de passe du système (pkexec) est introuvable ({e}) : installer le paquet à la main"
        )),
        Ok(s) if s.success() => {
            relancer(&programme)?;
            app.exit(0);
            Ok(())
        }
        // 126 : fenêtre fermée ou refus ; 127 : mot de passe faux ou non autorisé
        Ok(s) if matches!(s.code(), Some(126) | Some(127)) => {
            Err("installation annulée : le mot de passe d'administrateur n'a pas été donné".into())
        }
        Ok(s) => Err(format!("dpkg n'a pas pu installer le paquet ({s})")),
    }
}

/// Installe le paquet (déjà vérifié) au format de cette application ; Glacis se ferme puis se rouvre.
pub async fn installer(app: &AppHandle, format: &str, version: &str, octets: &[u8]) -> Result<(), String> {
    match format {
        "nsis" => windows(app, version, octets),
        "appimage" => appimage(app, octets),
        "deb" => deb(app, version, octets).await,
        _ => Err("format d'installation inconnu".into()),
    }
}
