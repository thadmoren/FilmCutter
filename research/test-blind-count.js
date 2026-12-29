// Does the "the count has gone blind" rule do what it claims, and does it leave alone the
// films it was not written for? No video needed: detect() only reads the four sample
// arrays, so the cases can be built by hand. Lifts the real detect() out of index.html.
const fs = require("fs");
const html = fs.readFileSync("/Users/thadmoren/Documents/FilmCutter/index.html", "utf8");
const take = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i); return html.slice(i, j); };
const mk = () => new Function("motion","red","lum","men","fSens","fv",
  take("const STEP = 1;", "const SW =") + "\n" +
  take("/* --- detection --- */", "function runDetect()") + "\nreturn detect();");

// one play = a bump that rises and settles over about ten seconds
const SHAPE = [90, 300, 620, 820, 760, 540, 330, 190, 110, 60];
function film({seconds, playEvery, menAt, adverts = []}) {
  const motion = new Array(seconds).fill(0).map(() => 30 + Math.round(Math.random() * 20));
  const inAd = t => adverts.some(([s, len]) => t + 12 > s && t < s + len + 4);
  const snaps = [];
  for (let t = 40; t < seconds - 20; t += playEvery) {
    if (inAd(t)) continue;                 // football stops while the advert runs
    snaps.push(t);
    SHAPE.forEach((v, k) => { motion[t + k] = v; });
  }
  for (const [s, len] of adverts)                       // an advert is busy film
    for (let i = s; i < s + len && i < seconds; i++) motion[i] = 400 + Math.round(Math.random() * 400);
  const men = new Array(seconds).fill(0).map((_, i) => menAt(i));
  for (const [s, len] of adverts)
    for (let i = s; i < s + len && i < seconds; i++) men[i] = 0;
  return {motion, red: new Array(seconds).fill(0), lum: new Array(seconds).fill(100), men, snaps, seconds};
}
const run = f => mk()(f.motion, f.red, f.lum, f.men, {value: "0.5"}, {duration: f.seconds});
const found = (plays, snaps) => snaps.filter(t => plays.some(p => p.s <= t && p.e >= t)).length;
const kept  = (plays, snaps) => snaps.filter(t => plays.some(p => !p.off && p.s <= t && p.e >= t)).length;

console.log("case                                    plays  found  kept   verdict");
// 1. the synthetic test films: nobody ever on a field, must keep every play (CLAUDE.md)
let f = film({seconds: 355, playEvery: 35, menAt: () => 0});
let r = run(f);
console.log(`synthetic, men 0 throughout            ${String(r.plays.length).padStart(5)}  ${String(found(r.plays,f.snaps)).padStart(5)}  ${String(kept(r.plays,f.snaps)).padStart(4)}   ${kept(r.plays,f.snaps) === f.snaps.length ? "OK all " + f.snaps.length + " kept" : "LOST PLAYS"}`);

// 2. daylight on brown grass: the count reads 0 for 20 minutes on a full field
f = film({seconds: 2400, playEvery: 35, menAt: i => i < 1200 ? 0 : 25});
r = run(f);
const early = f.snaps.filter(t => t < 1200);
console.log(`daylight, count blind for first 20 min ${String(r.plays.length).padStart(5)}  ${String(found(r.plays,f.snaps)).padStart(5)}  ${String(kept(r.plays,f.snaps)).padStart(4)}   first 20 min: ${kept(r.plays, early)} of ${early.length} kept`);

// 3. night film with real adverts: those must still be caught
f = film({seconds: 2400, playEvery: 35, menAt: () => 25, adverts: [[600, 90], [1500, 120]]});
r = run(f);
const adWins = [[600, 690], [1500, 1620]];
const inAd = r.plays.filter(p => adWins.some(([a, b]) => p.s < b && p.e > a)).length;
console.log(`night film, two real adverts           ${String(r.plays.length).padStart(5)}  ${String(found(r.plays,f.snaps)).padStart(5)}  ${String(kept(r.plays,f.snaps)).padStart(4)}   clips inside the adverts: ${inAd} (want 0)`);
