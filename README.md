# Music of the spheres

Turn real galaxies and real planetary systems into music. A fork of
[Protein fold music](https://github.com/michaelsedbon/protein-fold-music): the
synth, score, looping, MIDI, Ableton link and design are the same, and what
feeds them has changed from proteins to the universe.

## Run it

Open `index.html` in Chrome, Edge or Firefox. Double-clicking works; nothing is
installed. For Ableton Live, follow [SETUP.md](SETUP.md). It can share one Live set with
the other apps of this family: [SEVERAL_APPS.md](SEVERAL_APPS.md).

**Galaxies / Planets**, beside the title, switches worlds. Each remembers where you were.

**Choosing what to play**

- The list at the top holds every hand-picked piece, galaxies and planets. The arrows
  step through them.
- **Surprise me** picks somewhere at random.
- Click a faint galaxy in the 3D view to travel to it.
- **Galaxy space / Planet space**: click any dot to jump there and play it. Hop to a
  similar one, jump somewhere different, go back, or let it wander by itself.
- **Library** holds over 600 pieces in 26 kinds, and finds anything else by name.

## How the idea carries over

| Protein | Galaxies | Planets |
|---|---|---|
| Residue | Galaxy | A planet crossing a marker on its orbit |
| Chain | A short path from galaxy to galaxy | Time |
| Fold and contacts | Neighbours in 3D that are far apart on the path | Planets lined up as seen from the star |
| Helix, strand | Dense knot, filament | Small planet, giant planet |
| Disorder | Lonely galaxies | Eccentric orbits |
| Amino acid scale | Size, brightness, colour, type or distance | True orbital ratios, size, mass or heat |
| Family tree | Who is closest to whom, or who is alike | Systems built alike |
| Evolve | Gravity, mergers, swaps, scattering | Migration into resonance, knocks, swaps |

Two honest differences. Galaxies have no natural order, so **their path is our
choice**: another path gives another melody over the same harmony. And nothing here
is inherited, so **the trees are not family trees**.

For planets the order, rhythm and intervals are real. One beat is one orbit of the
innermost planet. An orbit twice as long sounds an octave lower and 3:2 is a fifth,
folded into range and moved to the nearest note of the scale (Chromatic stays
closest). Planets on stretched orbits rise in pitch as they swing past their star,
the idea of Kepler's 1619 *Harmonices Mundi*. Much slower planets are also heard at
evenly spaced markers along the orbit, or they would hardly ever play.

**Markers** are where a planet plays. The main one sits on the red line, which for
transiting planets is the direction of Earth. By default a planet gets one marker,
doubled until it is heard at least once every 3.2 orbits of the fastest planet. Drag
any marker or the red line in the view, or press **Markers** to set the number,
position or silence of each planet. The planets keep their real speeds throughout.

## Alike and different

- **Differences**, in the viewer: the pinned galaxy or planet beside the one
  playing, at the same scale, with real sky photos of galaxies when you are online.
  "80% alike" means 80% of random pairs in the catalogue differ more than these two.
- **Colour → Difference from the pinned one** paints the whole view by unlikeness.
- **Galaxy space / Planet space**: every fully measured galaxy or planet, arranged
  by likeness or by real position, in five similarity groups. Click one to play its
  surroundings or its look-alikes.
- **Compare**: two pieces side by side in 3D, every member on every measured scale,
  and the second one playing along as a bell.

## Build your own star system

The **Build** tab is an editor. Add suns and planets, set mass, distance, stretch and
tilt, or drag them. Any body can also be given a free position and speed, which is how
true three-body systems are made. Place **note lines** (play when a body sweeps past)
and **note zones** (play when a body enters), for everyone or one body, following the
body's own pitch or fixed to a note. Changes are heard at once while it plays.

- **Save** keeps a system in this browser and in the Library under *Made by you*.
  *Save as a file* moves one system; *Saved > Save to a file* carries all of them.
- **Copy the loaded system**, or *Edit a copy* under the 3D view, starts from a real
  system. The original is never changed.
- Here every body pulls on every other: Newtonian point masses, Dormand-Prince 5(4)
  with adaptive steps and a relative tolerance of 1e-9. No tides, relativity or gas.
  Bodies that touch merge. With several similar masses the outcome is chaotic, so it is
  one possible future, not a forecast.
- Real systems elsewhere in the app keep their published ellipses, flat and without
  mutual pull. An orbit with no published eccentricity is drawn as a circle.

## Known three-body solutions

The **Three bodies** tab plays 109 starts for three bodies: 105 published solutions that
repeat, from Euler's lines (1767) and Lagrange's triangles (1772) through Broucke's
orbits (1975), the figure of eight and the named orbits of 2013, to the computer
catalogues of Li and Liao (2017 to 2025), and four that never repeat, for contrast.

- `tools/build_known.js` runs each repeating orbit once round in the app's own simulator
  and keeps it only if every body returns to within 0.001 of its start (in units where
  the bodies start about 1 apart; the worst one kept misses by 0.0009).
- That one turn is then repeated. Left to run, most would drift apart, in a computer and
  in space. Change any body in Build and the full simulation takes over.
- Euler's and Lagrange's are computed from their equations. Broucke's starting numbers
  were entered by hand and confirmed only by the return test, not against his paper.

## Star systems from fiction

The **Fiction** tab holds 17 systems from books, films and games: Nightfall, Helliconia,
Rocheworld, Dune, Pern, Mesklin, Trisolaris, Star Wars, Firefly, Battlestar Galactica, Star
Trek, Avatar, Counter-Earth and Kerbal Space Program. Every card separates what the source
gives from what was filled in, and links to where the numbers came from.

## How galaxies are drawn

**Survey map** follows the conventions of published maps of the local universe:
galaxies as points of light in their measured colour, larger for brighter ones;
supergalactic axes (red, green and blue for X, Y and Z), a scale bar and the
direction of Earth. The violet glow is the positions of catalogued galaxies smoothed
with a Gaussian and weighted by light. It is not measured gas or dark matter. The
strands join each galaxy to its two nearest neighbours and are a guide to the eye,
not detected filaments. **Portraits** draws each galaxy's catalogued type instead.

## Files

| Path | What it is |
|---|---|
| `index.html` | The page and the shared engine: synth, MIDI, Ableton, score, looping |
| `universe.js` | Everything about galaxies and planets |
| `editor.js` | The Build tab: gravity simulation, editor and saved systems |
| `known.js` | The Three bodies and Fiction tabs |
| `data/` | The catalogues, and [their licences](data/LICENSE.md) |
| `tools/build_universe.py` | Rebuilds the catalogues in `data/` from their sources |
| `tools/build_library.js` | Chooses the library from the catalogues, by the rules written in it |
| `tools/build_known.js` | Rebuilds `data/known.js` from the published tables, and checks each orbit |
| `tools/mac-setup.sh` | Sets up a Mac for Ableton |
| `vendor/` | three.js r128 (MIT) |

## The data and its limits

- **10,522 galaxies** from OpenNGC, 9,220 of them fully measured, plus 160 nearby
  dwarfs from the Local Volume Database. This is a catalogue of bright and nearby
  galaxies, not a complete survey, so faint ones are missing, more so with distance.
- About 150 galaxies have measured distances. The rest come from recession speed
  (70 km/s per megaparsec). Speeds inside a cluster smear it along the line of
  sight; that smear is squeezed out, so depth inside a cluster is approximate.
- **6,488 exoplanets** from the NASA Exoplanet Archive, plus the Solar System. Many
  masses, radii and temperatures are estimates. Telescopes favour large planets
  close to their star.
- Starting positions of planets come from published transits or closest approaches
  where there are any; the app says so when there are none.
- The similarity groups (k-means on four measurements) are soft divisions of a
  continuous spread, not natural kinds.
- **Let time run** starts from real data and is imagined after that.
- Planets are drawn from size and temperature. Nobody has seen their surfaces.

The VST plugin of the original is not included, because it is built around proteins.
