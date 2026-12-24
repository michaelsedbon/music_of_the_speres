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
