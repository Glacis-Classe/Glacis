"""Widget « En ce moment » : le texte posé sur les lignes Seyès de la carte (titre, horaire, détails, message), pendant la
classe et une fois la journée finie, aux trois tailles du widget ; rien ne déborde, aucune erreur."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

MESURE = """(() => {
  const c = document.querySelector('#now'); if (!c || !c.getClientRects().length) return null;
  const p = document.createElement('div'); p.style.cssText = 'position:absolute;visibility:hidden;height:calc(var(--sey) / 4)'; c.append(p);
  const u = parseFloat(getComputedStyle(p).height); p.remove();
  const k = c.getBoundingClientRect().height / c.offsetHeight, haut = c.getBoundingClientRect().top + c.clientTop * k;   // pixels de mise en page (carte qui s'anime)
  return {u, deborde:c.scrollHeight > c.clientHeight + 1, blocs:[...c.querySelectorAll('.blocCale')].map(b => {
    const s = document.createElement('span'); s.className = 'sondeLigneDeBase'; b.prepend(s); const base = (s.getBoundingClientRect().bottom - haut) / k; s.remove();
    const r = ((base + 1) % u + u) % u;
    return {t:b.textContent.trim().slice(0, 30), ecart:Math.min(r, u - r), lh:parseFloat(getComputedStyle(b).lineHeight) / u};
  })};
})()"""


async def controler(page, quand):
    """Mesure le texte du widget « En ce moment » et vérifie qu'il est posé sur les lignes Seyès, sans déborder."""
    mesure = await page.evaluate(MESURE)
    verifier(mesure and mesure["blocs"], f"{quand} : des blocs de texte calés ({mesure})")
    if not mesure:
        return
    for boite in mesure["blocs"]:
        verifier(
            boite["ecart"] < 0.75, f"{quand} : « {boite['t']} » posé sur une ligne (écart {boite['ecart']:.2f} px)"
        )
        verifier(
            abs(boite["lh"] - round(boite["lh"])) < 0.02,
            f"{quand} : « {boite['t']} » interligne multiple de la réglure ({boite['lh']:.2f})",
        )
    verifier(not mesure["deborde"], f"{quand} : la carte ne déborde pas")


async def main():
    """Lance le navigateur et vérifie le widget « En ce moment » aux deux tailles d'écran, pendant la classe et une fois la journée finie."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        for w, h in [(1920, 1080), (1366, 768)]:
            page = await (await navigateur.new_context(viewport={"width": w, "height": h})).new_page()
            errs = []
            page.on("pageerror", lambda e: errs.append(str(e)))
            page.on(
                "console", lambda message: errs.append("Console : " + message.text) if message.type == "error" else None
            )
            await page.goto(url() + "?t=2026-11-05T10:20&demo")
            await page.wait_for_timeout(1500)
            await page.evaluate("afficherVue('journee')")
            await page.wait_for_timeout(600)
            titres = await page.evaluate(
                "[...document.querySelectorAll('#now .blocCale')].map(b => b.id || b.className)"
            )
            verifier(
                "nowTitre" in " ".join(titres) and "nowHeure" in " ".join(titres),
                f"{w} : titre et horaire calés ({titres})",
            )
            await controler(page, f"{w} × {h}, pendant la classe")
            if w == 1920:
                await page.screenshot(path="lignage-maintenant.png", clip=await page.locator("#now").bounding_box())
            # les cinq tailles du widget « En ce moment »
            for taille in ["moyen", "petit", "large", "tresLarge", "grand"]:
                widget_present = await page.evaluate(
                    f"(() => {{ const w = document.querySelector('[data-type-widget=maintenant]'); if (!w) return false; w.dataset.taille = '{taille}'; return true; }})()"
                )
                if not widget_present:
                    continue
                await page.wait_for_timeout(400)
                await controler(page, f"{w} × {h}, widget {taille}")
            # la journée finie
            await page.goto(url() + "?t=2026-11-05T17:10&demo")
            await page.wait_for_timeout(1500)
            await page.evaluate("afficherVue('journee')")
            await page.wait_for_timeout(600)
            await controler(page, f"{w} × {h}, journée finie")
            verifier(not errs, f"erreurs JS : {errs}")
            print("erreurs:", errs or "aucune")
        await navigateur.close()


asyncio.run(main())
