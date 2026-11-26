import assert from 'node:assert/strict';
import * as m from './docs/math.js';

const near = (actual, expected, tolerance = 1e-10, label = '') => {
  assert.ok(Math.abs(actual - expected) <= tolerance,
    `${label}: expected ${expected}, received ${actual}`);
};
const distance = (a, b) => m.norm(m.sub(a, b));
const sphere = m.fibonacciSphere(1800);
const center = [0.31, -0.24, 0.19];
const mapped = sphere.map((p) => m.eta(p, center));
for (let i = 0; i < sphere.length; i++) {
  near(m.norm(mapped[i]), 1, 2e-14, 'sphere preservation');
  near(distance(m.eta(mapped[i], m.scale(center, -1)), sphere[i]), 0, 2e-14, 'inverse');
}
console.log('PASS: exact Möbius sphere preservation and inverse');

// Compare a non-right angle between two genuine tangent directions.
const p = m.normalize([0.4, -0.2, 0.8]);
const u = m.normalize(m.cross(p, [0, 1, 0]));
const orthogonal = m.cross(p, u);
const v = m.add(m.scale(u, 0.4), m.scale(orthogonal, Math.sqrt(0.84)));
const h = 1e-6;
const sphereExp = (q, tangent, t) => m.add(m.scale(q, Math.cos(t)), m.scale(tangent, Math.sin(t)));
const derivative = (tangent) => m.scale(m.sub(
  m.eta(sphereExp(p, tangent, h), center),
  m.eta(sphereExp(p, tangent, -h), center)), 1 / (2 * h));
const du = derivative(u);
const dv = derivative(v);
near(m.dot(du, dv) / (m.norm(du) * m.norm(dv)), 0.4, 2e-9, 'angle preservation');
near(m.norm(du), m.localLengthScale(p, center), 2e-9, 'length scale');
console.log('PASS: nontrivial local angle preservation and analytic length scale');

const sequence = m.centerSequence(mapped, undefined, 30);
assert.ok(m.norm(sequence[0].mu) > 0.1);
assert.ok(m.norm(sequence.at(-1).mu) < 1e-10);
for (let i = 1; i < sequence.length; i++) {
  assert.ok(sequence[i].energy < sequence[i - 1].energy);
  assert.ok(m.norm(sequence[i].center) < 1);
}
console.log(`PASS: safeguarded centering, ${sequence.length - 1} iterations, residual ${m.norm(sequence.at(-1).mu).toExponential(2)}`);

const half = m.fibonacciSphere(250);
const balanced = [...half, ...half.map((x) => m.scale(x, -1))];
const unequalWeights = balanced.map((q) => 1 + 0.7 * (3 * q[2] ** 2 - 1) / 2);
near(m.norm(m.weightedMoment(balanced, unequalWeights)), 0, 1e-15, 'balanced nonuniform density');
assert.ok(Math.max(...unequalWeights) - Math.min(...unequalWeights) > 0.9);
console.log('PASS: balanced first moment does not imply uniform density');

const J = m.momentJacobian(mapped);
for (let k = 0; k < 3; k++) {
  const dc = [0, 0, 0]; dc[k] = h;
  const plus = m.weightedMoment(mapped.map((q) => m.eta(q, dc)));
  const minus = m.weightedMoment(mapped.map((q) => m.eta(q, m.scale(dc, -1))));
  const finiteDifference = m.scale(m.sub(plus, minus), 1 / (2 * h));
  for (let j = 0; j < 3; j++) near(J[j][k], finiteDifference[j], 2e-9, 'moment Jacobian');
}
console.log('PASS: factor-two moment Jacobian against finite differences');

