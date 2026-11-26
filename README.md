# Möbius Atlas

A fully client-side, English-language interactive visual study of *Möbius Registration* (Baden, Crane & Kazhdan, 2018), with twelve experiments and a proposed project diagnostic.

## Application

The deployable site is the `docs/` directory. It has no build step or JavaScript dependencies. GitHub Pages serves `docs/` from the `main` branch. To preview locally, run `python3 -m http.server 8000 --directory docs` and open `http://localhost:8000`. `docs/index.html` loads the scene definitions, numerical geometry routines, canvas renderer, and a precomputed cMCF dataset.

- `docs/app.js`: navigation, controls, presentation mode, synchronized cameras, animation, and image capture.
- `docs/scenes.js`: twelve interactive mathematical experiments.
- `docs/math.js`: exact spherical Möbius maps, weighted moments, safeguarded centering, harmonic gradient flows, mesh distortion, and P1 finite-element energies.
- `docs/render.js`: canvas geometry and interactive numerical traces.
- `docs/assets/cmcf.json`: computed cMCF trajectories and their provenance.
- `scripts/generate_cmcf.py`: reproducible dataset generation using NumPy and SciPy.
- `check-math.mjs`: mathematical invariants and finite-difference verification.

Use the twelve-section navigation or the left/right arrow keys. Drag either geometry to orbit both views; scroll over a geometry to zoom. Space toggles animation when a text or button control is not focused. `P` toggles presentation mode. The Capture button exports the current geometry comparison as a PNG. Each section has shareable hash navigation, for example `#2`.

## Numerical scope

The cMCF dataset contains three synthetic genus-zero meshes, each with 642 vertices and 1,280 faces. For each case, 120 semi-implicit steps solve `(D_k + 0.025 K_0) X_(k+1) = D_k X_k`, using fixed initial cotangent stiffness and updated lumped mass. Each step recenters the surface and normalizes its area to 4π. Every fourth state is stored. The final radial projection is a separately labeled operation.

Centering retains original surface area weights. Vanishing degree-one moments do not imply uniform area density. The smooth positive-density theorem is distinguished from the discrete heavy-atom obstruction. Higher-degree harmonic experiments demonstrate numerical descent and explicitly measure the angle-distortion tradeoff.

Rotational alignment is a one-axis slice of SO(3), rather than an implementation of the paper's full FFT registration pipeline. The project experiment uses an explicitly untrained analytic surrogate; its position and derivative residuals are computed over the original mesh using P1 finite elements. The walkthrough uses known synthetic transformations and matched vertex labels. No measured training performance or real-data registration result is claimed.

## Sources

- Baden, Crane & Kazhdan, *Möbius Registration*, 2018. The authors' PDF is linked through the site's Sources dialog.
- Authors' reference code: https://github.com/mkazhdan/MoebiusRegistration
- Kazhdan, Solomon & Ben-Chen, *Can Mean-Curvature Flow Be Modified to Be Non-singular?*, 2012: https://mirelabc.github.io/publications/cmcf.pdf

## Verification

`node check-math.mjs` verifies sphere preservation and inverse maps, finite-difference conformality, the moment Jacobian, centering convergence, the nonuniform balanced-density example, harmonic gradients, local generalized descent, mesh distortion, and exact P1 energy calculations. Scene integration was checked for finite geometry across all twelve sections, every preset, and animation steps. A browser preview was used to verify the primary interactions and presentation layout.
