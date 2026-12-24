# Where the data comes from, and its terms

`galaxies.js` is adapted from **OpenNGC** by Mattia Verga
(https://github.com/mattiaverga/OpenNGC) and is therefore shared under
**CC BY-SA 4.0** (https://creativecommons.org/licenses/by-sa/4.0/). Changes:
selected galaxies only; distances, absolute brightness, physical size, dust
correction, groups and similarity coordinates were added by
`tools/build_universe.py`. OpenNGC itself draws on NED, HyperLEDA and SIMBAD.

- Nearby distances and dwarf galaxies: Local Volume Database, CC0
  (Pace 2025, *Open Journal of Astrophysics* 8, 142).
- Dust: Schlegel, Finkbeiner and Davis 1998, *ApJ* 500, 525, with the
  coefficients of Schlafly and Finkbeiner 2011.

`planets.js` combines:

- The NASA Exoplanet Archive composite table, through
  https://github.com/datasets/exoplanets. This research has made use of the NASA
  Exoplanet Archive, which is operated by the California Institute of Technology,
  under contract with the National Aeronautics and Space Administration under the
  Exoplanet Exploration Program.
- The Open Exoplanet Catalogue, MIT licence, for eccentricities, transit times
  and the Solar System (Rein 2012, arXiv:1211.7121).

Sky photos are not stored here. They are Digitized Sky Survey 2 images served
live by hips2fits, a service provided by CDS, Strasbourg
(https://alasky.cds.unistra.fr/hips-image-services/hips2fits).

`known.js` holds starting positions and speeds for a selection of published solutions of
the three-body problem, with descriptions written for this app:

- Xiaoming Li, Shijun Liao and co-authors, tables at https://github.com/sjtu-liao/three-body
  (no licence is stated there; please cite the papers): *Sci. China Phys. Mech. Astron.* 60,
  129511 (2017); *PASJ* 70, 64 (2018); *New Astronomy* 70, 22 (2019); *Sci. China Phys. Mech.
  Astron.* (2021), "One family of 13315 stable periodic orbits of non-hierarchical
  unequal-mass triple systems"; arXiv:2508.08568 (2025).
- Šuvakov and Dmitrašinović, *Phys. Rev. Lett.* 110, 114301 (2013), with the more exact
  numbers for "Yarn" printed in arXiv:1312.6796.
- Broucke 1975, Moore 1993 and Burrau 1913 for the orbits that carry their names.

The star systems from fiction belong to their authors. Only names, a few published
numbers and our own descriptions are used, and each entry links to its source.