for (let degree = 1; degree <= 3; degree++) {
  for (const mode of m.harmonicModes(degree)) {
    const gradient = m.harmonicGradient(p, degree, mode);
    near(m.dot(gradient, p), 0, 1e-13, 'tangent gradient');
    const derivative = (m.harmonic(sphereExp(p, u, h), degree, mode)
      - m.harmonic(sphereExp(p, u, -h), degree, mode)) / (2 * h);
    near(m.dot(gradient, u), derivative, 2e-9, 'harmonic directional derivative');
  }
}
const integrationPoints = m.fibonacciSphere(12000);
for (let degree = 1; degree <= 3; degree++) {
  for (const mode of m.harmonicModes(degree)) {
    const integral = 4 * Math.PI * integrationPoints.reduce(
      (sum, q) => sum + m.harmonic(q, degree, mode) ** 2, 0) / integrationPoints.length;
    near(integral, 1, 2e-5, 'harmonic normalization');
  }
}
console.log('PASS: degree 1–3 harmonic gradients and L2 normalization');

let generalizedPoints = balanced;
const initialResidual = m.harmonicResiduals(generalizedPoints, unequalWeights)[2];
let previousEnergy = Infinity;
for (let i = 0; i < 30; i++) {
  const result = m.generalizedStep(generalizedPoints, unequalWeights, 2, 0.3);
  assert.ok(result.accepted);
  assert.ok(result.energy < previousEnergy);
  assert.ok(result.maxAngularStep <= 0.250000000001);
  for (const q of result.points) near(m.norm(q), 1, 3e-14, 'generalized sphere preservation');
  previousEnergy = result.energy;
  generalizedPoints = result.points;
}
const finalResidual = m.harmonicResiduals(generalizedPoints, unequalWeights)[2];
assert.ok(finalResidual < initialResidual / 1000);
console.log(`PASS: generalized harmonic centering, quadrupole ${initialResidual.toExponential(2)} → ${finalResidual.toExponential(2)}`);

const triangle = [[0, 0, 0], [1, 0, 0], [0, 1, 0]];
const faces = [[0, 1, 2]];
const linearError = m.energyH1([0, 0, 0], [0, 1, 0], triangle, faces);
near(linearError.l2Squared, 1 / 12, 1e-14, 'consistent P1 mass');
near(linearError.seminormSquared, 1 / 2, 1e-14, 'P1 gradient integral');
near(linearError.total, 7 / 12, 1e-14, 'P1 H1 error');
const constantError = m.energyH1([0, 0, 0], [2, 2, 2], triangle, faces);
near(constantError.l2Squared, 2, 1e-14, 'constant field L2');
near(constantError.seminormSquared, 0, 1e-14, 'constant field derivative');
console.log('PASS: exact scalar P1 finite-element H1 integrals');

const octahedron = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const sphereFaces = [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]];
const rotatedSphere = octahedron.map((q) => m.rotate(q, [1, 2, 3], 0.7));
const rigidMetrics = m.meshDistortion(octahedron, rotatedSphere, sphereFaces);
near(rigidMetrics.meanAnisotropy, 1, 2e-14, 'rigid anisotropy');
near(rigidMetrics.areaRatioMean, 1, 2e-14, 'rigid area');
near(rigidMetrics.angleRMS, 0, 2e-14, 'rigid angles');
near(m.energyH1(octahedron, octahedron, octahedron, sphereFaces).total, 0, 1e-14, 'identical sphere fields');
const similarityMetrics = m.meshDistortion(triangle,
  triangle.map((q) => m.scale(m.rotate(q, 'x', 0.4), 2)), faces);
near(similarityMetrics.areaRatioMean, 4, 2e-14, 'similarity area');
near(similarityMetrics.meanAnisotropy, 1, 2e-14, 'similarity anisotropy');
const stretched = m.meshDistortion(triangle, [[0, 0, 0], [2, 0, 0], [0, 1, 0]], faces);
near(stretched.meanAnisotropy, 2, 2e-14, 'known singular value ratio');
near(stretched.areaRatioMean, 2, 2e-14, 'known area ratio');
console.log('PASS: sphere, rigid, similarity, and anisotropic triangle metrics');
console.log('All mathematical checks passed.');
