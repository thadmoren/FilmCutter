# Film Cutter

Single-file web app (`index.html`): open a game video, find the plays, skip the dead
time, tag plays with formation calls, export a CSV or an ffmpeg clip script. Sister
app to **Formation Drawer** (github.com/thadmoren/FormationDrawer); the owner wants
them to read as one family and may merge them later, so keep the look in step: the
`:root` colour tokens, base styles and header (h1 + `.sub` + `.ver` stamp) are copied
from Formation Drawer's `index.html`. README.md is the human doc; keep it in sync.

## Where it runs

- **Live site**: https://thadmoren.github.io/FilmCutter/ (GitHub Pages off `main`).
  Bump the `.ver` stamp on every push, as in Formation Drawer.
- **Mac**: `serve.command` serves on port 5004 (Formation Drawer uses 5003).

## Formation Drawer link

Diagrams are not re-implemented here. The page loads `../FormationDrawer/` in a
hidden iframe; on the same origin (both on thadmoren.github.io, or both served from
one folder locally) it calls that window's `parseCall()` and `update()` and copies its
`#cv` canvas into `#fDiag`. Off-origin or before it loads, `fd` is null and calls are
plain text with no validation. If Formation Drawer renames `parseCall`, `update`,
`#call` or `#cv`, this breaks quietly; check both when either changes.

## Detection

**Find plays** *seeks* every `STEP` (1 s), grabs a 96×54 grayscale frame, and stores the
per-mille of pixels whose luma moved >18 in `motion[]`, the corner redness in `red[]`
and the frame's mean brightness in `lum[]`. The grab canvas sets
`imageSmoothingQuality = "high"`: shrinking 1920×1440 to 96×54 the cheap way samples a
few source pixels per cell, so a camera that barely moves lands on different grass and
the score doubles — on the real film the default halved the usable signal
(median score 158 against 65 for a proper box filter). `detect()` = median-of-3 (kills camera-cut
spikes) → 3-sample average → **bumps**.

A play is a bump: the picture stirs and then settles again. What is measured is how far
it rises clear of the lulls either side of it — its prominence — not how high it
reaches. That matters because a snap in front of a parked camera barely moves the
picture while a snap the camera chases moves all of it, and both are plays; by
prominence they score alike. The size worth noticing is local: `lo` (20th percentile)
and `hi` (90th) over `BASE` 30 s either side, with a floor at 12 % of the whole film's
range so ripples on a still film don't qualify. A bump counts when its prominence
clears `need × scale`, `need` running from `PROM_LO` 0.45 down to `PROM_HI` 0.15 across
the Sensitivity slider.

**How long the bump lasts is what tells a play from everything else.** The same stretch
of film throws up a bump every 4–8 s all game — the teams gathering, the huddle
breaking, the walk up to the line, the camera re-framing between plays — and they are
all 3–5 s long. The snap is the long one: the play, the tackle and everybody getting up
runs 8–14 s. Measured on NFHS film, every play checked by eye came out 8–14 s and every
walk-up and camera sweep 3–5 s, with nothing in between. So a bump is a play when it
lasts `minPlay` seconds, `PLAY_LO` 5 down to `PLAY_HI` 3 across the slider. That one
test does the work three earlier attempts could not. A kickoff is no different, by the
way — it is 10–14 s like any other play; what is long is the replay that follows it.

**"8–14 s with nothing in between" was true of one film and is not true of football**,
and it cost the owner most of a game before it was caught. `PLAY_LO`/`PLAY_HI` were 6/4
— `minPlay` 5.0 at the default — until 2026-11-01, when he cut **Puyallup vs Bellevue**
(2 h 43 m) and reported "last run was bad, missed plays… after 15, there's a lot missing".
Clip 15 is at 18:21 and clip 16 at 21:40: a three-minute hole, and twelve more like it.

The numbers, taken from his own stored scan in the browser:

| | old NFHS film | Puyallup film |
|---|---|---|
| clips per hour at the default | 71 | **49** |
| holes over 90 s between clips | — | **13** |
| median motion | 103 | **43** |

**The holes are live football, not ad breaks.** `men` inside them runs 22–29 against a
film median of 25 and 27 in the stretches that worked — a full field of players, every
time. The owner's own guess, that the commercials in this broadcast confused it, is
wrong and was worth checking: the commercials are real (221 break seconds, bright runs
all through) but they are not where the plays went.

**The whole loss is one threshold against whole-second bump lengths.** Instrumenting the
bump loop over the 18–22 m hole: four bumps with prominence 69, 157, 190 and 265 against
a requirement of 10–56 — passing the prominence test easily — were thrown out for being
**4 s long when `minPlay` was 5**. Pinning the two levers apart settles it:

| | `minPlay` 4.5 | `minPlay` 4.0 |
|---|---|---|
| clips | 147 | **205** |
| holes over 90 s | 9 | **4** |

and loosening prominence instead (`need` 0.30 → 0.15) moves 147 to just 155. Lengths are
whole seconds, so **the only thing that matters is whether the bar sits above or below 4**,
and 5.0 sat on the wrong side of it for this camera. This is also why the Sensitivity
slider looked broken on that film: 0.5 through 0.9 all give 134–153 clips and only the
very end of its travel, where `minPlay` reached 4.0, jumped to 206.

At 5/3 the default `minPlay` is 4.0. Puyallup goes **134 → 193 clips, 49 → 71 per hour,
13 holes → 5**. Regression on the old film, labels pinned to the original 236-clip run
(this matters — `final2.js` derives its labels from the default run, so changing a
detection constant silently renumbers them and the test becomes meaningless): **236 → 253
clips and 0 of the 32 hand-labelled plays lost or missed, at every slider position.** The
cost is 17 more clips a game there, which the head count and the AI pass already handle.

The lesson is the one this file keeps relearning from the other end: a number measured on
one film is a property of that film's camera. 8–14 s was never football, it was that
tripod. Expect the next film to break something else.

**`DET_VER` exists because of this.** A film is stored with the version of `detect()` that
found its plays, and a stale one is re-detected from the samples it already holds on the
next load — instant, no rescan — and the page says how many more it found. Without it a
game already scanned keeps the old rule for ever, and the only cure is nudging a
Sensitivity slider that lives inside a folded-away panel the owner has no reason to open.
Re-detecting discards that film's dropped clips, which is right: the list is a different
length, so those decisions were about clips that no longer exist. `aiSaid` is keyed by
the second, so Claude's answers and the `?` marks survive. Bump `DET_VER` on any change
to `detect()` that would answer differently on film already scanned.

Its span is measured down to `lo`, the local lull, **not** to the higher of its own two
shoulders. A play that runs straight into something else — a kickoff with the replay cut
in on top of it — never gets back down on that side, so its shoulder sits high and
measuring to it made a real play look seconds long and lost it.

**A replay or black second reads as the lull**, both when picking out high points (`mv`)
and when walking out to the shoulders. Without that, the director cutting a replay on
top of a play — which is to say on top of the best plays in the game — leaves it with no
quiet on that side at all: it scores no prominence, and the peak often lands on the
cut itself so it is not even seen as a high point. That alone was losing the play at
18:35 on the NFHS half, a long run with the replay cut straight in after it.

The clip then backs up to the **foot** of the bump — where the motion first rose `FOOT`
(0.12) of the way to the peak, at most `FOOT_MAX` 8 s — before `PRE` is applied. A play
that builds to a big peak is well under way by the time it reaches the level its length
was measured at, and PRE from there started the clip after the ball had gone.

A "has it settled first?" test was tried here — the teams huddle before a play and a
camera sweeping an empty field does not — and **removed**: it threw out a real snap
(13:57 on the NFHS half, where the teams were still walking up 8 s before) to save about
nine points of dead-time coverage. Not worth a play.

Earlier versions used one motion threshold for the whole film, or asked a play to hold a
plateau. On NFHS film those found 21 plays in a half when there were nearer 45: a camera
pan in dead time reaches the same height as a play, so a threshold set high enough to
reject the pans rejected every quiet play too — and quiet is what a snap looks like with
the camera parked and the players small in frame. Judge by the clock: the clips should
land about one per 20–30 s of live football, and a short list means plays are being
missed, not that the list is tidy.

