// What a fleet battle's result comes from: for each capital, the hull its parts lose by kind, the share of its defences and
// engines down (mean over the battle) and what its foe's guns land on it. Seeds in a process each.
//   node tests/tools/battleparts.mjs [--side hegemony,compact] [--hands unaided,average] [--seeds n] [--from n] [--jobs n]
import { spawn } from 'node:child_process';
const args = process.argv.slice(2), opts = {};
for (let i = 0; i < args.length; i++) opts[args[i].slice(2)] = args[++i];
if (opts.one) {
  const { side, hands, seed } = JSON.parse(opts.one);
  const { flyBattle } = await import('../battlepilots.js'), { defencesDown } = await import('../../src/sim/battle.js'), { capitalsOf } = await import('../battlekit.js');
  const r = {}; let caps = null, n = 0, last = null;
  const res = flyBattle({ side, hands, seed, each(sim, t, events) {
    if (!caps) { caps = capitalsOf(sim); last = new Map(); for (const w of ['ours', 'theirs']) r[w] = { lost: {}, def: 0, eng: 0, shells: 0, dealt: 0, great: 0, dark: 0, gone: {}, first: {} }; }
    n++;
    for (const w of ['ours', 'theirs']) {
      const c = caps[w], o = r[w];
      for (const p of c.parts) { const was = last.get(p) ?? p.dmg.hull, k = p.role; if (p.dmg.hull < was) { const by = was - Math.max(0, p.dmg.hull), id = `${k}${c.parts.filter((q) => q.role === k).indexOf(p) + 1}`; o.lost[k] = (o.lost[k] ?? 0) + by; o.first[id] = (o.first[id] ?? 0) + by; } if (was > 0 && p.dmg.hull <= 0) { { o.gone[k] = (o.gone[k] ?? 0) + 1; (o.fell ??= {})[`${k}${c.parts.filter((q) => q.role === k).indexOf(p) + 1}`] ??= t; }  } last.set(p, p.dmg.hull); }
      o.def += defencesDown(c); o.eng += 1 - c.drive;
      for (const e of events) if (e.type === 'broadsideHit' && e.id === c.id) { o.shells++; if (e.great) o.great += e.damage; else o.dealt += e.damage; }
    }
  } });
  for (const w of ['ours', 'theirs']) { r[w].def /= n; r[w].eng /= n; r[w].wrecks = Object.values(res.wrecks[w]).reduce((a, b) => a + (b ?? 0), 0); }
  console.log(JSON.stringify({ ...r, margin: res.margin, length: res.length }));
} else {
  const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  for (const hands of (opts.hands ?? 'unaided').split(',')) for (const side of (opts.side ?? 'hegemony').split(',')) {
    const seeds = Array.from({ length: Number(opts.seeds ?? 8) }, (_, i) => Number(opts.from ?? 1) + i), all = []; let next = 0;
    await Promise.all(Array.from({ length: Number(opts.jobs ?? 4) }, async () => { while (next < seeds.length) { const seed = seeds[next++]; all.push(await new Promise((done, fail) => {
      const c = spawn(process.execPath, [import.meta.filename, '--one', JSON.stringify({ side, hands, seed })], { stdio: ['ignore', 'pipe', 'inherit'] }); let s = ''; c.stdout.on('data', (d) => { s += d; }); c.on('close', (k) => (k ? fail(new Error(`seed ${seed}`)) : done(JSON.parse(s)))); })); } }));
    const m = all.map((a) => a.margin), mu = mean(m), se = Math.sqrt(mean(m.map((x) => (x - mu) ** 2)) / (m.length - 1));
    console.log(`${hands} for the ${side}: won ${m.filter((x) => x > 0).length} of ${m.length}, margin ${mu.toFixed(4)} +- ${se.toFixed(4)}, ${(mean(all.map((a) => a.length)) / 60).toFixed(2)} min`);
    for (const w of ['ours', 'theirs']) {
      const kinds = [...new Set(all.flatMap((a) => Object.keys(a[w].lost)))].sort();
      console.log(`  ${w.padEnd(6)} defences down ${mean(all.map((a) => a[w].def)).toFixed(4)} engines ${mean(all.map((a) => a[w].eng)).toFixed(4)}  shells on it ${mean(all.map((a) => a[w].shells)).toFixed(1)} dealt ${mean(all.map((a) => a[w].dealt)).toFixed(0)} great ${mean(all.map((a) => a[w].great)).toFixed(0)}  wrecks ${mean(all.map((a) => a[w].wrecks)).toFixed(1)}  ${kinds.map((k) => `${k} -${mean(all.map((a) => a[w].lost[k] ?? 0)).toFixed(0)} (${mean(all.map((a) => a[w].gone[k] ?? 0)).toFixed(1)})`).join('  ')}`);
      const ids = [...new Set(all.flatMap((a) => Object.keys(a[w].fell ?? {})))].sort();
      console.log(`         fell at (s, the length where it did not) ${ids.map((k) => `${k} ${mean(all.map((a) => a[w].fell?.[k] ?? a.length)).toFixed(0)}`).join(' ')}`);
      const kindsAt = {}; for (const k of ids) (kindsAt[k.replace(/\d+$/, '')] ??= []).push(mean(all.map((a) => a[w].fell?.[k] ?? a.length)));
      console.log(`         by kind ${Object.entries(kindsAt).map(([k, v]) => `${k} ${mean(v).toFixed(0)}`).join('  ')}`);
    }
  }
}
