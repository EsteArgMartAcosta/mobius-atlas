/**
 * Mathematical core for the Möbius Registration atlas.
 *
 * All vectors are ordinary [x,y,z] arrays. Points supplied to the spherical
 * operations must lie on the unit sphere. Angles are in radians. Functions do
 * not mutate their arguments. Mesh faces may be nested index triples or a flat
 * array of consecutive triples. No browser or third-party dependencies.
 *
 * Centering uses the normalized mass measure, so its moment and energy do not
 * change under a uniform rescaling of all weights. The factor two in the
 * centering Jacobian belongs to the paper's particular parameter eta_c.
 */

const EPS = 1e-14;
const PI = Math.PI;

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const norm = (a) => Math.hypot(a[0], a[1], a[2]);

/** Normalize a vector. A zero or nonfinite vector returns a copy of fallback. */
export function normalize(a, fallback = [0, 0, 1]) {
  const length = norm(a);
  if (!(length > EPS) || !Number.isFinite(length)) return fallback.slice();
  return scale(a, 1 / length);
}

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const finiteVector = (v) => v && v.length === 3 && v.every(Number.isFinite);
const clonePoints = (points) => points.map((p) => p.slice());

/** Exact formula of Baden, Crane and Kazhdan, §3.2; |p|=1 and |c|<1. */
export function eta(p, c) {
  if (!finiteVector(p) || !finiteVector(c)) {
    throw new TypeError('eta expects finite three-dimensional vectors.');
  }
  const c2 = dot(c, c);
  if (!(c2 < 1)) throw new RangeError('The Möbius center must satisfy |c| < 1.');
  const q = add(p, c);
  const denominator = dot(q, q);
  if (!(denominator > 0)) throw new RangeError('The Möbius map is undefined here.');
  return add(scale(q, (1 - c2) / denominator), c);
}

/** Infinitesimal length scaling of eta_c at a unit-sphere point p. */
export function localLengthScale(p, c) {
  const c2 = dot(c, c);
  if (!(c2 < 1)) throw new RangeError('The Möbius center must satisfy |c| < 1.');
  const q = add(p, c);
  return (1 - c2) / dot(q, q);
}

/** Area Jacobian of eta_c, equal to the square of localLengthScale. */
export function localAreaScale(p, c) {
  return localLengthScale(p, c) ** 2;
}

/** Rodrigues rotation. axis is 'x', 'y', 'z', or a nonzero vector. */
export function rotate(p, axis, angle) {
  const axes = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
  const rawAxis = typeof axis === 'string' ? axes[axis.toLowerCase()] : axis;
  if (!finiteVector(p) || !finiteVector(rawAxis) || !Number.isFinite(angle)) {
    throw new TypeError('rotate expects a point, an axis, and a finite angle.');
  }
  if (norm(rawAxis) < EPS) return p.slice();
  const a = normalize(rawAxis);
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  return add(add(scale(p, cosine), scale(cross(a, p), sine)),
    scale(a, dot(a, p) * (1 - cosine)));
}

/** Deterministic, approximately equal-area unit-sphere samples. */
export function fibonacciSphere(n = 256) {
  n = Math.max(0, Math.floor(Number(n) || 0));
  const goldenAngle = PI * (3 - Math.sqrt(5));
  return Array.from({ length: n }, (_, i) => {
    const z = 1 - (2 * i + 1) / n;
    const radius = Math.sqrt(Math.max(0, 1 - z * z));
    const angle = i * goldenAngle;
    return [radius * Math.cos(angle), radius * Math.sin(angle), z];
  });
}

function normalizedWeights(points, weights) {
  if (weights != null && weights.length !== points.length) {
    throw new RangeError('There must be one weight per point.');
  }
  const values = points.map((_, i) => weights == null ? 1 : Number(weights[i]));
  if (values.some((w) => !Number.isFinite(w) || w < 0)) {
    throw new RangeError('Mass weights must be finite and nonnegative.');
  }
  const total = values.reduce((sum, w) => sum + w, 0);
  if (!points.length) return [];
  if (!(total > 0) || !Number.isFinite(total)) {
    throw new RangeError('The total mass must be finite and strictly positive.');
  }
  return values.map((w) => w / total);
}