A clip is then `PRE` 4 s before the foot of the bump to `POST` 5 s after its end, never
starting before the previous play's clip ended. That lands 6–8 s before the snap on real
film (the owner's words: "snap backwards 5 seconds is great"). Two clips join only on
genuine overlap: one that merely backs up to where the last one ended is the next play,
not more of the last one.

**The lead-in beats the replay rule, and that is a correction.** Backing up across a
replay was forbidden outright — the start was shoved forward to the end of the replay —
and where the director cuts a replay in just before the next snap, which happens all
game, the clip opened *on the ball going*. The owner found it himself and diagnosed it
correctly: "some of the ones in the first game the film started right at the snap, but I
think that's because the replay butted up against the next play." Measured on the old
film: **27 of 253 clips had less than the full `PRE`, 24 of them the replay rule, 19
opening within a second of the foot of the play.** Now a replay is stepped over only
while a full `PRE` still survives beyond it, so in the tight case the lead-in simply
contains a second or two of the previous play's replay — which costs nothing, while
missing the snap costs the clip. Old film **19 → 3** opening at the snap, same 253 clips,
none of the 32 hand-labelled plays lost; Puyallup **6 → 4** (that broadcast carries few
replay badges, which is why he saw it on the first game and not the second).

**The lead-in reaches back to the huddle break (`LEAD` 12), in a second pass.** The owner,
watching his first proper cut: *"these clips run too long at the end and don't show huddle
breaks"* — he wants the call and the walk-up, not just the ball going. The ordering is the
whole safety of it: **extend the lead-in only after the clips and their joins are settled.**
Done before the join test, a longer lead-in makes every clip butt into the one before and
`JOIN` welds two plays into one — the 160 s monsters the `JOIN` note warns about. Done
after, a clip simply takes whatever room is left between it and its predecessor. Measured
on Puyallup: **193 clips at every `LEAD` from 4 to 18, none gained, none lost**; at 12, 145
of 193 get the full reach and the rest take what there is. Old film: 253 clips, 0 of 32
hand-labelled plays lost. Clip length there runs longer (median 31 s) than on Puyallup
(median 25 s) because that film merges more.

**This is why plays now carry `f`.** The foot of the bump used to be recoverable as
`p.s + PRE`, because the lead-in was always exactly `PRE`. It is not any more, so `snapAt()`
would have pointed at the huddle instead of the snap — and `snapAt` is what picks the
picker's three frames, the AI pass's three frames, and the head count's sample second. All
three would have quietly moved off the play. `f` is the absolute foot, stored on the play
and persisted; plays saved by an older version have none and fall back to `p.s + PRE`. Note
this also fixes a pre-existing version of the same bug: a clip whose lead-in had been
squeezed by a replay already had `s + PRE` past its own foot.

**`SPLIT` 10 — one play per clip, and this one has a real cost on the old film.** The owner,
after watching a cut: *"all the plays should be split into their own clip."* Inside a welded
clip the feet sit a median of **8 s apart** (spread: 18 under 6 s, 17 at 6–9, 18 at 10–14,
8 at 15–19, 2 beyond), and the old film's labelled snaps never came closer than **17 s**, so
on that evidence almost all of it is one play found twice. Contact sheets at 4 s spacing
could not settle it — the camera travels from the 50 to the end zone inside one welded clip,
which reads equally as a long return or as two snaps. Asked directly, with both readings in
front of him, the owner said his offence gets to the line fast and 8–14 s really is two
snaps on his film. So bumps split into separate clips at **10 s foot-to-foot**.

**Measured, and the old film does not like it**: 253 → **378 clips**, and **1 of the 32
hand-labelled plays is now set aside** (by the head count, whose median moves when the clip
population changes), against 0 before. That is `JOIN` being undone — the note below records
that joining took the old game 340 → 236 *without* losing a snap, so most of what `SPLIT`
re-separates there are the fragments `JOIN` exists to glue. On Puyallup the same setting is
far gentler (193 → ~221) because that film has fewer tight bump clusters. Shipped because
the owner judged his own film and this is a documented knob: **if a long play ever comes
back cut in half, raise `SPLIT`** — 17 restores the old film's behaviour almost exactly.

**`AI_CONF` is 0: everything the model calls not-football is dropped.** The owner: *"there
should be no clips that are penalty walk offs, timeouts or pregame, halftime."* Offered the
measured trade explicitly — 96 of 97 junk caught against **9 of 125 real plays lost**, about
one in fourteen — he chose it. This reverses the earlier decision recorded above ("I don't
want to lose real plays"), and it reverses it *with the number in front of him*, which is
the only way this should ever move. The mitigation is that `AI_SURE` (0.90, the old
`AI_CONF`) now drives the `?` mark, so the ring no longer means "a kept clip worth a look"
but **"this drop was shaky, rescue it if it is a play"** — shown on dropped tiles too, which
is the whole point of it now. To go back: `AI_CONF` 0.90 is lossless, 0.80 is the middle
(73 of 97 junk, 2 plays lost).

**The long clips are not a tail problem and must not be trimmed.** He guessed they ran long
at the end; measured, **12 of the 13 Puyallup clips over 40 s contain 2–4 bumps** — they are
whole plays welded together by `JOIN`, not one play with a long tail. Cutting them back to a
length limit would saw the last play off each one. This is the third time a clip-length rule
has looked right and been wrong (see the `>35 s` and `>45 s` entries); the answer, if one is
ever wanted, is to split merged clips, not to trim them.

**`aiPass` must set clips aside even when it asks nothing.** Now that answers outlive the
page, a film re-detected after an update comes back with every answer in hand and nothing
set aside — and the old `if (!todo.length) return;` sat in front of the setting-aside loop,
so the cut quietly included everything Claude had already rejected, and the only way back
was to pay for the whole game again. Asking and setting aside are separate steps now.

The 3–4 left per game are the *previous clip's* floor, not replays: a clip may not start
before the one before it ended. Fixing those means letting a lead-in eat into the
previous clip's `POST` tail, which makes the two overlap in time, which `JOIN` then
merges — losing a play to save a second. Left alone deliberately; they still open at the
foot of the bump, which is itself a few seconds before the ball.

Note what a squeezed start also breaks: `snapAt(p)` is `p.s + PRE`, so on a clip that
lost its lead-in the picker's three frames **and the frames the AI pass judges** are all
taken late. Anything that shortens the lead-in quietly moves the pictures too.

**Replays**: `red[i]` is the per-mille of bright-red pixels in the top-right corner
(right 25 %, top 25 %), for the NFHS "replay" badge. A sample is replay when it is > 10
above the game's median (so always-red seats or scoreboards don't count), median-of-3.
**Black screens**: a sample whose `lum[i]` is under half the film's median brightness
(capped at 40) is black — the sponsor card either side of an NFHS replay, or an ad
break. A fixed level would call a whole night game black, which is why it is relative.
Replay seconds, black seconds and the second after a black one (whose motion is only the
cut back to the picture) are all breaks: never action, no play grows across one, the
huddle walk-back stops at one, and the 5 s tail is cut where one starts.

Plays are `{s, e, call}` in seconds; everything persists in localStorage under
`filmCutter:<name>:<size>`, and a stopped scan resumes from `done()` — the shortest of
`motion`/`red`/`lum`, so a scan saved before brightness was recorded is simply taken
again. **Don't switch the scan to fast-forward playback**: at 8–16× browsers skip and
repeat frames, which jittered edges by seconds and dropped whole plays in testing;
seeking is exact.

## Picking the plays by eye

**On a whole game the finder still hands back more clips than there are plays.** A
3 h 19 m NFHS recording gives 236 (340 before clips that run into each other were
joined — see `JOIN`);
a game has 120–140 plays. Sampling by hand: about half of the original 340 were
football, the rest pre-game, the halftime crowd, sidelines and dead time. After joining,
clip spacing during live play peaks at 40–50 s — about right for football. A count here once claimed, from the scoreboard, that only 20 of the 236 were outside the
game. **That count was wrong, because the NFHS scorebug is not always live**: at 1h21m
it reads "2nd 09:48" over a shot of the team running out through a banner. Judged from
the pictures instead, there is a solid block of halftime (roughly 1h15m–1h32m, banners
and the teams lined up along the touchline) and a post-game block after about 2h51m.
The rest are inside live football: the camera on the crowd or the sideline, huddles,
timeouts and the milling about at the end of a quarter.

Lowering the default does **not** help: the 99 clips the default adds over Sensitivity
0.25 were sampled and are only about 70 % junk, so dropping them would cost real plays.

Five ways to tell a play from the camera wandering were tried and **measured against
plays timed by hand, and every one of them overlaps**: motion left after cancelling the
camera's own movement (best-fit slide, ±4 cells), how widely the change is spread across
the frame, whether the picture settled first, whereabouts in the frame it moved, and
reading the NFHS scoreboard. The scoreboard came closest — during play it shows a down
and distance, at halftime that goes blank and before kickoff the box isn't there — but
NFHS alternates **two different overlay layouts within one game** (a wide bar across the
bottom and a compact box bottom-right), both of which stay on screen showing nothing
during halftime, so "is the overlay there" is useless and reading it means handling both
layouts. Don't repeat these; the evidence is in the session, not in the code.

## Counting the men on the grass

**The one thing that does separate football from the camera wandering.** `men[i]` is how
many man-sized lumps of not-grass are standing *in* grass at `i*STEP`, from a 320×180
colour frame (`onField()`): grass is green beating red and blue, a lump is 5–150 joined
pixels no more than 24 across and not long and thin (which drops the painted yard
lines), and it counts only if `MEN_TURF` 0.55 of a ±14 px box around it is turf. That
last test is what does the work: the crowd in the stands and the team packed along the
near touchline are lumps too, and without it sideline shots sail through — it took the
junk caught from 5 of 14 to 8 of 14 with no play lost.

A clip's count at the snap is compared with the median across the film's own clips —
relative, like everything else here — and **a clip is only set aside as part of a run of
`MEN_RUN` (3) in a row** below `MEN_FRAC` (0.65) of that median. The run is what makes
it safe. Judged one clip at a time, the page picked off real snaps in the middle of live
football (#94, #97, #162 on the game) for a cut that was lossless on ffmpeg frames; a
lone quiet clip is as likely to be a quiet play as anything else, but three in a row is
halftime. It is skipped entirely when the median is under `MEN_MIN` 12, which is a film
that never shows a field full of players: the synthetic test films score zero and keep
all 10 plays, as they must.

On the 3 h 19 m game this sets aside **27 of 236 clips — 236 down to 209 — losing none of
32 plays labelled by eye, at every point on the Sensitivity slider**. What it removes,
checked frame by frame, is the halftime block (#103–#122, 1h17m–1h32m: the banner, the
crowd on the pitch, the teams lined up) and the end of the game (#226–#233, 2h55m–3h02m:
the empty field, then Bellevue running to their fans in a mass with the home crowd
already on the pitch). Clips are set `off`, not deleted, so "Keep all" brings them back.

**Tune this on samples the browser took.** On ffmpeg frames the same idea scored 36
clips with nothing lost; the page, scanning the same film, set aside 30 and took a real
play with them. The relative cut travels better than an absolute one but it does not
travel perfectly. `scratchpad/pw/men.js` dumps a browser scan including `men`, and
`final2.js` replays the page's own `detect()` over it across the slider.

**It needs 320×180 colour, not the 96×54 grey the motion uses.** At 96×54 a player is a
pixel or two and there is nothing to count. This is why adding it forces a rescan:
`done()` includes `men.length`.

**"The offence is set for a second before the snap" does not survive contact with the
picture**, and it is the first thing anyone thinks of, so here is how far it was taken.
At one sample a second, stillness before the stir drops real plays as fast as it drops
junk: of twelve clips judged by eye either side of the cut, seven of the rejects were
live football with the clock running. Sampling the eight seconds before each candidate
at **8 frames a second** doesn't rescue it (stillest second: plays 1–23, junk 1–13), and
nor does **cancelling the camera's movement first** and measuring only the players, at
192×108 with a ±6 px best-fit slide (plays 4–41, junk 5–32). The reason it can't work is
structural, not a matter of resolution or thresholds: a still picture before a snap is
the same still picture as the camera parked between plays, a banner, or an empty field —
the stillest clip in the whole sample is the team running out through a banner — while
plenty of real snaps are filmed by an operator still re-framing, so they never freeze at
all. The best cut found loses about a quarter of the plays to remove about 60 % of the
junk, which is the trade that got the old "settled first" rule deleted.

**The shape of the camera's track** — following a ball carrier should be a steady pan
one way, swinging to the crowd an out-and-back — was measured too, as net displacement
over distance travelled across the ten seconds from the stir, at 8 frames a second.
Plays 0.05–1.00, junk 0.03–1.00. It fails for a reason worth knowing: on this film the
camera is wide and nearly locked, so most tracks are **all zeros** and there is no shape
to read. Expect that of fixed-camera film generally.

**Three more that looked good on the game and were not.** *Dropping clips over 35 s*
is lossless on the game's labelled plays and removes 5 of 14 junk — and loses **2 of
the old film's 13 hand-timed snaps**, because `JOIN` merges a play with whatever ran
into it, so a long clip often has a real play inside. Any safe threshold (>45 s) catches
one junk clip and is not worth having. *Dropping clips that butt up against the one
before* (<8 s gap) costs a play for 5 junk. *How spread out the lumps are* is no signal
at all — the obvious way to tell a huddle from a formation, and it fails twice over:
plays 64–108 against junk 60–116 with every lump counted, and plays 69–101 against
huddles and sideline shots 61–104 counting only the men on turf. There are always other
players, officials and the far touchline scattered about, so nothing is ever tightly
bunched. Always regression-test against the old film's
hand-timed snaps before believing a rule that looks lossless on one game.

## What is left over, labelled properly

Everything above was measured against clips labelled from **one** frame each. That is
not enough to judge by, and the owner said so before the evidence did: shown the
picker, he answered "I'm not sure I could tell from thumbnails". He is right. Labelling
needs **three frames across the clip** (snap+2, +6, +10 — `scratchpad/ingame.js` builds
the sheets); at one frame a huddle and a snap look the same. Clip #129 of the game was
labelled a play from one frame and is, in three, players walking about with the clock
frozen. Treat any single-frame label here as a coin toss, this file's own included.

Labelled that way, **36 consecutive clips from the middle of the second half (#123–#158,
1h32m–2h00m) came out 17 snaps, 13 not football, and 6 that three frames still could not
settle.** The 13 are halftime warm-up lines that run on past the head-count block,
huddles, the camera on the near bench, players milling with the clock stopped, and one
replay tail. That ratio — a bit under half the clips in live football are not snaps —
is the leftover the head count cannot reach, and this is the first set of labels good
enough to measure against.

**Three more ideas died against it.**

*The rhythm of the game.* The intuition is strong: football comes round every 25–40 s,
so a clip arriving too soon after a play is suspect, and the whole film should be fitted
as a sequence rather than 236 separate guesses. **There is no rhythm to fit.** Between
labelled snaps the real interval runs **17 s to 298 s** (median 58) — hurry-up at one end,
timeout plus change of possession at the other. Gap back to the previous clip: snaps
17–64 s, junk 13–105 s, and the junk's median is the *higher* of the two, because huddles
and sideline shots happen in the long dead stretches. Suppressing a clip that arrives
within T of the last kept one buys 4 junk for 1 snap at T=25 and 5 for 1 at T=30 — the
same bad trade the <8 s gap rule was rejected for.

*How far the head count dips inside the clip.* Real promise here, and it is the one to
pick up again if anything is: a snap ends in a pile, the lumps merge, and the count
falls to **zero in 12 of the 17 snaps but only 1 of the 13 junk clips** — and that one is
the replay tail of a real play. But the converse is not safe. Dropping clips whose count
never reaches zero costs 5 of 17 snaps to catch 12 of 13 junk; at any threshold the
trade sits near **3 junk for every snap lost**, worse than rules already rejected.
Combining it with peak motion does not improve it: the two interleave completely.

*How hard the picture moves at the peak of the clip.* On the game it looks like the
answer — snaps peak at 303–952 (median 854), junk at 35–912 (median 405) — and a cut at
0.7 of the film's median peak loses none of the 17 snaps while dropping 49 of 236 clips.
**It fails the old film outright**: the same relative cut loses **3 of the 12 findable
hand-timed snaps**, 4 at 0.8. The reason is written higher up this file — a snap in front
of a parked camera barely moves the picture. On the old film real snaps sit at 0.61–2.64
of the median peak, so half of them are *below* it. Any absolute height test, however it
is normalised, kills the quiet plays. Do not try this again.

**Where that leaves it.** Eleven hand-made measurements have now been tried and measured
against labels, and the only one that works is the head count, which reaches halftime and
the end of the game and nothing inside it. The pattern is the finding: "is this
football?" does not fit in a few numbers chosen by hand.

## All 236 clips, labelled — and the model that was fitted to them

`play-labels.json` in this folder is **every clip of the 3 h 19 m game judged three
frames at a time**: 125 snaps, 97 not football, 14 that three frames could not settle.
It is the most expensive thing in this project — an hour of reading contact sheets — and
it cannot be regenerated without the film (`~/Desktop/Bellevue vs Mount Si/`), so do not
delete it. Clip numbers index the 236-clip list at Sensitivity 0.5. `scratchpad/sheets.js`
rebuilds the sheets; the per-batch files record *why* each call was made.

Labelling got much firmer once the NFHS overlay was read **by the labeller, never by the
detector**: a clock that advances across the three frames is a snap, a frozen one is not,
and a distance that grows while the clock sits still is a pre-snap penalty (#58, #84,
#168 are all flags, not plays). This also caught the commonest shape of junk — a clip
holding at a frozen clock immediately before the clip that is the actual snap (#85 then
#86, #172 then #173, #189 then #190, #199 then #200).

**A 15-feature logistic regression over those labels does not work, and the way it fails
is worth keeping.** Features were all ratios against the film's own middle (length, peak
and mean motion, rise, fall, where the peak sits, gaps either side, brightness, whether a
replay follows within 15 s, and five head-count numbers). Five-fold cross-validation on
**contiguous blocks** of film, never random folds — neighbouring clips share a camera
position and a drive, so random folds let it see its own answers.

- It **ranks** at 76 % (50 % is chance), better than any single measurement here.
- But with the threshold chosen honestly — on the training folds, never on the fold being
  scored — it removes **7–12 % of the junk while losing 3–4 snaps in 125**. At any cut
  conservative enough to lose no snap it removes **nothing**. The first draft of this
  measurement picked the cut just under the lowest true snap *in the test fold*, which
  flattered it to 33 %; that is choosing the answer after seeing it.
- On the **old film it does not transfer at all**. Real hand-timed snaps there score 0.31
  to 0.86, scattered over the whole range, several in the bottom quarter; a cut at 0.4
  loses 4 of the 12 findable ones. It learned this game, not football.

What the weights do confirm, and both are already known: **the head count falling to zero**
(+1.28 — a snap ends in a pile and the lumps merge) and **a replay following within 15 s**
(+1.09 — NFHS only replays football) are the two strongest signals available. Everything
else is noise by comparison.

So a learned model is not the shortcut it looks like: with ~200 labels it can only weight
features that are already weak. The honest next step is a better *feature*, not a better
fitter — and the one that has never been tried is **two facing lines**. The owner's son
pointed at it sideways ("you can tell a play is coming when the referee spots the ball").
Spotting the referee himself is a dead end — at 900 px wide the officials are plainly
visible, but they are just as visible in the junk run-ups (#45 has three of them standing
about, #51 one alone), and the thing a person actually recognises is the *act* of placing
the ball, which needs full-resolution frames several times a second, roughly 150× the
pixels the scan samples. But what the spot *causes* is visible by 2 s before every snap:
both teams formed into two rows a yard apart. That is not the "how spread out are they"
test that failed twice — it is whether the lumps split into two tight lines with a gap.
It needs about 640×360 to resolve the gap; at 320×180 the two rows merge.

**Tried, and it fails — the measurement runs backwards.** `scratchpad/lines.js` finds the
lumps at 640×360, sorts them dark shirt / light shirt by brightness, and sweeps for the
straight line that best divides one team from the other. Snaps score 0.84–1.00 (median
0.96); junk scores 0.80–1.00 (median 0.94). The same picture, twice over.

The reason is worth keeping, because it is the opposite of the intuition. **Two teams are
easiest to separate when they are furthest apart** — in a huddle, or with the camera on
one bench, a line divides them trivially and the score is a perfect 1.00. At the line of
scrimmage the two teams are *interleaved* a yard apart, which is the hardest case of all.
Separability measures how far apart the teams are, not whether they are facing off. On
top of that the measurement cannot be made at all on **8 of 32 snaps and 9 of 25 junk
clips**, where too few lumps of one colour survive the turf test to judge by.

That closes the last of the geometric ideas. Counting the men is still the only thing in
this file that works.

## The ball itself is visible — the best lead in the project

The owner's son was right and the first write-up above was wrong to settle for "the
referee is a dead end". **At 1920×1080 the spotted ball is plainly there**: roughly
20×18 px, brown leather with the white stripe showing, sitting on the turf waiting for
the teams to line up (`scratchpad/ballzoom.js` cuts an 8× window; clip #42 at +2 s,
full-frame (1010, 515) is a textbook example). The film is 1920×1080 at 25 fps.

**But it cannot be found by any simple rule, and the attempt is worth reading before
anyone tries again.** Two finders were built and both missed the ball on frames where it
is clearly visible to the eye, while returning 3–19 false candidates each.

*The colour is not what it looks like.* A first measurement said "R 147, G 107, B 133 —
red and blue both above green". **That number was an artefact**: it was the median of each
channel taken separately, which describes no actual pixel. Printing the real pixels
(`scratchpad/ballmap.js`) shows the truth, and it is much worse:

- On clip #42 the ball sits on the **pink midfield "WILDCATS" logo**, and the logo paint
  has the *same* hue order (red and blue over green) over a region 33 px wide. The ball
  and the paint are not separable by colour there at all.
- On clip #208, where the ball lies on **clean turf**, it is not brown to the sensor:
  around it the pixels run (146,157,144) and similar — green roughly level with red and
  blue — and its centre reads as a small *bright* blob, much like the white hash marks.

So the ball is desaturated by the floodlights and reads differently depending on what it
is lying on. The "brown ball" a person sees in a zoomed crop is local contrast, not an
absolute colour a threshold can key on.

*And the field is full of look-alikes.* A plain "small thing standing alone on turf" test
finds **105 of them in a single frame** — the hash marks. The painted logos and end zones
add large regions with ball-like hue. The ball also frequently rests **on** a painted
line, so any "everything that is not grass" segmentation fuses the two into one long blob
that fails every size test.

*A third attempt asked the right question and settled it.* Colour is the wrong key,
because the answer changes with what the ball lies on; what the eye actually does is spot
**a small thing that differs from whatever is around it**. So: mean colour of a
ball-sized box minus the mean of the ring around it, over the whole frame, ranked
(`scratchpad/ball3.js`, `ball4.js`). This is background-independent by construction and
is the strongest form of the idea. The ball was **not among the 355 candidates** on clean
turf, nor among 343 on the logo — so the contrast at its exact position was measured
directly, against the rest of the frame:

| | ball's contrast | frame median | where the ball ranks |
|---|---|---|---|
| on clean turf (#208) | 23.8 | 9.4 | **77th percentile** |
| on the pink logo (#42) | 45.2 | 10.5 | **91st percentile** |

**About 400,000 places in the frame stand out more than the ball does.** It is barely
above the median. Players, lines, numbers, helmets, the crowd and the sidelines are all
more locally distinctive than the thing the game is played with.

**Verdict: the ball is one of the LEAST conspicuous objects in the picture, and that is
measured, not guessed.** No bottom-up method — colour, shape, local contrast — can pick
it out without also picking out hundreds of thousands of other places. It looks obvious
to a person only because a person already knows where to look: the eye uses the players
and the formation to narrow attention to a few square yards, and *then* resolves the ball.
That is top-down attention, and it is circular here — knowing where the line of scrimmage
is, is the very thing the detector is trying to work out. Finding the ball is therefore
harder than finding the play, not easier. Do not spend more on it.

**If it is ever revisited**, the rule to aim at is not "is a ball visible" — a huddle has
a spotted ball too — but **a ball spotted on the turf that then vanishes**, which is the
snap. And verify in the browser, never on ffmpeg frames.

**Two things the detector may never rely on**, because the owner's films won't always
have them: the **scorebug** (it may be absent, or present but not live) and the
**audio** (it may be missing). Anything built on either is dead on arrival, whatever it
scores on this one film.

## Commercials — the second hand-made rule that works

The owner said it in his first breath about the Puyallup film — *"there were commercials in
this film too that confused it a bit"* — and the first investigation here **dismissed it**,
having measured the wrong thing (the holes where plays were missing, which really were
football). It took him finding a bad clip and naming it, *"the one at 17:15"*, to go and
look: **17:23–17:51 is an NFHS Network advert**, clip #21 of his game was the advert, and
clip #20 ran its entire tail into it. Take the owner's description of his own film
seriously; he watches it and this does not.

**They are nothing like the black sponsor card** the `dark` rule catches. A local advert is
bright, busy and cut fast, so it scores enormous motion — 159 to 845 against a film median
of 43 — and reads as the best play in the game. Brightness does not separate it either: the
ad runs `lum` 53–124 against football's 123–132, nowhere near the `min(40, median/2)` black
line.

**What gives them away is already being recorded: nobody is standing on a field.** Through
that advert `men` is 0–2; football either side is 20–37. So an advert is `men <= AD_MEN` (2)
for a run of `AD_RUN` (5) seconds, and those seconds join replay and black in `brk` — no
play grows across one, a clip's tail stops at one, and a lead-in will not reach back through
one. The second *after* an advert is a break too, because its motion is only the cut back to
the picture (841 at 17:54).

**The run is the whole safety of it, for a reason this file already recorded from the other
side**: a snap ends in a pile, the lumps merge, and `men` drops to zero — "the head count
falling to zero (+1.28)" is the strongest single feature the fitted model found, *for* a
play. One second at zero is a tackle. Five in a row is a commercial.

**Checked, not assumed**: 12 of the 39 flagged stretches were sampled across the game and
every frame looked at. All 12 were adverts — a gym, a financial adviser, a drug PSA, a
college, a credit union, the NFHS promo — and **none was football**. 39 stretches, about 13
minutes of a 2 h 43 m broadcast, which is the right order for a streamed high-school game.

Guarded by the same `MEN_MIN` median as the head count: on a film that never shows a field
full of players this would swallow everything, and **the synthetic test films score zero men
throughout** — they still return all 10 plays, which is the test that matters. Old film:
unchanged at 378 clips, so that broadcast's breaks were already covered by replay and black.

**The advert rule needs a sighted head count, and on one film it had none.** `men` finds
men by finding grass first, and grass is "green beats red and blue". **Pierce vs Gridley**
kicks off in daylight on a dry, brown field: from 6 to 27 minutes `men` reads **0 on a full
field of players**. Every one of those seconds looked exactly like an advert, so the whole
**first quarter came back with no clips at all** — the advert rule turning a blind count
into a silent hole, which is the worst failure this page has.

So the rule asks first whether the count can see anything. An advert is a couple of minutes
in ten; when **`AD_BLIND` of the seconds within `BLIND_WIN` either side are bare**, that is
not a run of commercials, it is a field the count cannot read, and nothing there is called
an advert — nor set aside by the head count, whose median is taken from the clips it *can*
see. Sight does not come back all at once either (as the light rose the count crept 0, 4,
11, 45 over ten minutes), so a blind stretch is dilated `BLIND_WIN` further each way.

**`AD_BLIND` is 0.5, and it was 0.4 when this was written.** 0.4 is too tight: Puyallup's
pregame — where there genuinely is no field full of players, so the count is *right* —
peaks at **0.42**, and at 0.4 its first 7.7 minutes were wrongly called blind. Measured
over both films still on the machine, **0.45 and above leaves them completely untouched, 0
blind seconds**, while a genuinely blind stretch reads ~1.0. 0.5 sits in that gap. Err
*low* rather than high if it ever moves again: too low costs some junk, too high costs a
quarter of a game.

**Tested without film, which is the part worth keeping.** `detect()` reads nothing but the
four sample arrays, so the cases can be built by hand — `research/test-blind-count.js` makes
three and needs no video at all: a synthetic film with `men` 0 throughout (**all 9 plays
kept**, the `MEN_MIN` guard holding as it must), a daylight film blind for its first 20
minutes (**all 67 plays kept, 34 of 34 inside the blind stretch**), and a night film with
two real adverts (**60 plays kept, 0 clips inside either advert**). The old film's scan and
the synthetic WebMs were lost with a scratchpad clear; built-by-hand scans survive that and
run in a second. Prefer them for anything that only touches `detect()`.

**The Pierce vs Gridley scan is not on this machine**, so the fix is verified on its target
only by construction and by the hand-built daylight case, not against the film that found
it. If that film comes back, check it first.

**`c.s` is clamped to `f - PRE`: a clip may never open after its own action has started.**
Clip #21 began at 17:47 with its foot at 17:35 — twelve seconds of the play already gone —
because the clip before it ran to 17:47 and the lead-in pass clamps to the clip before.
Once clips split that clamp can land past the foot. Overlapping the previous clip by a few
seconds costs nothing (they are separate files); opening late costs the play. Old film: 0
clips now open late, against 0 labelled plays lost.

## The down marker: a live lead, first measurement only

The owner, 2026-11-01: *"you can read the down marker to know you need a play? it can't go
from 1st to 3rd"* — then, better: *"orange marker on field"*. Two separate ideas and the
second is the good one.

**Reading the down off the scorebug is dead on his second film.** The Puyallup broadcast's
overlay is a wide bar carrying **team, score and quarter only** — no down, no distance, no
game clock. (The quarter *is* live: 1st at 40 min, 2nd at 60, 3rd at 100. An earlier note
here calling it stale was wrong.) The old Mount Si film *did* carry down and distance, which
is how the labelling read penalties. So the same network, two films, two layouts, and the
one he is cutting now has nothing to read. That is the standing scorebug rule proving itself
again rather than an argument worth re-running.

**But the logic he is reaching for is sound and nothing here has used it.** The down cannot
go 1st → 3rd, so between a clip showing one down and a clip showing the next, *exactly one*
play happened. That is a counting constraint over the whole film, not a per-clip classifier,
and it is a different thing from the `--clock` prompt comparison (which asked only whether
the overlay helped judge one clip in isolation, and found it did not). Its real prize is
that it would catch **silent under-detection** — the failure that cost him most of a game
this week and announced itself only when he noticed.

**The orange marker is the version that survives the rule**, because it is on the field, not
in the broadcast. And the point is not to read its number — it is that the chain crew walks
it to the new line of scrimmage after every play, so **"the marker moved" is "a play
happened"**, with no OCR at all. That is the owner's son's "you can tell when the referee
spots the ball", aimed at something safety-orange against a dark track instead of a brown
ball on grass. Worth remembering that the ball was measured to be one of the *least*
conspicuous objects in the frame; this is close to the most.

**First measurement, free, no API spend** (`scratchpad/orange.js`, 45 s of live football at
1 fps, 1280×720 native, connected-component search for red≫green≫blue):

- The marker is **plainly visible to the eye** — full-frame (710, 270) at 1h40m is a clean
  example, with a second orange marker near (955, 300).
- Automatically, it is **found in 33 of 45 frames**, missing in the rest to occlusion by
  players and the crowd.
- It is **small**: blobs of 12–74 px, 2–14 px wide. A persistent one sits at x≈618 y≈278
  for twenty seconds, another at x≈371 y≈322, and several more come and go.
- **The several orange things are not decoys — they are the chain crew**, which the owner
  pointed out at once ("those are people holding the sticks"). There are three: the two
  chain poles and the down marker, all orange-topped, all held by people standing on one
  sideline. The first write-up of this measurement called them noise; that was wrong, and
  it makes the lead stronger rather than weaker.
- So "the biggest orange blob" is **not** a tracker — its x jumps 1037 → 993 → 365 → 618 as
  the title switches between the three sticks. But three orange marks in a row at much the
  same height along one touchline is a far more distinctive signature than any one of them,
  and it comes with **a free scale reference: the two chain poles are exactly ten yards
  apart.** Pick the sticks out as a group, and the down marker is the one that moves every
  play while the chain stays put until a first down.

**Not yet shipped, and not yet worth believing.** This is one 45 s window on one film. What
it would take next: track a single blob through dropouts, check its x genuinely steps between
plays and holds still during them, and — the real test — see whether it survives a film where
the camera is tighter or the far sideline is out of shot. Do that before any of it reaches
`detect()`.

## What the other programs do, and why none of it transfers

Five primary sources were read in full. The short answer is that **nobody solves this
problem from arbitrary film.** Everyone either reads a clock, pays a person, or changes
the camera.

- **Xie, Chang, Divakaran & Sun, ICASSP 2002** (*Structure Analysis of Soccer Video with
  Hidden Markov Models*) is the foundational play/break paper and the closest match to
  this project. Two features: **dominant colour ratio** (what share of the frame is grass)
  and motion intensity. Sampled uniformly on a 3 s window stepping 1 s — explicitly *not*
  at shot boundaries, because "shot detectors tend to give lots of false alarms due to
  unpredictable camera motion". Every feature normalised against the mean and variance of
  the whole clip. Six HMM topologies per state, trained on whole play/break chunks (short
  chunks are 2–3 % worse and over-segment), then dynamic programming over a 2×2 play/break
  transition matrix, λ = 0.25, worth +2.2 %. Result: **83.5 %** accuracy training on one
  clip and testing on three others, 62 % of boundaries within 3 s — and the failure mode is
  ours exactly: "**the algorithm suffers more from false alarms than misses**, as we have
  observed that 91 % of the play-segments are correctly classified".
- **Mahasseni, Chen, Fern & Todorovic, IAAI 2013** (*Detecting the Moment of Snap in
  Real-World Football Videos*, Oregon State, written for a company with "over 13,000 high
  school, college, and professional teams"). Read the input assumption before anything
  else: "**our input for MOS estimation will be a video of a single football play**". The
  clip is already cut; they only locate the snap inside it. They also **tried the
  stillness-then-motion rule and rejected it** — "as our results will demonstrate later,
  such an approach is not effective" — because optical flow, KLT and tangent distance all
  measure pixel displacement, which scales with zoom and viewpoint. That is the same reason
  the old "settled first" rule and the peak-motion rule died here, reached independently.
  Their padding numbers justify `PRE`: cutting at the estimated snap gives **63 % bad cuts**,
  one second earlier 11 %, two seconds earlier 8 %. Accuracy about 84 % within a second of
  the true snap, after a field-boundary stage and an optical-flow "Variable Threshold
  Image".
- **US10237512B1, Assist Film LLC** (filed 2017, granted 2019) is the commercial method:
  sample a frame a second, OCR the **play clock**, and open the window when it stops —
  in football the play clock runs *between* plays. Pad about 3 s either side. This is the
  scorebug, which is forbidden here.
- **Hudl, Veo, Pixellot, Trace** publish no method, and the pattern is the point. Hudl
  Assist is a paid service and Hudl says the basketball breakdown is done by "a team of
  professional analysts". Veo follows the ball; Pixellot runs object detection; Trace does
  not analyse the picture at all — it straps a GPS tracker to the player.
- **SoccerNet** is the modern benchmark (tight average-mAP roughly 60–76 % depending on the
  tolerance, over hundreds of hand-annotated broadcast games), and the CVPR 2024 CVsports
  transfer study *Beyond the Premier* reports that models can usually tell that an event
  happened but **tight localisation collapses on amateur footage**, with training-data
  quality the bottleneck. That is the 15-feature model's "it learned this game, not
  football", at scale.

**The grass fraction was measured here and it fails.** It is the one feature in that
literature the page did not already have, and `onField()` computes it for free — the
corner of `sat[]` divided by `PW*PH`. `scratchpad/grass.js` sampled it a second at a time
across the whole 3 h 19 m film; `grasscore.js` scored it against all 222 judged clips.

| | snaps (125) | junk (97) |
|---|---|---|
| at the snap | 224 / **448** / 716 | 0 / **418** / 717 |
| mean over the clip | 230 / **429** / 622 | 230 / **416** / 659 |
| max over the clip | 260 / **510** / 737 | 271 / **507** / 736 |
| min over the clip | 0 / **291** / 584 | 0 / **316** / 550 |

(min / median / max.) The same picture four times over, and on the min the junk is the
*higher* of the two. At a cut of 0.65× the film's median with a run of 3, the only three
clips it sets aside are three the head count already has. Chosen to be lossless on the
first half of the game it **loses 6 snaps on the second half** — the same way the peak-motion
rule and the fitted model failed.

**Two reasons, and both are permanent.** First, **this film has no production grammar.**
Only **2.9 % of its seconds** fall below half the median grass; the camera is wide and
locked on the field essentially all game. The Columbia feature works because a *television
director* cuts between wide shots, medium shots and cutaways, and a break is shot close.
A parent with a camcorder on a tripod does none of that, so there is no scale of view to
read. Expect that of every film the owner brings. Second, **the measurement inverts on the
thing that matters most**: players are not-grass, so an *empty* field scores the highest
grass in the game. #223 (2h52m), #229 (2h57m) and #102 (1h16m) — post-game and a quarter
break — sit in the top ten grassiest clips, above most real snaps. Grass fraction and the
head count point in opposite directions exactly where the head count is right.

So the whole play/break lineage rests on a feature that fixed-camera film does not carry.
That is worth knowing before reading any more of that literature.

**What the research did confirm.** Re-scored against all 125 labelled snaps rather than the
32 the rule was built on, **the head count still sets aside 27 clips, every one of them
junk, losing nothing** — and it holds from 0.60 to 0.70 on `MEN_FRAC`, so 0.65 sits in the
middle of a plateau rather than on a knife edge. Four times the labels, same answer.

**The one untried idea the literature points at is persistence, not a new feature.** What
the HMM-plus-dynamic-programming machinery buys is not rhythm — intervals between snaps
really do run 17 s to 298 s and there is nothing to fit, as measured above. It buys the
fact that once the film is in a break it tends to *stay* in a break, so a run of weak
seconds is evidence where one weak second is not. `MEN_RUN` 3 is a hand-made version of
exactly that, and it is the only thing in this file that works. The lever to try next is
applying the run idea to the features already recorded, not finding another feature.

## A vision model does it — the first thing that works inside the game

Measured 2026-10-31 against all 222 judged clips. `scratchpad/judge/judge.js` cuts the
page's own three frames per clip at 640 px, sends them to `claude-opus-5-5` and asks
whether a play from scrimmage happens. Twelve hand-made measurements failed at this; the
model does not.

| | snaps kept | junk caught | snaps lost | junk per snap lost |
|---|---|---|---|---|
| every rejected idea | — | — | — | ~3 or worse |
| head count (ships today) | 125/125 | 27/97 | **0** | lossless, halftime only |
| model, no threshold | 116/125 | **96/97** | 9 | **10.7** |
| model at confidence ≥0.90 | 125/125 | 46/97 | **0** | lossless |
| **model ≥0.90 + head count** | **125/125** | **48/97** | **0** | **lossless** |

**Half the junk in the game comes off, losing nothing** — and **21 of those 48 clips are
ones the head count can never reach**, because they are inside live football: huddles, the
teams walking up, milling about between downs. That is the leftover this file has called
unsolved since the beginning.

**The scoreboard adds nothing, which is the finding that matters most.** Two prompts were
run: one told to judge from the players and warned the overlay may be frozen or absent, one
free to read the clock. They score **identically** — 116/125 and 96/97 both ways — and
disagree on **2 of 222 clips**. So the model is reading the game, not the scorebug, and the
standing rule that the detector may never depend on an overlay is satisfied *by measurement*
rather than by instruction. Picture-only is in fact the better of the two at the safe
threshold (46 junk against 36 at ≥0.90). Use the picture prompt; `--clock` exists only to
re-run this comparison on a new film.

Why this worked where everything else failed is worth keeping: **the labels themselves were
made by a person looking at exactly these three frames**, so the task was known to be
solvable from this input before a line was written. Every failed idea was an attempt to
compress "is this football?" into a few numbers. The model does not have to.

**The nine snaps it loses are not stupid.** It reports a reason for each, and they are
mostly *"the teams walk up and set, but nothing breaks open by the last frame"* (#44, #136,
#153) — which is the three-frame window ending just before the snap. Some are probably
mislabelled here rather than missed by the model. If this is pushed further, a fourth frame
later in the clip is the obvious thing to try before anything cleverer.

**More frames do not help, and the reason rewrites the problem.** Measured 2026-11-01,
$2.54, against the same 222 labels. The shipped pass sees snap+2/+6/+10 and nothing later,
however long the clip is — and on this game **43 % of junk clips have more than 10 s that
is never looked at, against 16 % of snaps**, so the model is shown systematically less of
the junk. The obvious fix is to spread the frames: keep the two early ones and put three
more across the rest of the clip (4.6 frames a clip after short ones dedupe).
`research/judge5.js` does exactly that, with a prompt that also names the two shapes the
owner reported; every answer it got is in `research/judge-answers.json` under the
`spread5` tag, beside the `picture` and `clock` runs, so none of this needs paying for
twice.

| min confidence | 3 frames, old prompt | | 5 frames spread, new prompt | |
|---|---|---|---|---|
| | junk caught | snaps lost | junk caught | snaps lost |
| 0.80 | 73 | 2 | 65 | 2 |
| 0.90 (`AI_CONF`) | **46** | **0** | **39** | **0** |
| 0.95 | 33 | 0 | 30 | 0 |

**Worse at every threshold, and it caught exactly zero junk clips the three-frame version
missed.** It costs 70 % more and takes half a minute longer a game. Do not ship it.

**Why it loses is the useful part. The model was never failing to see the timeouts.** Read
its own reasons: **20 of the 97 junk answers already name a timeout, a penalty or officials
conferring** — *"Red team stays gathered near its sideline with a coach… which looks like a
timeout"* — and it marks them `play: false`. It is right about them. It is simply **not sure
enough**, and they sit at 0.68–0.88, just under the `AI_CONF` 0.90 bar. Spreading the frames
made it *less* sure, not more (mean confidence on junk moved **−0.068**), because a clip that
ends in dead time gives it more to hedge about; seven junk clips the three-frame version was
sure of slid under the bar. Confident timeout/penalty catches went **9 down to 5**.

**So the lever for this leftover is `AI_CONF`, not the pictures.** On the three-frame
version, which is what ships:

| `AI_CONF` | junk caught | snaps lost in 125 |
|---|---|---|
| 0.90 (today) | 46 | 0 |
| 0.85 | 63 | 2 |
| **0.80** | **73** | **2** |
| 0.75 | 84 | 3 |
| 0.70 | 93 | 5 |

0.80 strictly beats 0.85 — the same two plays, ten more junk clips — so if the bar ever
moves it moves to 0.80, never to 0.85. That is **27 more junk clips a game for 2 real plays
in 125**, and the plays are set `off`, not deleted, so "Keep all" returns them. It is the
owner's call, not a measurement's: this file's standing rule is that losing a play is worse
than keeping junk, and 0.90 is the only lossless setting. **Do not move it to 0.88** because
the table says 48 there — two clips on one film is noise, and picking a cut because it looks
good on the film you measured on is the error this file already records once.

**The prompt change was reverted unmeasured.** Naming penalties and timeouts in `AI_ASK`
was committed before any of this was measured, and the only run it ever had was the
five-frame one, where it did worse. One of its sentences — that dead time at the end of the
clip is normal — is simply false of three frames spanning ten seconds, and would make the
model hedge for nothing. `index.html` is back to the exact prompt the 125/125 + 46 figures
were measured on. If it is tried again it must be measured **at three frames**, which is
~$1.50 against the cached frames.

**What survives it, from the owner's own first full run (2026-11-01).** He cut the whole
3 h 19 m game with the pass on — 236 found, 52 set aside, **184 kept** (the measurement
above predicted 48 set aside, so the page is doing on his film what it did on the labels) —
and his verdict on the junk that was left was one sentence: *"all the clips that were bad
were walking off penalties and timeouts."* Both are the same shape and it is the shape the
prompt had no words for: **busy film with no snap in it.** An official walking the ball
back ten yards with players drifting after him, or both teams loosely spread out in the
middle of the field heading for their coaches, has men moving all over the frame across all
three shots — which is what the prompt described a play as — and nobody is tackled and
nothing piles up. This is also the one class of junk the detector *must* leave to the model:
both sit on a stopped clock (forbidden), both keep a full field of men (so the head count
is blind), and both move the picture as much as a play does (so peak motion is blind).

The obvious response — tell the prompt about them — was tried and is written up under
"More frames do not help" above. **The model already knows.** It names these clips as
timeouts and penalties in its own reasons and marks them `play: false`; it is held back by
`AI_CONF`, not by ignorance, and telling it again made it hedge rather than commit.

**Cost: $6.22 on this file's measurements in all** — $3.68 to establish the pass ($1.51 for
222 clips on the picture prompt, $1.84 for the clock comparison, $0.33 for a 40-clip
pilot), and $2.54 to rule out five spread frames. About **1.5¢ a clip**, so ~$1.50 a game
on Opus 5.5, and the Batch API would halve it. Frames and answers are cached on disk, so
re-running any of it costs nothing.

**What this does not yet prove.** One game, one camera, one night; the old regression film
is gone, so there is no second film to check it on. Everything in this file that looked
lossless on one game and failed on another failed exactly here. Before shipping it, run it
on a film with no NFHS overlay, in daylight, from a different camera — the `--clock` /
picture gap is the test to repeat, and it should stay near zero.

**It happens inside the cut, by itself, with no dialog.** `exportClips` runs the pass after
the scan and before a single clip is written — the moment it is worth something, since every
clip set aside is one never cut, written or watched. **Saving a key is the decision**; there
is no confirm, no cost prompt and no button, because being asked again on every game is
exactly what made the first version unusable ("IT SHOULD SHARPEN WITH AI AUTOMATICALLY").
No key means no pass and no dialog: the cut goes ahead as it always did. It judges only
clips it has not already seen, so a second cut of the same game goes straight through.
There was a "Sharpen with AI" button in the picker bar; it was removed, because it did
nothing the cut did not already do and it lived in `#fPickWrap`, which is hidden until a
scan has produced plays — so most of the time it could not even be clicked.

**A key that cannot work must fail loudly and early.** A wrong key or an empty account
fails every clip, and the first version counted the failures, said nothing, and cut all 236
as though the pass had simply found nothing. Now `aiJudge` marks 401/403 and credit errors
`fatal`, the pass stops on the first one (or on five straight failures), and the message
says which it was and what to check. "Nothing was set aside" and "none of it worked" must
never look the same.

**The key is step 2 of the three, in front of "Cut into clips"** — not in the picker, which
is `hidden` until a scan has produced plays and so shows nothing at all on a fresh page.
That mistake was made once here; anything the owner needs *before* he starts cannot live
inside `#fPickWrap`. The button shows its own state — `add key`, or `key ✓ …1234` with the
last four characters — because a key you cannot see is a key you cannot trust: a pop-up
that asks again every time is indistinguishable from one that never saved. If the browser
refuses to store it (a private window), the page now says so instead of silently forgetting.
Storage is **per site**, so `localhost:5004` and the published page each hold their own.

The key is his own, kept in `localStorage` under `filmCutter:aiKey`, and the call goes straight
from the page to `api.anthropic.com` — **no SDK**. Three headers do it: `x-api-key`,
`anthropic-version: 2026-10-21` and **`anthropic-dangerous-direct-browser-access: true`**,
which is the one that makes the browser call legal (it is what the TypeScript SDK's
`dangerouslyAllowBrowser` sets, and it was verified live before anything was built on it).
Vendoring the SDK was not needed and would have been a second `vendor/` problem.

The pass seeks the clip's three frames into a 640×360 canvas, sends them as JPEG, and sets
`p.off` only where the model says *not football* at `AI_CONF` or above. Seeks are serial —
one video element — while `AI_CONC` (6) requests fly at once, so the film is read once at
seek speed and the API is never the bottleneck. A second press stops it. Answers are cached
in `aiSaid` by snap second, so moving the Sensitivity slider only asks about clips that are
new, and nothing is deleted: "Keep all" brings everything back as always.

Tested in Chrome on the real film, twelve clips: **12 of 12 judgements correct, 4 set aside,
every one of them junk, no play lost.** The two it correctly called junk at 0.68 and 0.75
were kept, which is `AI_CONF` doing its job.

**Why there is no "how long is the clip" rule, although the owner suggested one.** He
guessed plays never run past 45 s, which is nearly right and worth recording properly:
measured over all 222 judged clips, snaps run **10–47 s** (median 19) and junk **2–78 s**
(median 22). So the longest real snap is 47 s and a cut at >45 s costs a play (#48). The
lossless line is **>50 s**, and on top of the AI and the head count it adds **2 clips**
(#124, #223). That is not worth a rule whose family has already failed a regression once —
`JOIN` merges a play with whatever ran into it, so long clips often have a real play inside,
and the >35 s version lost 2 of the old film's 13 hand-timed snaps. Left out deliberately.

**Clips that run into each other are one piece of film.** Real plays sit 25–40 s apart,
so a clip butting up against the one before is a single stretch of action chopped in
half — 123 of the first 340 were. `JOIN` (0 s of slack) glues them back; more slack
chains clips into 160 s monsters, so do not raise it. This took the game from 340 to
236 and the old half from 47 to 36 without losing a single hand-timed snap.

**The model's doubts are worth more than its certainties were.** `AI_CONF` 0.90 is the
lossless bar and it stays there — the owner's own words, offered the trade, were "I don't
want to lose real plays" — but everything below it was being thrown away, and that is where
the junk he complained about lives. Read the `why` strings in the cached 3-frame answers:
**20 of the 97 junk clips are named as a timeout, a penalty or an official in the model's
own words, and only 9 of those are confident enough to drop at 0.90.** The rest sit at
**0.68–0.88**. The page was paying for that judgement and discarding it.

So a clip Claude called *not football* and did not set aside now gets an **amber ring and a
`?`** in the picker (`unsure()` → `figure.doubt`), and `#fDoubtOnly` shows only those. It
is lossless by construction — nothing is dropped, the owner's eye is the threshold — and it
costs no extra API call. On the labelled game that is about fifty tiles to look through
instead of two hundred. Do not be tempted to turn the band into a second, lower threshold
that drops things: the curve is measured and in the section above (0.85 loses 2 snaps, 0.80
loses 2, 0.75 loses 3), and 0.88's extra 2 clips on one film is noise.

`aiSaid` is now **saved with the scan** (`ai:` in the per-film localStorage entry, keyed by
snap second). It was in memory only, so closing the tab threw away a judgement on every clip
in the game — about $1.50 — and the next cut paid for it again. CLAUDE.md claimed "a second
cut of the same game goes straight through"; that was only true within one page load.

**Watching beats looking, and the picker finally admits it.** The owner, sent to review 60
shaky drops: *"I can't really see the ringed ones, three stills are not enough for me."* He
is right and this file says so twice already — a still cannot tell a snap from players
standing about, and three frames still left 14 of 236 unresolved when the clips were
labelled by hand. More frames was never the answer; **motion** is. `#fRev` plays each clip
at full speed on repeat with one button each way (keep / drop, or `K` / `D`, `←` `→`, `Esc`),
walking the set the picker is currently showing — the ringed ones with the filter on, the
whole game with it off.

It has **its own `<video>` on the same object URL**, deliberately. `fv` is seeked by the
scan, by `fillThumbs` and by `aiPass`, and every contention bug in this file came from
sharing it; a second element costs nothing and cannot collide. The clip repeats because
`timeupdate` seeks back to `p.s` on reaching `p.e` — without that it runs on into the next
play and he is judging the wrong football.

The owner still gets the last word on what is left. After the finder runs, `#fPick` shows
**three frames across each play, cycling** — at `PRE + SHOTS` (2, 6, 10 s), the same set
the labelling used — and clicking a tile drops it. It was one still per play until
2026-10-31, and **one frame is not enough to judge by**: see "What is left over, labelled
properly", where the owner said he couldn't tell from thumbnails and relabelling all 236
clips three frames at a time proved him right. Players standing about read as a play in a
still; what separates a snap from a huddle is whether anything then happens.

Each tile is a `.shot` div holding three images, the first in flow (it gives the tile its
height) and the others absolute on top at `opacity:0`. They cycle on **one shared CSS
animation** (`pickflip`, 2.1 s) with the delay offset a third per slot — `0s`, `-1.4s`,
`-0.7s` — so there is no timer in JS and nothing to keep in step across 236 tiles. The
`cyc` class only goes on once all three have arrived, so a half-filled tile sits on its
first frame instead of flashing blanks; `animation:none` under `figure.off` stops a
dropped tile so the existing dimming shows. The third frame is clamped to the clip's end,
so a short clip repeats rather than showing film belonging to the next play.
Fetching triples: **about a minute for a whole game's 236 plays** (708 seeks, measured),
against twenty seconds before. The seeks go in play order, all three frames of a tile
together, which keeps them a few seconds apart instead of sweeping the film three times —
and a tile becomes useful as soon as its own set is complete.
Dropped plays keep a `p.off` flag: they stay in the list and in storage (nothing is
lost, "Keep all" puts them back) but `kept()` skips them, so they are left out of the
clips, the CSV, the Mac script and the numbering, and the Cut button counts what is
left. Thumbnails are fetched by seeking and cached **by second** in `thumbs`, not by
play, so a move of the Sensitivity slider only fetches the frames that are new and two
clips wanting the same second share one. They are **not** persisted — on a reload the
grid draws placeholders and fills them again. `thumbRun` cancels a fill when a scan takes
the video over.

The page is two steps (Choose game video, **Cut into clips**) plus the picker, plus a
closed `<details id="fMore">` holding the review tools: Find plays, Sensitivity, the video,
timeline, play list with calls, CSV and Mac script. The owner wants the two-step flow
up front; keep the extras folded away. Under step 2, `#fNum` / `#fStart` choose clip
names (`clipName`): `play-NNN` counting from the start number, or unnumbered
`play-at-0h12m05s`; saved in localStorage under `filmCutter:names`.

**Cut into clips** (`exportClips`) runs ffmpeg.wasm from `vendor/` (see
`vendor/README.md`): the game `File` is mounted with WORKERFS so ffmpeg reads slices on
demand (verified on a 2.8 GB mp4, cutting past the 2 GB mark), and each play is a
stream copy (`-ss` before `-i`, `-c copy`, `-avoid_negative_ts make_zero`), so a clip
starts on the keyframe at or before its start.

**One ffmpeg instance cannot cut a whole game.** Its wasm heap only ever grows, and on the
3 h 19 m game it died at **clip 120** with `RuntimeError: memory access out of bounds`.
Deleting each output with `deleteFile` — which the code already did — does not help, because
the leak is inside the module, not its file system. The cure is a new instance: one is
started every `FF_RECYCLE` (40) clips, and again on the spot if a cut throws, retrying that
clip once before giving up. Reloading the core is cheap (the browser has it cached) and the
WORKERFS mount is only a handle on the `File`. Measured after the fix: **110 clips cut in
one run, 0 emergency restarts, no short or empty files, 1733 MB out** — two scheduled
recycles crossed without a mark. Do not raise `FF_RECYCLE` to save the restarts; the whole
point is that no instance gets near the ceiling. Clips keep the source container and drop audio (`-an`; the owner doesn't want it). Output
goes to a `showDirectoryPicker` folder where it exists, else one download per clip. On an
unscanned film it asks for the folder first (needs the tap), then awaits `scan()` (which
resolves true when the film is fully scanned), then exports: one tap per game.
It is vendored, not CDN-loaded, because `FFmpeg` starts a module worker from its own
URL and browsers refuse a cross-origin worker. Needs http(s), not `file://`. To test
the folder path headlessly, stub `showDirectoryPicker` with `navigator.storage.getDirectory()`.

"Mac clip script" writes a bash script of ffmpeg cuts (re-encoded so starts are
frame-accurate) plus a concat into one condensed game.

## Testing

Headless Chromium (Playwright, `/opt/pw-browsers/chromium`) has no H.264, so test
with a synthetic WebM: static noisy frames for dead time, `testsrc2` for plays, joined
with ffmpeg's concat demuxer. To test diagrams, serve a folder holding both
`FormationDrawer/` and `FilmCutter/` over http, not `file://`.

To test on **real film** instead, drive the user's own Chrome (it has H.264):
`playwright-core` with `executablePath` set to Google Chrome, `setInputFiles` on
`#fFile` with the .mp4 and `page.evaluate(() => scan())`. A 28-minute film takes a few
minutes, and dumping `motion`/`red`/`lum` out of the page afterwards lets every later
try run in seconds: lift `detect()` straight out of `index.html` with `new Function`
and feed it those arrays, so it is the real code being tested, not a copy.
**Tune on samples the browser took, not on ffmpeg frames.** ffmpeg
(`fps=1,scale=96:54:flags=area`, plus the top-right quarter at 48×27 for redness) is
fine for a first look and is far faster, but its box filter is cleaner than canvas:
thresholds set on it did not hold in the page.
