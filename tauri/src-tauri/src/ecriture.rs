//! Remplacement d'un fichier par sa copie toute neuve : la version d'avant ou celle d'après, jamais ni l'une ni l'autre.
//!  1. La nouvelle version est écrite dans un fichier à côté (`ecrire_temporaire`), puis le disque confirme qu'il l'a
//!     vraiment (`sync_all`). Sans cette confirmation, le système la garde un moment en mémoire : l'ordinateur éteint
//!     juste après laisserait un fichier du bon nom, vide ou plein de zéros.
//!  2. Elle prend la place de l'ancienne, d'un seul coup (`fs::rename`). Sous Windows, un antivirus qui examine le
//!     fichier, ou Nuage (OneDrive) qui le synchronise, le tient ouvert un court instant : le remplacement est alors
//!     refusé. Ce refus ne dure presque jamais : on attend un peu et on réessaie, trois fois (100, 300 puis 900 ms).
//!  3. S'il dure, rien n'est écrit dans le fichier lui-même : une coupure au milieu lui ferait perdre les deux versions.
//!     La nouvelle reste à côté, et l'erreur le dit ; la page garde la donnée et réessaie (coeur/stockage-ecritures.js).
//!
//! `ecrire_temporaire` n'écrit jamais au travers d'un lien : un lien posé à la place du temporaire (son nom est connu
//! d'avance) ferait sinon écrire hors du dossier « Glacis ».

use std::{
    fs,
    io::{self, Write},
    path::Path,
    thread,
    time::Duration,
};

/// Les attentes avant chaque nouvel essai, en millisecondes (1,3 s au plus en tout).
pub const ATTENTES_MS: [u64; 3] = [100, 300, 900];

/// Écrit `octets` dans le fichier `temporaire`, créé tout neuf. Ce qui porte déjà ce nom (reste d'une écriture
/// interrompue, ou lien posé là) est d'abord retiré, puis le fichier est créé « en exclusivité » : la création est
/// refusée si quelque chose porte encore ce nom, lien compris, et le système ne suit jamais un lien à cette étape.
/// Un dossier de ce nom, ou un lien que le système refuse de retirer, n'est pas touché : l'erreur remonte.
pub fn ecrire_temporaire(temporaire: &Path, octets: &[u8]) -> io::Result<()> {
    let deja_la = fs::symlink_metadata(temporaire);
    if deja_la.is_ok_and(|nature| !nature.is_dir()) {
        // retire le lien lui-même, jamais sa cible ; un échec ici est rattrapé par la création exclusive
        let _ = fs::remove_file(temporaire);
    }
    let mut fichier = creer_tout_neuf(temporaire)?;
    let ecrit = remplir(&mut fichier, octets);
    sans_morceau(temporaire, fichier, ecrit)
}

/// Crée ce fichier ; refusé si quelque chose porte déjà ce nom, un lien compris.
fn creer_tout_neuf(chemin: &Path) -> io::Result<fs::File> {
    fs::OpenOptions::new().write(true).create_new(true).open(chemin)
}

/// Retire le temporaire dont l'écriture a échoué (disque plein) : un morceau ne sert à rien et prend de la place.
fn sans_morceau(temporaire: &Path, fichier: fs::File, ecrit: io::Result<()>) -> io::Result<()> {
    drop(fichier); // Windows ne retire pas un fichier ouvert
    if ecrit.is_err() {
        let _ = fs::remove_file(temporaire);
    }
    ecrit
}

/// Un fichier ouvert, dont le disque peut confirmer qu'il l'a. À part du vrai fichier pour que les tests puissent le
/// remplacer : une confirmation oubliée ne se verrait sinon qu'un jour de coupure.
trait Confirmable: Write {
    fn confirmer(&self) -> io::Result<()>;
}

impl Confirmable for fs::File {
    fn confirmer(&self) -> io::Result<()> {
        self.sync_all()
    }
}

/// Écrit tout, puis attend que le disque confirme.
fn remplir(fichier: &mut impl Confirmable, octets: &[u8]) -> io::Result<()> {
    fichier.write_all(octets)?;
    tolerer(fichier.confirmer())
}

/// Certains disques (partages du réseau, dossiers montés par un logiciel) ne savent pas confirmer une écriture : elle
/// compte alors comme avant, sans confirmation. Toute autre erreur (disque plein, clé retirée) est une vraie panne.
fn tolerer(confirmation: io::Result<()>) -> io::Result<()> {
    match confirmation {
        Err(refus) if ne_sait_pas_confirmer(&refus) => Ok(()),
        resultat => resultat,
    }
}

fn ne_sait_pas_confirmer(refus: &io::Error) -> bool {
    // Windows : « fonction incorrecte » (1), que Rust ne range dans aucune sorte ; sous Linux, 1 veut dire autre chose
    matches!(refus.kind(), io::ErrorKind::Unsupported | io::ErrorKind::InvalidInput)
        || (cfg!(windows) && refus.raw_os_error() == Some(1))
}