function momentWithWeights(points, weights) {
  const result = [0, 0, 0];
  for (let i = 0; i < points.length; i++) {
    for (let j = 0; j < 3; j++) result[j] += weights[i] * points[i][j];
  }
  return result;
}

/** First moment divided by total mass. Default weights are all one. */
export function weightedMoment(points, weights) {
  return momentWithWeights(points, normalizedWeights(points, weights));
}

/** 2 sum_i normalizedWeight_i (I-p_i p_i^T), a nested row-major 3x3 matrix. */
export function momentJacobian(points, weights) {
  const normalized = normalizedWeights(points, weights);
  const J = Array.from({ length: 3 }, () => [0, 0, 0]);
  for (let k = 0; k < points.length; k++) {
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        J[i][j] += 2 * normalized[k] * ((i === j ? 1 : 0) - points[k][i] * points[k][j]);
      }
    }
  }
  return J;
}

function solveLinear(matrix, rightHandSide) {
  const n = rightHandSide.length;
  const A = matrix.map((row, i) => [...row, rightHandSide[i]]);
  let maxEntry = 0;
  for (const row of matrix) for (const x of row) maxEntry = Math.max(maxEntry, Math.abs(x));
  if (!Number.isFinite(maxEntry) || maxEntry === 0) return null;
  const tolerance = Math.max(Number.MIN_VALUE, maxEntry * 1e-12);
  for (let column = 0; column < n; column++) {
    let pivot = column;
    for (let row = column + 1; row < n; row++) {
      if (Math.abs(A[row][column]) > Math.abs(A[pivot][column])) pivot = row;
    }
    if (!(Math.abs(A[pivot][column]) > tolerance)) return null;
    [A[column], A[pivot]] = [A[pivot], A[column]];
    for (let row = column + 1; row < n; row++) {
      const factor = A[row][column] / A[column][column];
      A[row][column] = 0;
      for (let j = column + 1; j <= n; j++) A[row][j] -= factor * A[column][j];
    }
  }
  const x = Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let value = A[i][n];
    for (let j = i + 1; j < n; j++) value -= A[i][j] * x[j];
    x[i] = value / A[i][i];
    if (!Number.isFinite(x[i])) return null;
  }
  return x;
}

/**
 * Solve Ax=b by partial pivoting. A is nested 3x3 or flat row-major length 9.
 * Returns null for a numerically singular system; never mutates A or b.
 */
export function solve3(A, b) {
  const matrix = typeof A[0] === 'number'
    ? [Array.from(A).slice(0, 3), Array.from(A).slice(3, 6), Array.from(A).slice(6, 9)]
    : A.map((row) => Array.from(row));
  if (matrix.length !== 3 || matrix.some((row) => row.length !== 3) || b.length !== 3) {
    throw new RangeError('solve3 expects a 3x3 matrix and a three-vector.');
  }
  return solveLinear(matrix, Array.from(b));
}

/**
 * One safeguarded Gauss–Newton centering update for weighted sphere points.
 * Backtracking enforces |center|<1 and an Armijo decrease of |mu|^2/2.
 * A rejected or already-converged step leaves the points unchanged.
 * center is the APPLIED center alpha*rawCenter; alpha is the step fraction.
 */
