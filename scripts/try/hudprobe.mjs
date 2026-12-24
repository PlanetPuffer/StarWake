export default async ({ page, launch }) => {
  await launch('compact', 8, `{ planet: false, twist: 'ambush', battle: null, capital: null, mix: { kind: 'solo', wing: 0 } }`);
  console.log(JSON.stringify(await page.evaluate(`(() => { starwake.advance(4); const out = []; for (const e of document.querySelectorAll('#hud *')) { const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data.trim()).join(''); const r = e.getBoundingClientRect(); if (own && r.width) out.push([e.className || e.id, own, Math.round(r.x), Math.round(r.y)].join('|')); } return out; })()`), null, 0));
};