/// Écrit `octets` à la place de `cible`, en passant par `temporaire` (voir en tête). L'erreur est une phrase pour l'écran.
pub fn ecrire_a_la_place(temporaire: &Path, cible: &Path, octets: &[u8]) -> Result<(), String> {
    ecrire_puis(temporaire, cible, octets, remplacer)
}

/// Le même, avec le geste qui met la nouvelle version en place : les tests en donnent un qui refuse, comme Windows quand un
/// logiciel tient le fichier.
fn ecrire_puis(
    temporaire: &Path,
    cible: &Path,
    octets: &[u8],
    mettre_en_place: impl FnOnce(&Path, &Path) -> io::Result<()>,
) -> Result<(), String> {
    ecrire_temporaire(temporaire, octets).map_err(|echec| echec.to_string())?;
    mettre_en_place(temporaire, cible).map_err(|refus| {
        let nom = temporaire.file_name().unwrap_or_default().to_string_lossy();
        format!("un autre logiciel tient ce fichier ({refus}) ; la nouvelle version est gardée à côté, dans « {nom} »")
    })?;
    confirmer_le_dossier(cible);
    Ok(())
}

/// Sous Linux, le changement de nom n'est lui-même sûr qu'une fois le dossier confirmé. Windows ne le permet pas : juste
/// après une coupure, le fichier peut y avoir encore son ancienne version, entière. Un refus ne change rien à l'écriture.
fn confirmer_le_dossier(cible: &Path) {
    if cfg!(unix) {
        if let Some(Ok(dossier)) = cible.parent().map(fs::File::open) {
            let _ = dossier.sync_all();
        }
    }
}

/// Remplace `cible` par `temporaire` ; en cas de refus, attend et réessaie (ATTENTES_MS).
/// Rend l'erreur du dernier essai si aucun n'a réussi.
pub fn remplacer(temporaire: &Path, cible: &Path) -> io::Result<()> {
    essayer_plusieurs_fois(|| std::fs::rename(temporaire, cible), &ATTENTES_MS, thread::sleep)
}