export function centerStep(points, weights) {
  const normalized = normalizedWeights(points, weights);
  const muBefore = momentWithWeights(points, normalized);
  const energyBefore = 0.5 * dot(muBefore, muBefore);
  const unchanged = {
    points: clonePoints(points), center: [0, 0, 0], rawCenter: [0, 0, 0],
    muBefore, muAfter: muBefore.slice(), energy: energyBefore, energyBefore,
    accepted: false, alpha: 0,
  };
  if (norm(muBefore) < 1e-12 || points.length < 3) return unchanged;
  const J = momentJacobian(points, normalized);
  const rawCenter = solve3(J, scale(muBefore, -1));
  if (!rawCenter) return { ...unchanged, reason: 'singular Jacobian' };
  const length = norm(rawCenter);
  let alpha = Math.min(1, 0.95 / Math.max(length, EPS));
  const expectedSlope = -dot(muBefore, muBefore);
  for (let attempt = 0; attempt < 32; attempt++) {
    const center = scale(rawCenter, alpha);
    const nextPoints = points.map((p) => eta(p, center));
    const muAfter = momentWithWeights(nextPoints, normalized);
    const energy = 0.5 * dot(muAfter, muAfter);
    if (Number.isFinite(energy) && energy <= energyBefore + 1e-4 * alpha * expectedSlope) {
      return {
        points: nextPoints, center, rawCenter, muBefore, muAfter,
        energy, energyBefore, accepted: true, alpha,
      };
    }
    alpha *= 0.5;
  }
  return { ...unchanged, rawCenter, reason: 'line search found no decrease' };
}

/**
 * Array of centering frames, including frame zero. frame.step is an integer;
 * frame.center is the applied Möbius center for that iteration. This is a
 * numerical sequence, not a guarantee for arbitrary atomic mass distributions.
 */
export function centerSequence(points, weights, maxIterations = 30) {
  let current = clonePoints(points);
  const firstMoment = weightedMoment(current, weights);
  const frames = [{
    points: current, mu: firstMoment, energy: 0.5 * dot(firstMoment, firstMoment),
    step: 0, center: [0, 0, 0], alpha: 0,
  }];
  for (let iteration = 1; iteration <= maxIterations; iteration++) {
    if (norm(frames.at(-1).mu) < 1e-10) break;
    const result = centerStep(current, weights);
    if (!result.accepted) break;
    current = result.points;
    frames.push({
      points: current, mu: result.muAfter, energy: result.energy,
      step: iteration, center: result.center, alpha: result.alpha,
    });
  }
  return frames;
}

export const HARMONIC_MODES = Object.freeze({
  0: Object.freeze(['constant']),
  1: Object.freeze(['x', 'y', 'z']),
  2: Object.freeze(['xy', 'yz', 'z2', 'xz', 'x2y2']),
  3: Object.freeze(['y3', 'xyz', 'yz2', 'z3', 'xz2', 'zx2y2', 'x3']),
});

export function harmonicModes(degree) {
  if (!HARMONIC_MODES[degree]) throw new RangeError('Supported degrees are 0, 1, 2, 3.');
  return HARMONIC_MODES[degree].slice();
}

function modeIndex(degree, mode) {
  const modes = HARMONIC_MODES[degree];
  if (!modes) throw new RangeError('Supported harmonic degrees are 0 through 3.');
  if (mode == null) return 0;
  const index = typeof mode === 'number' ? mode : modes.indexOf(mode);
  if (!Number.isInteger(index) || index < 0 || index >= modes.length) {
    throw new RangeError(`Unknown degree-${degree} harmonic mode: ${mode}`);
  }
  return index;
}

