# Music of the spheres

Turn real galaxies and real planetary systems into music. A fork of
[Protein fold music](https://github.com/michaelsedbon/protein-fold-music): the
synth, score, looping, MIDI, Ableton link and design are the same, and what
feeds them has changed from proteins to the universe.

## Run it

Open `index.html` in Chrome, Edge or Firefox. Double-clicking works; nothing is
installed. For Ableton Live, follow [SETUP.md](SETUP.md).

**Galaxies / Planets**, top right, switches worlds. Each remembers where you were.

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

## Files

| Path | What it is |
|---|---|
| `index.html` | The page and the shared engine: synth, MIDI, Ableton, score, looping |
| `universe.js` | Everything about galaxies and planets |
| `data/` | The catalogues, and [their licences](data/LICENSE.md) |
| `tools/build_universe.py` | Rebuilds `data/` from the latest catalogues |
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
