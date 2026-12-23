"""Outil de mesure, hors suite (absent de tout.py) : ouvre un à un tous les outils de la boîte à outils (OUTILS) à 1366 × 768
et relève pour chacun les cases à cocher, les boutons à symbole, les cibles de moins de 32 px et le débordement du panneau,
puis écrit une capture par outil dans le dossier donné en argument (« /tmp/outils-avant » par défaut). Sert à comparer deux
états de l'ergonomie (avant / après) ; ne vérifie rien, n'échoue jamais."""

import asyncio, json, sys
from playwright.async_api import async_playwright
from commun import url, lancer

DOSSIER = sys.argv[1] if len(sys.argv) > 1 else "/tmp/outils-avant"
SCRIPT_RELEVE = r"""() => {
  const SYM = /[⚑↺▼▲↷◀▶↩▭◯⟷▦▤✓✱✎＋✕✖✏🔒🔓📌🎯👁⏸⏯⏹]/u;
  const vis = x => x.checkVisibility ? x.checkVisibility() : x.getClientRects().length > 0;
  const p = [...document.querySelectorAll('.panel')].filter(x => vis(x) && !x.classList.contains('hidden')).pop();
  if (!p) return null;
  const r = {titre:p.querySelector('.panneauEntete')?.innerText.trim().split('\n')[0], cases:[], symboles:[], petits:[]};
  for (const c of p.querySelectorAll('input[type=checkbox]')) if (vis(c) && getComputedStyle(c).appearance !== 'none') r.cases.push(c.closest('label')?.innerText.trim() || c.id);
  for (const b of p.querySelectorAll('button,[role=button],label,select,input')) {
    if (!vis(b) || b.closest('.panneauEntete')) continue;
    const t = (b.innerText || b.value || '').trim();
    if (SYM.test(t) && (b.tagName === 'BUTTON' || b.getAttribute('role') === 'button')) r.symboles.push(t.slice(0, 20));
    const q = b.getBoundingClientRect();
    if ((q.width < 32 || q.height < 32) && q.width > 0 && !(b.tagName === 'INPUT' && b.type === 'checkbox' && b.closest('label'))) r.petits.push(`${b.tagName.toLowerCase()}${b.className ? '.' + String(b.className).split(' ')[0] : ''} ${Math.round(q.width)}×${Math.round(q.height)} « ${t.slice(0, 12)} »`);
  }
  r.petits = [...new Set(r.petits)].slice(0, 12);
  const pb = p.querySelector('.panneauCorps'); r.debord = pb ? [pb.scrollHeight - pb.clientHeight, pb.scrollWidth - pb.clientWidth] : null;
  return r;
}"""


async def main():
    """Ouvre chaque outil de la boîte à outils, relève ses mesures et écrit une capture par outil."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page = await (await navigateur.new_context(viewport={"width": 1366, "height": 768})).new_page()
        await page.goto(url() + "?t=2026-11-05T10:20")
        await page.click("#btnStart")
        await page.wait_for_timeout(800)
        ids = await page.evaluate("OUTILS.map(o => o.id)")
        res = {}
        for i in ids:
            await page.evaluate(
                "document.querySelectorAll('.panel[id^=panneau-]').forEach(x => Panneaux.fermer(cleDuPanneau(x)))"
            )
            await page.wait_for_timeout(200)
            await page.evaluate(f"OUTILS.find(o => o.id === '{i}').ouvrir()")
            await page.wait_for_timeout(700)
            res[i] = await page.evaluate(SCRIPT_RELEVE)
            await page.screenshot(path=f"{DOSSIER}/{i}.png")
        print(json.dumps(res, ensure_ascii=False, indent=1))
        await navigateur.close()


asyncio.run(main())