/** Real orthonormal spherical harmonics, represented by homogeneous polynomials. */
function harmonicPolynomial(p, degree, mode) {
  const [x, y, z] = p;
  const r2 = x * x + y * y + z * z;
  const i = modeIndex(degree, mode);
  if (degree === 0) return [1 / Math.sqrt(4 * PI), [0, 0, 0]];
  if (degree === 1) {
    const coefficient = Math.sqrt(3 / (4 * PI));
    const gradient = [0, 0, 0];
    gradient[i] = coefficient;
    return [coefficient * p[i], gradient];
  }
  if (degree === 2) {
    const a = Math.sqrt(15 / (4 * PI));
    const b = Math.sqrt(5 / (16 * PI));
    const d = Math.sqrt(15 / (16 * PI));
    if (i === 0) return [a * x * y, [a * y, a * x, 0]];
    if (i === 1) return [a * y * z, [0, a * z, a * y]];
    if (i === 2) return [b * (2 * z * z - x * x - y * y), [-2 * b * x, -2 * b * y, 4 * b * z]];
    if (i === 3) return [a * x * z, [a * z, 0, a * x]];
    return [d * (x * x - y * y), [2 * d * x, -2 * d * y, 0]];
  }
  const a = Math.sqrt(35 / (32 * PI));
  const b = Math.sqrt(105 / (4 * PI));
  const d = Math.sqrt(21 / (32 * PI));
  const e = Math.sqrt(7 / (16 * PI));
  const f = Math.sqrt(105 / (16 * PI));
  if (i === 0) return [a * y * (3 * x * x - y * y), [6 * a * x * y, 3 * a * (x * x - y * y), 0]];
  if (i === 1) return [b * x * y * z, [b * y * z, b * x * z, b * x * y]];
  if (i === 2) return [d * y * (5 * z * z - r2), [-2 * d * x * y, d * (4 * z * z - x * x - 3 * y * y), 8 * d * y * z]];
  if (i === 3) return [e * z * (5 * z * z - 3 * r2), [-6 * e * x * z, -6 * e * y * z, e * (6 * z * z - 3 * x * x - 3 * y * y)]];
  if (i === 4) return [d * x * (5 * z * z - r2), [d * (4 * z * z - 3 * x * x - y * y), -2 * d * x * y, 8 * d * x * z]];
  if (i === 5) return [f * z * (x * x - y * y), [2 * f * x * z, -2 * f * y * z, f * (x * x - y * y)]];
  return [a * x * (x * x - 3 * y * y), [3 * a * (x * x - y * y), -6 * a * x * y, 0]];
}

/** L²(S²,dA)-orthonormal real harmonic. mode is a listed name or zero-based index. */
export function harmonic(p, degree = 1, mode = 0) {
  return harmonicPolynomial(p, degree, mode)[0];
}

/** Tangent gradient of harmonic on the unit sphere (not an ambient gradient). */
export function harmonicGradient(p, degree = 1, mode = 0) {
  const ambient = harmonicPolynomial(p, degree, mode)[1];
  return sub(ambient, scale(p, dot(ambient, p)));
}

function harmonicBasis(maxDegree) {
  const basis = [];
  for (let degree = 1; degree <= maxDegree; degree++) {
    for (const mode of harmonicModes(degree)) basis.push({ degree, mode });
  }
  return basis;
}

function momentCoefficients(points, normalized, basis) {
  return basis.map(({ degree, mode }) => points.reduce(
    (sum, p, i) => sum + normalized[i] * harmonic(p, degree, mode), 0));
}

export function harmonicResiduals(points, weights, maxDegree = 3) {
  const normalized = normalizedWeights(points, weights);
  const residuals = {};
  for (let degree = 1; degree <= maxDegree; degree++) {
    const moments = harmonicModes(degree).map((mode) => points.reduce(
      (sum, p, i) => sum + normalized[i] * harmonic(p, degree, mode), 0));
    residuals[degree] = Math.hypot(...moments);
  }
  return residuals;
}

function tangentExp(p, velocity, time) {
  const speed = norm(velocity);
  if (speed < EPS) return p.slice();
  const angle = time * speed;
  // Normalization only removes floating-point drift; the formula is Exp_p(t v).
  return normalize(add(scale(p, Math.cos(angle)), scale(velocity, Math.sin(angle) / speed)));
}

/**
 * Safeguarded numerical gradient advection for all harmonic degrees 1..degree.
 * Solves H b=-m with H_ij=E[<grad e_i,grad e_j>], then takes an exponential-Euler
 * step. This finite update is NOT asserted to be an exact flow/diffeomorphism.
 * No point moves more than 0.25 radians in one trial, and backtracking decreases
 * the selected moment energy. muBefore/muAfter here have degree*(degree+2) entries.
 */
