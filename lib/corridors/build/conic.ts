/**
 * The ellipsoidal Equidistant Conic projection (Snyder, "Map Projections: A
 * Working Manual", USGS Professional Paper 1395, 1987, pp. 111-115), with the
 * parameters of ESRI's "USA Contiguous Equidistant Conic" (ESRI:102005): GRS 1980
 * ellipsoid, central meridian 96° W, standard parallels 33° N and 45° N, origin
 * 39° N, metres. The federal freight corridor files are stored in it.
 */

export interface ConicParams {
  /** Semi-major axis in metres. */
  a: number;
  /** Inverse flattening. */
  inverseFlattening: number;
  centralMeridian: number;
  standardParallel1: number;
  standardParallel2: number;
  latitudeOfOrigin: number;
}

export const USA_CONTIGUOUS_EQUIDISTANT_CONIC: ConicParams = {
  a: 6378137,
  inverseFlattening: 298.257222101,
  centralMeridian: -96,
  standardParallel1: 33,
  standardParallel2: 45,
  latitudeOfOrigin: 39,
};

const RAD = Math.PI / 180;

export function equidistantConic(params: ConicParams = USA_CONTIGUOUS_EQUIDISTANT_CONIC) {
  const { a } = params;
  const f = 1 / params.inverseFlattening;
  const e2 = 2 * f - f * f;
  const e4 = e2 * e2;
  const e6 = e4 * e2;
  const lambda0 = params.centralMeridian * RAD;

  // Meridian distance from the equator (Snyder eq. 3-21).
  const c0 = 1 - e2 / 4 - (3 * e4) / 64 - (5 * e6) / 256;
  const c2 = (3 * e2) / 8 + (3 * e4) / 32 + (45 * e6) / 1024;
  const c4 = (15 * e4) / 256 + (45 * e6) / 1024;
  const c6 = (35 * e6) / 3072;
  const meridian = (phi: number) =>
    a * (c0 * phi - c2 * Math.sin(2 * phi) + c4 * Math.sin(4 * phi) - c6 * Math.sin(6 * phi));
  // Snyder eq. 14-15.
  const m = (phi: number) => Math.cos(phi) / Math.sqrt(1 - e2 * Math.sin(phi) ** 2);

  const phi1 = params.standardParallel1 * RAD;
  const phi2 = params.standardParallel2 * RAD;
  const m1 = m(phi1);
  const m2 = m(phi2);
  const M1 = meridian(phi1);
  const M2 = meridian(phi2);
  const n = (a * (m1 - m2)) / (M2 - M1);
  const G = m1 / n + M1 / a;
  const rho0 = a * G - meridian(params.latitudeOfOrigin * RAD);

  // Footpoint latitude series (Snyder eq. 3-24, 3-26).
  const root = Math.sqrt(1 - e2);
  const e1 = (1 - root) / (1 + root);
  const d2 = (3 * e1) / 2 - (27 * e1 ** 3) / 32;
  const d4 = (21 * e1 ** 2) / 16 - (55 * e1 ** 4) / 32;
  const d6 = (151 * e1 ** 3) / 96;
  const d8 = (1097 * e1 ** 4) / 512;

  return {
    /** Longitude and latitude in degrees to x and y in metres. */
    forward(lng: number, lat: number): [number, number] {
      const rho = a * G - meridian(lat * RAD);
      const theta = n * (lng * RAD - lambda0);
      return [rho * Math.sin(theta), rho0 - rho * Math.cos(theta)];
    },
    /** x and y in metres to longitude and latitude in degrees. */
    inverse(x: number, y: number): [number, number] {
      const dy = rho0 - y;
      const rho = Math.sign(n) * Math.hypot(x, dy);
      const M = a * G - rho;
      const mu = M / (a * c0);
      const phi =
        mu + d2 * Math.sin(2 * mu) + d4 * Math.sin(4 * mu) + d6 * Math.sin(6 * mu) + d8 * Math.sin(8 * mu);
      const theta = n > 0 ? Math.atan2(x, dy) : Math.atan2(-x, -dy);
      return [(lambda0 + theta / n) / RAD, phi / RAD];
    },
  };
}
