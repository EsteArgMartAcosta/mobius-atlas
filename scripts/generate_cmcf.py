#!/usr/bin/env python3
"""Generate real, reproducible cMCF examples for the Möbius study atlas.

These are synthetic closed genus-zero surfaces, not benchmark observations.
Only NumPy/SciPy are required. No interpolated deformation is used for cMCF.
Run from any directory; the JSON is written relative to this script.
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from scipy import sparse
from scipy.sparse.linalg import spsolve


def icosphere(subdivisions=3):
    t = (1.0 + np.sqrt(5.0)) / 2.0
    vertices = [
        (-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0),
        (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t),
        (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1),
    ]
    vertices = [np.asarray(v, dtype=float) / np.linalg.norm(v) for v in vertices]
    faces = [
        (0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11),
        (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8),
        (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9),
        (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1),
    ]
    for _ in range(subdivisions):
        cache = {}

        def midpoint(i, j):
            key = tuple(sorted((i, j)))
            if key not in cache:
                v = vertices[i] + vertices[j]
                cache[key] = len(vertices)
                vertices.append(v / np.linalg.norm(v))
            return cache[key]

        refined = []
        for a, b, c in faces:
            ab, bc, ca = midpoint(a, b), midpoint(b, c), midpoint(c, a)
            refined.extend(((a, ab, ca), (b, bc, ab), (c, ca, bc), (ab, bc, ca)))
        faces = refined
    return np.asarray(vertices), np.asarray(faces, dtype=int)


def face_areas(x, faces):
    triangles = x[faces]
    return np.linalg.norm(
        np.cross(triangles[:, 1] - triangles[:, 0], triangles[:, 2] - triangles[:, 0]),
        axis=1,
    ) / 2.0


def lumped_mass(x, faces):
    areas = face_areas(x, faces)
    mass = np.zeros(len(x))
    for corner in range(3):
        np.add.at(mass, faces[:, corner], areas / 3.0)
    return mass


def normalize_surface(x, faces):
    """Current-area centroid at zero, polyhedral surface area exactly 4π."""
    a = face_areas(x, faces)
    barycenter = np.sum(a[:, None] * x[faces].mean(axis=1), axis=0) / a.sum()
    y = x - barycenter
    return y * np.sqrt(4.0 * np.pi / a.sum())


def stiffness(x, faces):
    """Positive semidefinite FEM stiffness K; off diagonals are -cot/2."""
    tri = x[faces]
    double_area = 2.0 * face_areas(x, faces)
    rows, cols, values = [], [], []
    for corner in range(3):
        j, k = (corner + 1) % 3, (corner + 2) % 3
        u, v = tri[:, j] - tri[:, corner], tri[:, k] - tri[:, corner]
        weight = np.sum(u * v, axis=1) / (2.0 * double_area)
        ii, jj = faces[:, j], faces[:, k]
        rows.extend((ii, jj, ii, jj))
        cols.extend((jj, ii, ii, jj))
        values.extend((-weight, -weight, weight, weight))
    return sparse.coo_matrix(
        (np.concatenate(values), (np.concatenate(rows), np.concatenate(cols))),
        shape=(len(x), len(x)),
    ).tocsc()


def reference_inverse(x, faces):
    tri = x[faces]
    e1, e2 = tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]
    a = np.linalg.norm(e1, axis=1)
    b = np.sum(e1 * e2, axis=1) / a
    c = np.sqrt(np.maximum(np.sum(e2 * e2, axis=1) - b * b, 0.0))
    inv = np.zeros((len(faces), 2, 2))
    inv[:, 0, 0] = 1.0 / a
    inv[:, 0, 1] = -b / (a * c)
    inv[:, 1, 1] = 1.0 / c
    return inv


def conformal_ratio(x, faces, initial_inverse, weights):
    tri = x[faces]
    edges = np.stack((tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=2)
    jac = np.einsum("fij,fjk->fik", edges, initial_inverse)
    gram = np.einsum("fki,fkj->fij", jac, jac)
    eig = np.linalg.eigvalsh(gram)
    ratios = np.sqrt(eig[:, 1] / eig[:, 0])
    return float(np.sum(weights * ratios) / weights.sum()), float(ratios.max())


def project_to_sphere(x):
    return x / np.linalg.norm(x, axis=1)[:, None]


def original_area_center(sphere, faces, original_areas):
    centers = project_to_sphere(sphere[faces].mean(axis=1))
    weights = original_areas / original_areas.sum()
    return np.sum(weights[:, None] * centers, axis=0), centers


def orientated_radial_faces(x, faces):
    tri = x[faces]
    cross = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    return np.sum(cross * tri.mean(axis=1), axis=1)


def round_vertices(x):
    return np.round(x, 6).tolist()


def centering_sequence(sphere, faces, original_areas):
    """Actual damped Möbius iterations using original-area face quadrature."""
    x = sphere.copy()
    weights = original_areas / original_areas.sum()
    frames = []
    for iteration in range(15):
        mu, centers = original_area_center(x, faces, original_areas)
        norm = float(np.linalg.norm(mu))
        frames.append({
            "iteration": iteration,
            "vertices": round_vertices(x),
            "center": np.round(mu, 10).tolist(),
            "centerNorm": norm,
            "energy": 0.5 * norm * norm,
        })
        if norm < 1e-9:
            break
        jac = 2.0 * (np.eye(3) - np.einsum("f,fi,fj->ij", weights, centers, centers))
        direction = np.linalg.solve(jac, -mu)
        alpha = 1.0
        while alpha > 2.0 ** -30:
            c = alpha * direction
            if np.linalg.norm(c) < 0.95:
                shifted = x + c
                candidate = (1.0 - np.dot(c, c)) * shifted / np.sum(shifted * shifted, axis=1)[:, None] + c
                next_mu, _ = original_area_center(candidate, faces, original_areas)
                if np.linalg.norm(next_mu) < norm:
                    x = candidate
                    frames[-1]["nextInversionCenter"] = np.round(c, 10).tolist()
                    frames[-1]["damping"] = alpha
                    break
            alpha *= 0.5
        else:
            raise RuntimeError("Möbius line search did not find a descent step")
    return frames


def make_case(case_id, name, x, faces, dt=0.025, iterations=120):
    x = normalize_surface(x, faces)
    original = x.copy()
    original_areas = face_areas(original, faces)
    initial_inverse = reference_inverse(original, faces)
    k0 = stiffness(original, faces)
    # The assembled FEM stiffness is PSD; check symmetry and its constant null mode.
    assert np.max(np.abs((k0 - k0.T).data), initial=0.0) < 1e-11
    assert np.linalg.norm(k0 @ np.ones(len(x))) < 1e-10
    frames = []
    max_residual = 0.0
    min_area = float("inf")
    nonpositive_radial_faces = 0
    residual = 0.0
    for iteration in range(iterations + 1):
        areas = face_areas(x, faces)
        assert np.isfinite(x).all() and (areas > 1e-12).all()
        min_area = min(min_area, float(areas.min()))
        nonpositive_radial_faces = max(nonpositive_radial_faces, int(np.sum(orientated_radial_faces(x, faces) <= 0)))
        if iteration % 4 == 0 or iteration == iterations:
            radius = np.linalg.norm(x, axis=1)
            angle, max_angle = conformal_ratio(x, faces, initial_inverse, original_areas)
            centroid = np.sum(areas[:, None] * x[faces].mean(axis=1), axis=0) / areas.sum()
            sphere_center, _ = original_area_center(project_to_sphere(x), faces, original_areas)
            frames.append({
                "iteration": iteration,
                "vertices": round_vertices(x),
                "area": float(areas.sum()),
                "radiusCV": float(radius.std() / radius.mean()),
                "meanRadius": float(radius.mean()),
                "angleDistortion": angle,
                "maxAngleDistortion": max_angle,
                "centerNorm": float(np.linalg.norm(centroid)),
                "sphericalOriginalAreaCenterNorm": float(np.linalg.norm(sphere_center)),
                "solveRelativeResidual": residual,
                "minFaceArea": float(areas.min()),
            })
        if iteration == iterations:
            break
        mass = lumped_mass(x, faces)
        system = sparse.diags(mass, format="csc") + dt * k0
        rhs = mass[:, None] * x
        y = spsolve(system, rhs)
        residual = float(np.linalg.norm(system @ y - rhs) / np.linalg.norm(rhs))
        max_residual = max(max_residual, residual)
        x = normalize_surface(y, faces)
    sphere = project_to_sphere(x)
    projected_angle, projected_max = conformal_ratio(sphere, faces, initial_inverse, original_areas)
    result = {
        "id": case_id,
        "name": name,
        "stepSize": dt,
        "iterations": iterations,
        "frames": frames,
        "originalAreas": np.round(original_areas, 10).tolist(),
        "sphereMap": round_vertices(sphere),
        "sphereMapMetrics": {
            "angleDistortion": projected_angle,
            "maxAngleDistortion": projected_max,
            "nonpositiveRadialFaces": int(np.sum(orientated_radial_faces(sphere, faces) <= 0)),
        },
        "centeringFrames": centering_sequence(sphere, faces, original_areas),
        "validation": {
            "finitePositions": True,
            "minimumFaceAreaAcrossAllSteps": min_area,
            "maximumLinearSolveRelativeResidual": max_residual,
            "maximumNonpositiveRadialFaces": nonpositive_radial_faces,
            "initialRadiusCV": frames[0]["radiusCV"],
            "finalRadiusCV": frames[-1]["radiusCV"],
            "decreasedRadiusCV": frames[-1]["radiusCV"] < frames[0]["radiusCV"],
            "initialMeanConformalRatio": frames[0]["angleDistortion"],
            "finalMeanConformalRatio": frames[-1]["angleDistortion"],
        },
    }
    return result


def main():
    sphere, faces = icosphere(3)
    assert len(sphere) == 642 and len(faces) == 1280
    assert (orientated_radial_faces(sphere, faces) > 0).all()
    # Euler characteristic and every edge having two incident faces verify this
    # shared closed sphere connectivity before deforming its vertex positions.
    edge_counts = {}
    for tri in faces:
        for i, j in ((tri[0], tri[1]), (tri[1], tri[2]), (tri[2], tri[0])):
            edge = tuple(sorted((int(i), int(j))))
            edge_counts[edge] = edge_counts.get(edge, 0) + 1
    assert all(count == 2 for count in edge_counts.values())
    assert len(sphere) - len(edge_counts) + len(faces) == 2
    ellipsoid = sphere * np.array([1.65, 1.0, 0.65])
    dumbbell = sphere.copy()
    dumbbell[:, 0] *= 1.60
    dumbbell[:, 1:] *= (0.60 + 0.75 * sphere[:, 0] ** 2)[:, None]
    x, y, z = sphere.T
    radial = 1.0 + 0.22 * (x ** 3 - 3.0 * x * y * y) + 0.14 * (3.0 * z * z - 1.0) + 0.10 * x * z
    lobed = sphere * radial[:, None]
    cases = [
        make_case("ellipsoid", "Ellipsoid", ellipsoid, faces),
        make_case("dumbbell", "Dumbbell", dumbbell, faces),
        make_case("lobed", "Asymmetric lobes", lobed, faces),
    ]
    data = {
        "schemaVersion": 1,
        "base": {"vertices": round_vertices(sphere), "faces": faces.tolist()},
        "cases": cases,
        "provenance": {
            "kind": "Computed synthetic examples",
            "method": "Actual conformalized mean-curvature flow: (D_k + dt K_0) X_{k+1} = D_k X_k; K_0 is the initial positive cotangent FEM stiffness and D_k is the updated lumped mass matrix.",
            "sourceURL": "https://mirelabc.github.io/publications/cmcf.pdf",
            "registrationSourceURL": "https://github.com/mkazhdan/MoebiusRegistration",
            "normalization": "After each linear solve, subtract the current-area surface centroid and scale the polyhedral surface area to 4*pi. The stored step size belongs to this normalized iteration; it is not unnormalized physical flow time.",
            "frames": "Every fourth computed iteration is saved, including iteration zero and iteration 120. There is no linear interpolation in the stored cMCF data.",
            "sphereMap": "Additional radial projection of the final normalized cMCF vertices onto the exact unit sphere; this is a separate operation, not another cMCF step.",
            "centering": "Subsequent damped Gauss-Newton Möbius centering using normalized original triangle areas and unit-normalized face centers. The quadrature and triangulation are discrete approximations.",
            "mesh": "Three analytic deformations of a subdivision-3 icosphere: 642 vertices, 1280 faces, unchanged vertex indexing and closed genus-zero connectivity.",
            "limits": [
                "Synthetic examples, not TOSCA benchmark data and not results from a trained neural network.",
                "Intermediate cMCF maps need not be conformal. Finite meshes retain discretization error.",
                "These computations do not establish global convergence, avoidance of all singularities, or global injectivity of cMCF.",
                "Positive face areas and outward radial face orientation are checked for these examples; this is not a general self-intersection proof.",
                "The sphere projection is an additional finite-resolution approximation; it should be validated separately for new data.",
            ],
        },
        "metricDefinitions": {
            "radiusCV": "Unweighted standard deviation of vertex distances from the normalized origin divided by their mean; smaller means more spherical at sampled vertices.",
            "angleDistortion": "Original-area-weighted mean of sigma_max/sigma_min for each piecewise-linear face map from the initial normalized mesh. One is locally conformal.",
            "maxAngleDistortion": "Maximum face singular-value ratio relative to the initial mesh.",
            "centerNorm": "Norm of the current-area surface centroid in ambient R3; near zero by the explicit centering normalization.",
            "sphericalOriginalAreaCenterNorm": "Norm of original-area-weighted unit face centers after radial projection of a frame; this is the relevant discrete Möbius-centering residual.",
            "solveRelativeResidual": "Frobenius norm of A X - rhs divided by the Frobenius norm of rhs, before recentering and rescaling.",
        },
    }
    destination = Path(__file__).resolve().parents[1] / "docs" / "assets" / "cmcf.json"
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(json.dumps(data, separators=(",", ":"), allow_nan=False), encoding="utf-8")
    print(json.dumps({"path": str(destination), "bytes": destination.stat().st_size,
                      "cases": [{"id": c["id"], **c["validation"]} for c in cases]}, indent=2))


if __name__ == "__main__":
    main()