export function generalizedStep(points, weights, degree = 2, step = 0.12) {
  if (![1, 2, 3].includes(degree)) throw new RangeError('Generalized degree must be 1, 2, or 3.');
  const normalized = normalizedWeights(points, weights);
  const basis = harmonicBasis(degree);
  const k = basis.length;
  const muBefore = momentCoefficients(points, normalized, basis);
  const energyBefore = 0.5 * muBefore.reduce((sum, x) => sum + x * x, 0);
  const residualsBefore = harmonicResiduals(points, normalized);
  const unchanged = {
    points: clonePoints(points), muBefore, muAfter: muBefore.slice(),
    momentsBefore: muBefore, moments: muBefore.slice(), energy: energyBefore,
    energyBefore, accepted: false, alpha: 0, degree, basis,
    residualsBefore, residuals: { ...residualsBefore }, coefficients: Array(k).fill(0),
  };
  if (!(step > 0) || energyBefore < 1e-24 || !points.length) return unchanged;
  const gradients = points.map((p) => basis.map(({ degree: l, mode }) => harmonicGradient(p, l, mode)));
  const H = Array.from({ length: k }, () => Array(k).fill(0));
  for (let n = 0; n < points.length; n++) {
    for (let i = 0; i < k; i++) {
      for (let j = 0; j <= i; j++) H[i][j] += normalized[n] * dot(gradients[n][i], gradients[n][j]);
    }
  }
  for (let i = 0; i < k; i++) for (let j = 0; j < i; j++) H[j][i] = H[i][j];
  const averageDiagonal = H.reduce((sum, row, i) => sum + row[i], 0) / k;
  const regularization = Math.max(1e-12, averageDiagonal * 1e-9);
  const regularized = H.map((row, i) => row.map((value, j) => value + (i === j ? regularization : 0)));
  let coefficients = solveLinear(regularized, muBefore.map((x) => -x));
  if (!coefficients) coefficients = muBefore.map((x) => -x);
  const velocities = gradients.map((gradient) => gradient.reduce(
    (v, g, i) => add(v, scale(g, coefficients[i])), [0, 0, 0]));
  const maxSpeed = velocities.reduce((maximum, v) => Math.max(maximum, norm(v)), 0);
  let slope = 0;
  for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) slope += muBefore[i] * H[i][j] * coefficients[j];
  if (!(slope < 0) || !(maxSpeed > 0)) return unchanged;
  let alpha = Math.min(Number(step), 0.25 / maxSpeed);
  for (let attempt = 0; attempt < 24; attempt++) {
    const nextPoints = points.map((p, i) => tangentExp(p, velocities[i], alpha));
    const muAfter = momentCoefficients(nextPoints, normalized, basis);
    const energy = 0.5 * muAfter.reduce((sum, x) => sum + x * x, 0);
    if (Number.isFinite(energy) && energy <= energyBefore + 1e-4 * alpha * slope) {
      return {
        points: nextPoints, muBefore, muAfter, momentsBefore: muBefore, moments: muAfter,
        energy, energyBefore, accepted: true, alpha, degree, basis, coefficients,
        residualsBefore, residuals: harmonicResiduals(nextPoints, normalized),
        regularization, maxAngularStep: alpha * maxSpeed,
      };
    }
    alpha *= 0.5;
  }
  return { ...unchanged, coefficients, reason: 'line search found no decrease' };
}

function faceTriples(faces) {
  if (!faces.length) return [];
  if (typeof faces[0] !== 'number') return faces;
  const result = [];
  for (let i = 0; i + 2 < faces.length; i += 3) result.push([faces[i], faces[i + 1], faces[i + 2]]);
  return result;
}

function fieldDifference(a, b) {
  if (typeof a === 'number' && typeof b === 'number') return [a - b];
  if (a.length !== b.length) throw new RangeError('Field dimensions must match.');
  return Array.from(a, (value, i) => value - b[i]);
}

const fieldDot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);

/**
 * Exact P1 finite-element squared H1 error on the supplied triangle domain.
 * reference and predicted are nodal scalar or vector fields; vertices describe
 * the DOMAIN geometry, not the image. Integrates consistent mass, not lumped
 * mass, and piecewise-constant tangential derivatives. No factor 1/2 is used.
 * total = l2Squared + seminormSquared. Normalized values divide by domain area.
 */