/// Fait `action`, puis, tant qu'elle échoue, attend la durée suivante de `attentes_ms` (par `dormir`) et la refait.
/// `dormir` est donné en paramètre pour que les tests puissent compter les attentes sans attendre vraiment.
fn essayer_plusieurs_fois<T>(
    mut action: impl FnMut() -> io::Result<T>,
    attentes_ms: &[u64],
    mut dormir: impl FnMut(Duration),
) -> io::Result<T> {
    let mut resultat = action();
    for attente in attentes_ms {
        if resultat.is_ok() {
            break;
        }
        dormir(Duration::from_millis(*attente));
        resultat = action();
    }
    resultat
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{cell::Cell, fs, path::PathBuf};

    /// Une action qui échoue `refus` fois, puis réussit ; rend aussi le nombre d'appels.
    fn refusee(refus: u32, appels: &Cell<u32>) -> impl FnMut() -> io::Result<u32> + '_ {
        move || {
            appels.set(appels.get() + 1);
            if appels.get() <= refus {
                Err(io::Error::new(io::ErrorKind::PermissionDenied, "fichier tenu"))
            } else {
                Ok(appels.get())
            }
        }
    }

    #[test]
    fn reussite_du_premier_coup_sans_attente() {
        let appels = Cell::new(0);
        let mut attentes = vec![];
        let r = essayer_plusieurs_fois(refusee(0, &appels), &ATTENTES_MS, |d| attentes.push(d));
        assert_eq!(r.unwrap(), 1);
        assert!(attentes.is_empty(), "aucune attente quand le premier essai réussit");
    }

    #[test]
    fn refus_passager_rattrape() {
        let appels = Cell::new(0);
        let mut attentes = vec![];
        let r = essayer_plusieurs_fois(refusee(2, &appels), &ATTENTES_MS, |d| attentes.push(d));
        assert_eq!(r.unwrap(), 3, "réussi au troisième essai");
        assert_eq!(attentes, vec![Duration::from_millis(100), Duration::from_millis(300)]);
    }

    #[test]
    fn refus_qui_dure_trois_nouveaux_essais_puis_erreur() {
        let appels = Cell::new(0);
        let mut attentes = vec![];
        let r = essayer_plusieurs_fois(refusee(10, &appels), &ATTENTES_MS, |d| attentes.push(d));
        assert!(r.is_err(), "l'erreur du dernier essai remonte");
        assert_eq!(appels.get(), 4, "un essai et trois nouveaux essais");
        assert_eq!(
            attentes,
            vec![
                Duration::from_millis(100),
                Duration::from_millis(300),
                Duration::from_millis(900)
            ]
        );
    }

    fn dossier(nom: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("gl-ecriture-{}-{}", nom, std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn remplace_un_vrai_fichier() {
        let d = dossier("vrai");
        let (temporaire, cible) = (d.join(".notes.json.ecriture"), d.join("notes.json"));
        fs::write(&cible, "ancien").unwrap();
        fs::write(&temporaire, "nouveau").unwrap();
        remplacer(&temporaire, &cible).unwrap();
        assert_eq!(fs::read_to_string(&cible).unwrap(), "nouveau");
        assert!(!temporaire.exists(), "la copie temporaire a pris la place du fichier");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn temporaire_tout_neuf() {
        let d = dossier("neuf");
        let temporaire = d.join(".notes.json.ecriture");
        ecrire_temporaire(&temporaire, b"nouveau").unwrap();
        assert_eq!(fs::read_to_string(&temporaire).unwrap(), "nouveau");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn reste_d_une_ecriture_interrompue_remplace() {
        let d = dossier("reste");
        let temporaire = d.join(".notes.json.ecriture");
        fs::write(&temporaire, "reste plus long que le nouveau contenu").unwrap();
        ecrire_temporaire(&temporaire, b"nouveau").unwrap();
        assert_eq!(fs::read_to_string(&temporaire).unwrap(), "nouveau");
        let _ = fs::remove_dir_all(&d);
    }

    /// Un fichier que le système refuse de retirer, ou posé là l'instant d'après : il n'est ni vidé ni suivi.
    #[test]
    fn rien_n_est_cree_sur_un_nom_deja_pris() {
        let d = dossier("pris");
        let pris = d.join(".notes.json.ecriture");
        fs::write(&pris, "déjà là").unwrap();
        assert_eq!(creer_tout_neuf(&pris).unwrap_err().kind(), io::ErrorKind::AlreadyExists);
        assert_eq!(fs::read_to_string(&pris).unwrap(), "déjà là");
        let _ = fs::remove_dir_all(&d);
    }

    /// Un lien posé à la place du temporaire, vers un fichier hors du dossier : le fichier du dehors reste intact,
    /// le lien est remplacé par un vrai fichier.
    #[cfg(unix)]
    #[test]
    fn lien_a_la_place_du_temporaire() {
        let d = dossier("lien");
        let dehors = d.join("dehors.txt");
        fs::write(&dehors, "à ne pas toucher").unwrap();
        let temporaire = d.join(".notes.json.ecriture");
        std::os::unix::fs::symlink(&dehors, &temporaire).unwrap();
        ecrire_temporaire(&temporaire, b"nouveau").unwrap();
        assert_eq!(fs::read_to_string(&dehors).unwrap(), "à ne pas toucher");
        assert!(!fs::symlink_metadata(&temporaire).unwrap().file_type().is_symlink());
        assert_eq!(fs::read_to_string(&temporaire).unwrap(), "nouveau");
        let _ = fs::remove_dir_all(&d);
    }

    /// Un lien cassé (vers un fichier qui n'existe pas encore, dehors) : rien n'est créé au bout du lien.
    #[cfg(unix)]
    #[test]
    fn lien_casse_a_la_place_du_temporaire() {
        let d = dossier("casse");
        let dehors = d.join("cree-dehors.txt");
        let temporaire = d.join(".notes.json.ecriture");
        std::os::unix::fs::symlink(&dehors, &temporaire).unwrap();
        ecrire_temporaire(&temporaire, b"nouveau").unwrap();
        assert!(!dehors.exists(), "aucun fichier créé au bout du lien");
        assert_eq!(fs::read_to_string(&temporaire).unwrap(), "nouveau");
        let _ = fs::remove_dir_all(&d);
    }

    /// Un dossier qui porte le nom du temporaire n'est pas vidé : l'écriture est refusée, le fichier visé reste tel quel.
    #[test]
    fn dossier_a_la_place_du_temporaire() {
        let d = dossier("dossier");
        let temporaire = d.join(".notes.json.ecriture");
        fs::create_dir_all(temporaire.join("dedans")).unwrap();
        assert!(ecrire_temporaire(&temporaire, b"nouveau").is_err());
        assert!(temporaire.join("dedans").is_dir(), "le dossier et son contenu restent");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn ecrit_a_la_place_de_l_ancien_ou_cree() {
        let d = dossier("place");
        let (temporaire, cible) = (d.join(".notes.json.ecriture"), d.join("notes.json"));
        for contenu in ["première version, plus longue", "seconde"] {
            ecrire_a_la_place(&temporaire, &cible, contenu.as_bytes()).unwrap();
            assert_eq!(fs::read_to_string(&cible).unwrap(), contenu);
            assert!(!temporaire.exists());
        }
        let _ = fs::remove_dir_all(&d);
    }

    /// Remplacement refusé pour de bon (ici : un dossier plein porte le nom du fichier) : ce qui est en place n'est pas
    /// touché, et la nouvelle version reste à côté, entière.
    #[test]
    fn refus_qui_dure_rien_n_est_ecrase() {
        let d = dossier("tenu");
        let (temporaire, cible) = (d.join(".notes.json.ecriture"), d.join("notes.json"));
        fs::create_dir_all(&cible).unwrap();
        fs::write(cible.join("dedans"), "à garder").unwrap();
        let debut = std::time::Instant::now();
        let erreur = ecrire_a_la_place(&temporaire, &cible, b"nouveau").unwrap_err();
        assert!(debut.elapsed() >= Duration::from_millis(1300), "les trois attentes");
        assert!(erreur.contains("« .notes.json.ecriture »"), "{erreur}");
        assert_eq!(fs::read_to_string(cible.join("dedans")).unwrap(), "à garder");
        assert_eq!(fs::read_to_string(&temporaire).unwrap(), "nouveau");
        let _ = fs::remove_dir_all(&d);
    }

    /// Un vrai fichier, tenu par un autre logiciel : on pourrait encore écrire dedans, mais une coupure le couperait en deux.
    #[test]
    fn fichier_tenu_jamais_ecrit_directement() {
        let d = dossier("direct");
        let (temporaire, cible) = (d.join(".notes.json.ecriture"), d.join("notes.json"));
        fs::write(&cible, "avant").unwrap();
        let tenu = |_: &Path, _: &Path| Err(io::Error::from(io::ErrorKind::PermissionDenied));
        assert!(ecrire_puis(&temporaire, &cible, b"nouveau", tenu).is_err());
        assert_eq!(fs::read_to_string(&cible).unwrap(), "avant");
        assert_eq!(fs::read_to_string(&temporaire).unwrap(), "nouveau");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn disque_plein_aucun_morceau_ne_reste() {
        let d = dossier("morceau");
        let temporaire = d.join(".notes.json.ecriture");
        for (ecrit, reste) in [
            (Ok(()), true),
            (Err(io::Error::from(io::ErrorKind::StorageFull)), false),
        ] {
            let fichier = fs::File::create(&temporaire).unwrap();
            assert_eq!(sans_morceau(&temporaire, fichier, ecrit).is_ok(), reste);
            assert_eq!(temporaire.exists(), reste);
        }
        let _ = fs::remove_dir_all(&d);
    }

    /// Un fichier de test, qui note l'ordre des gestes et dont le disque peut refuser de confirmer.
    struct FichierObserve {
        gestes: std::cell::RefCell<Vec<&'static str>>,
        refus: Option<io::ErrorKind>,
    }

    impl Write for FichierObserve {
        fn write(&mut self, octets: &[u8]) -> io::Result<usize> {
            self.gestes.borrow_mut().push("écrire");
            Ok(octets.len())
        }
        fn flush(&mut self) -> io::Result<()> {
            Ok(())
        }
    }

    impl Confirmable for FichierObserve {
        fn confirmer(&self) -> io::Result<()> {
            self.gestes.borrow_mut().push("confirmer");
            self.refus.map_or(Ok(()), |sorte| Err(io::Error::from(sorte)))
        }
    }

    #[test]
    fn le_disque_confirme_apres_l_ecriture() {
        for (refus, attendu) in [(None, true), (Some(io::ErrorKind::StorageFull), false)] {
            let mut fichier = FichierObserve {
                gestes: Default::default(),
                refus,
            };
            assert_eq!(remplir(&mut fichier, b"notes").is_ok(), attendu, "{refus:?}");
            assert_eq!(*fichier.gestes.borrow(), ["écrire", "confirmer"]);
        }
    }

    /// Un disque qui ne sait pas confirmer n'empêche pas d'écrire ; un disque plein ou parti, si.
    #[test]
    fn seule_une_vraie_panne_empeche_d_ecrire() {
        for sorte in [io::ErrorKind::Unsupported, io::ErrorKind::InvalidInput] {
            assert!(tolerer(Err(io::Error::from(sorte))).is_ok(), "{sorte:?}");
        }
        for sorte in [
            io::ErrorKind::StorageFull,
            io::ErrorKind::PermissionDenied,
            io::ErrorKind::NotFound,
            io::ErrorKind::Other,
        ] {
            assert!(tolerer(Err(io::Error::from(sorte))).is_err(), "{sorte:?}");
        }
        assert!(
            tolerer(Err(io::Error::from_raw_os_error(5))).is_err(),
            "erreur du disque"
        );
    }

    #[test]
    fn copie_absente_erreur_apres_les_essais() {
        let d = dossier("absente");
        let r = remplacer(&d.join("pas-la"), &d.join("notes.json"));
        assert!(r.is_err());
        let _ = fs::remove_dir_all(&d);
    }
}