export function energyH1(reference, predicted, vertices, faces) {
  if (reference.length !== vertices.length || predicted.length !== vertices.length) {
    throw new RangeError('H1 fields need one value for each domain vertex.');
  }
  const errors = predicted.map((value, i) => fieldDifference(value, reference[i]));
  let l2Squared = 0;
  let seminormSquared = 0;
  let area = 0;
  let validFaces = 0;
  let skippedFaces = 0;
  for (const [i, j, k] of faceTriples(faces)) {
    const p = [vertices[i], vertices[j], vertices[k]];
    const normalVector = cross(sub(p[1], p[0]), sub(p[2], p[0]));
    const doubleArea = norm(normalVector);
    if (!(doubleArea > EPS)) { skippedFaces++; continue; }
    const triangleArea = doubleArea / 2;
    const n = scale(normalVector, 1 / doubleArea);
    const gradients = [
      scale(cross(n, sub(p[2], p[1])), 1 / doubleArea),
      scale(cross(n, sub(p[0], p[2])), 1 / doubleArea),
      scale(cross(n, sub(p[1], p[0])), 1 / doubleArea),
    ];
    const e = [errors[i], errors[j], errors[k]];
    let massTerm = 0;
    let stiffnessTerm = 0;
    for (let a = 0; a < 3; a++) {
      for (let b = 0; b < 3; b++) {
        const inner = fieldDot(e[a], e[b]);
        massTerm += (a === b ? 2 : 1) * inner;
        stiffnessTerm += dot(gradients[a], gradients[b]) * inner;
      }
    }
    l2Squared += triangleArea * massTerm / 12;
    seminormSquared += triangleArea * Math.max(0, stiffnessTerm);
    area += triangleArea;
    validFaces++;
  }
  l2Squared = Math.max(0, l2Squared);
  const total = l2Squared + seminormSquared;
  return {
    total, energy: total, h1Squared: total, h1: Math.sqrt(total),
    l2Squared, seminormSquared, h1SeminormSquared: seminormSquared,
    area, normalizedH1Squared: area ? total / area : 0,
    rmsL2: area ? Math.sqrt(l2Squared / area) : 0,
    rmsGradient: area ? Math.sqrt(seminormSquared / area) : 0,
    validFaces, skippedFaces, method: 'exact piecewise-linear triangle FEM',
  };
}

function triangleAngles(p) {
  return p.map((v, i) => {
    const a = sub(p[(i + 1) % 3], v);
    const b = sub(p[(i + 2) % 3], v);
    const denominator = norm(a) * norm(b);
    return denominator > EPS ? Math.acos(clamp(dot(a, b) / denominator, -1, 1)) : 0;
  });
}

/**
 * Distortion of the affine map between corresponding 3D mesh triangles.
 * Singular values come from the 3x2 derivative in an orthonormal reference
 * tangent basis. Area and angle statistics are weighted by REFERENCE area.
 * areaLogRMS measures log(areaRatio/meanAreaRatio), i.e. scale-free variation.
 * absoluteAreaLogRMS includes uniform area scaling. angleRMS is in radians.
 * This is a discrete triangle metric, not an exact smooth conformality test.
 */
export function meshDistortion(reference, current, faces) {
  if (reference.length !== current.length) throw new RangeError('Mesh vertex counts must match.');
  const perFace = [];
  let totalAreaReference = 0;
  let totalAreaCurrent = 0;
  let weightedAnisotropy = 0;
  let weightedAngleError2 = 0;
  let maxAnisotropy = 1;
  let minAreaRatio = Infinity;
  let maxAreaRatio = 0;
  let skippedFaces = 0;
  let degenerateFaces = 0;
  for (const indices of faceTriples(faces)) {
    const p = indices.map((index) => reference[index]);
    const q = indices.map((index) => current[index]);
    const e1 = sub(p[1], p[0]);
    const e2 = sub(p[2], p[0]);
    const length = norm(e1);
    const normal = cross(e1, e2);
    const doubleArea = norm(normal);
    if (!(length > EPS) || !(doubleArea > EPS)) { skippedFaces++; continue; }
    const areaReference = doubleArea / 2;
    const axis1 = scale(e1, 1 / length);
    const axis2 = cross(scale(normal, 1 / doubleArea), axis1);
    const x2 = dot(e2, axis1);
    const y2 = dot(e2, axis2);
    const u = sub(q[1], q[0]);
    const v = sub(q[2], q[0]);
    const a = scale(u, 1 / length);
    const b = scale(sub(v, scale(a, x2)), 1 / y2);
    const aa = dot(a, a);
    const ab = dot(a, b);
    const bb = dot(b, b);
    const trace = aa + bb;
    const discriminant = Math.hypot(aa - bb, 2 * ab);
    const sigmaMax = Math.sqrt(Math.max(0, (trace + discriminant) / 2));
    // Product-of-eigenvalues evaluation is more stable for small singular values.
    const determinant = Math.max(0, aa * bb - ab * ab);
    const sigmaMin = sigmaMax > EPS ? Math.sqrt(determinant) / sigmaMax : 0;
    const anisotropy = sigmaMin > EPS ? Math.max(1, sigmaMax / sigmaMin) : Infinity;
    const areaCurrent = norm(cross(u, v)) / 2;
    const areaRatio = areaCurrent / areaReference;
    const anglesReference = triangleAngles(p);
    const anglesCurrent = triangleAngles(q);
    const angleError2 = anglesReference.reduce((sum, angle, i) => sum + (anglesCurrent[i] - angle) ** 2, 0) / 3;
    const angleError = Math.sqrt(angleError2);
    if (!(sigmaMin > EPS)) degenerateFaces++;
    perFace.push({
      indices: Array.from(indices), areaReference, areaCurrent, areaRatio,
      sigmaMin, sigmaMax, anisotropy, angleError,
    });
    totalAreaReference += areaReference;
    totalAreaCurrent += areaCurrent;
    weightedAnisotropy += areaReference * anisotropy;
    weightedAngleError2 += areaReference * angleError2;
    maxAnisotropy = Math.max(maxAnisotropy, anisotropy);
    minAreaRatio = Math.min(minAreaRatio, areaRatio);
    maxAreaRatio = Math.max(maxAreaRatio, areaRatio);
  }
  const areaRatioMean = totalAreaReference ? totalAreaCurrent / totalAreaReference : 0;
  let areaVariance = 0;
  let logAreaError = 0;
  let absoluteLogAreaError = 0;
  let logAnisotropyError = 0;
  for (const face of perFace) {
    areaVariance += face.areaReference * (face.areaRatio - areaRatioMean) ** 2;
    const ratio = Math.max(face.areaRatio, Number.MIN_VALUE);
    logAreaError += face.areaReference * Math.log(ratio / Math.max(areaRatioMean, Number.MIN_VALUE)) ** 2;
    absoluteLogAreaError += face.areaReference * Math.log(ratio) ** 2;
    logAnisotropyError += face.areaReference * Math.log(face.anisotropy) ** 2;
  }
  const divide = (value) => totalAreaReference ? value / totalAreaReference : 0;
  const angleRMS = Math.sqrt(divide(weightedAngleError2));
  return {
    meanAnisotropy: totalAreaReference ? weightedAnisotropy / totalAreaReference : 1,
    maxAnisotropy, rmsLogAnisotropy: Math.sqrt(divide(logAnisotropyError)),
    angleRMS, angleRMSDegrees: angleRMS * 180 / PI,
    areaRatioMean, meanAreaRatio: areaRatioMean,
    areaRatioCV: areaRatioMean > 0 ? Math.sqrt(divide(areaVariance)) / areaRatioMean : 0,
    areaRatioMin: perFace.length ? minAreaRatio : 0, areaRatioMax: maxAreaRatio,
    areaLogRMS: Math.sqrt(divide(logAreaError)),
    absoluteAreaLogRMS: Math.sqrt(divide(absoluteLogAreaError)),
    totalAreaReference, totalAreaCurrent, perFace,
    validFaces: perFace.length, skippedFaces, degenerateFaces,
    method: 'area-weighted affine triangle singular values and angles',
  };
}
