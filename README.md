# crypto-lab-isogeny-gate

## What It Is

A browser demo of **isogeny-based cryptography**: a real (but tiny) commutative
isogeny key exchange, the supersingular isogeny graph it walks, and the story of
the scheme that fell. The browser computes the classroom curve arithmetic
exactly over `GF(419)` with BigInt. Historical timings come from the cited experiments.

Elliptic-curve isogenies are nonconstant algebraic maps that preserve the group
identity and addition. The identity map is a degree-one example. See
[Sutherland, Lecture 24, §24.1](https://math.mit.edu/classes/18.782/2023sp/LectureNotes24.pdf#page=1). They underpin a family of post-quantum proposals
whose security rests on the hardness of finding a path between two curves in a
supersingular isogeny graph.

This demo implements a **restricted CSIDH-style classroom action** with two
positive rational directions and a custom 0–7 exponent grid. It uses short
Weierstrass curves over GF(419). The [reference construction](https://research.tue.nl/files/115703333/2018_383.pdf)
uses signed exponents and Montgomery representatives (p. 26). The exhibit uses this model to
introduce the separate history of **SIDH**: proposed by Jao
and De Feo at PQCrypto 2011, submitted to NIST as **SIKE** for round 1 in
November 2017. The **Castryck–Decru attack** was announced in July 2022.
Their [published implementation](https://doi.org/10.1007/978-3-031-30589-4_15)
reports about ten minutes on one core for SIKEp434. The underlying scheme had stood for eleven years; its NIST candidacy lasted
under five.

After the exhibits, a **Challenge** asks you to write the key search yourself in
Python: find an exponent vector that walks from the base curve to Alice's public
curve, and measure how often your program finds one in fresh games.

### What is real here, and what is not

| Component | Status |
|---|---|
| Field & curve arithmetic over `GF(p)` (`ec.ts`) | **Real**, exact BigInt |
| Vélu ℓ-isogeny codomains | **Real** (classical Vélu formulas) |
| Vélu ℓ-isogeny point images `φ(P)` (`ec.ts`) | **Real** (Vélu image formula; the map animated in Exhibit 1) |
| Supersingularity / point counting | **Real** (`#E = p+1`) |
| CSIDH-style agreement (`csidh.ts`) | Exact toy group action with a runtime isomorphism check over GF(419) |
| Isogeny graph (`graph.ts`) | **Real**, built by walking actual isogenies |
| Brute-force key recovery | **Real** exhaustive search over the toy key space |
| Castryck–Decru attack itself | **Not implemented** — explained in prose (it needs higher-genus gluing via Kani's lemma; far beyond a toy) |

The parameters (`p = 419`, ℓ ∈ {5, 7}) are chosen for visibility and are
trivially breakable. **This is a teaching tool, not a cryptographic library.**

## When to Use It

- **Teaching post-quantum cryptography** — isogenies are a different foundation
  from lattices or hashes; this shows why NIST's multi-family approach matters.
- **Understanding structure-breaking attacks** — Castryck–Decru was not a
  parameter-tuning failure; it exploited auxiliary data that looked harmless.
- **Do NOT use it for anything real** — never use SIDH/SIKE in production, and do
  not use this toy for anything real. Use a vetted [FIPS 203 ML-KEM implementation](https://csrc.nist.gov/pubs/fips/203/final)
  for encapsulation within a protocol that supplies the required peer authentication.
  ML-KEM establishes a shared secret. [NIST SP 800-227](https://csrc.nist.gov/pubs/sp/800/227/final)
  explains the separate authentication requirements.

## Live Demo

**[systemslibrarian.github.io/crypto-lab-isogeny-gate](https://systemslibrarian.github.io/crypto-lab-isogeny-gate/)**

A plain-language primer frames the whole journey, and load-bearing jargon
(*j-invariant*, *expander*, *group action*, *commutes*, *torsion images*, *Kani's
lemma*, *abelian surface*) is glossed inline on first use — introduced, not
assumed — so a newcomer has an on-ramp while the real mathematics is untouched.

Five interactive exhibits, then a Python Challenge:

1. **What is an isogeny?** — Computes a real ℓ-isogeny with Vélu's formulas and
   **animates the map itself**: every affine point over GF(419) travels to its image `φ(P)`
   (via a real Vélu point-evaluation). The result counts distinct rational images including the identity and checks the prediction `420 ÷ 5 = 84` over GF(419). The kernel subgroup visibly collapses to
   the identity, and a preserved addition `φ(P+Q) = φ(P)+φ(Q)` is verified live —
   so "group homomorphism" is shown, not asserted.
2. **The isogeny graph** — Every curve reachable from `E₀` over `GF(419)` by the
   ℓ-isogenies this demo uses, one vertex per isomorphism class over GF(419).
   An invertible change of coordinates defined over GF(419) identifies curves in
   the same class. The [finite-field isomorphism criterion](https://ocw.mit.edu/courses/18-783-elliptic-curves-fall-2025/mit18_783_f25_lec_s_13.pdf#page=9)
   explains why two curves can share a `j` without being isomorphic over GF(419). Further classes
   sharing a `j` get prime marks. The labels 0 and 0′ do represent quadratic
   twists. At `j = 52`, the curves `y² = x³ + x` and `y² = x³ + 2x` represent
   distinct classes, while a quadratic twist of the first remains in its own
   class. **Build a walk one edge at a time** with `+1 ℓ-isogeny` buttons —
   every step is taken from the curve you are actually standing on — and watch
   the toy exponent vector assemble; or walk a
   genuine random path. Then **spend that vector in both ℓ orders** and watch two
   different routes finish on one vertex: commutativity demonstrated, not
   asserted. A model note states what the drawing leaves out, and live
   self-checks re-run the walk against the group action for every vector in the
   key space.
3. **CSIDH-style toy agreement** — Alice and Bob re-walk from each other’s
   endpoints. Each re-walk reports both its j-invariant and its curve-class vertex. The verdict checks the shared curve class over GF(419) and shows
   its vertex label and `j`-invariant. If both vectors are zero, both parties stay at the base curve without taking an isogeny step. If one vector is zero, the shared class is the other party's public class. The public endpoints report both the vertex and `j`, because distinct classes can share `j`. Open **Paths from the last completed exchange** to read the vertex sequence for each of the four paths shown on the canvas. The random controls replace the input vectors and run a new exchange. External
   public-key validation, authentication and key derivation are outside this model.
4. **The gate: breaking it** — Shows the **key space as a grid** of candidate
   `(5^i, 7^j)` vectors and lights each cell as the search actually tests it —
   the display is driven by the search, not replayed after it — until one
   reproduces **the same Alice's** public key as exhibit 3. It also reports the
   collapse: 64 exponent vectors reach only 27 distinct curves, so the attacker
   usually recovers an equivalent secret rather than Alice's literal one. And it
   explains the real Castryck–Decru break of SIDH (explicitly *not* what the
   brute force does).
5. **Lessons for PQC design** — Five principles drawn from the SIDH story.
6. **Challenge: find a key for Alice's curve** — write the search of exhibit 4
   yourself in Python, run it against fresh games and read your success rate.
   See [the Challenge section](#challenge-find-a-key-for-alices-curve).

## Challenge: find a key for Alice's curve

The Challenge panel below the exhibits runs your own Python program in the page
(Pyodide, in a separate worker). Open it with the 🎯 link under the title or at
`#challenge`.

- **Your program receives** an `oracle`. `oracle.info()` (free, at most 8 calls)
  returns `{"p": 419, "base_curve": [0, 1], "alice_curve": [A, B]}`, where a
  curve `[A, B]` means y² = x³ + A·x + B modulo 419. `oracle.act(curve, [m, n])`
  (at most 64 calls, once for every vector) returns the curve that m 5-isogeny
  steps and then n 7-isogeny steps reach from `curve`, using the lab's own group action.
- **It must return** the vector as two bytes, `bytes([m, n])`, each number from 0
  to 7 as in exhibit 4's grid. Anything else stops the run as an error.
- **Every game** draws a new Alice with the lab's key generation (never one on the
  base curve itself) and publishes her curve with a random equation
  (u⁴·A, u⁶·B) of that curve, never one of the 64 equations that the vectors give
  from the base curve.
- **You win** when your vector walks from the base curve to Alice's curve class,
  checked with the lab's `groupAction` and `isIsomorphic`. Any such vector wins,
  also one that Alice did not choose: it gives the same shared curve class with
  Bob, so it works as her key.
- **Predicted results:** the worked solution tries all 64 vectors and compares
  curves with the u⁴/u⁶ rule: 100%. The worked extension meets in the middle
  (forward 5-isogeny steps from the base curve, backward 7-isogeny steps from
  Alice's curve by way of the quadratic twist): 100% with at most 14 calls. The
  starter returns (0, 0): 0%. Comparing equations with `==` finds nothing: 0%.
  Comparing j-invariants only, in the solution's order, finds Alice's curve for 32
  of the 61 possible Alices, because 13 of the 14 j-invariants belong to two
  curves, a curve and its quadratic twist.
- **Why the search is allowed all 64 calls:** the 64 vectors reach only 27
  curves, so a plain search that stops after 14 calls already finds 22 of the 61
  possible Alices in the solution's order and 39 in exhibit 4's order. A smaller
  call budget would not make meeting in the middle necessary here, so it is shown
  as the extension instead.
- **Python kit:** the page offers `isogeny-gate-python-kit.zip` with the starter,
  both worked programs, `oracle.py` (the same game in plain Python) and
  `run_game.py`, which plays fresh games and prints the success rate. See
  `python/README.md`.
  Run only your own or trusted Python files. The native runner executes them with your local
  account’s permissions.

## What Can Go Wrong


- **Deterministic-CSIDH fault research — 20 October 2026.** Deterministic execution can make the same secret-dependent step easier to target repeatedly. Banegas, Dimitrova and Trimoska study fault attacks on deterministic CSIDH variants and OSIDH-LD. They recover full OSIDH-LD keys in software fault simulation and separately demonstrate a targeted instruction skip on ChipWhisperer-Lite hardware. This is not complete hardware key recovery or a public-key-only mathematical break of CSIDH. The result requires targeted fault injection and output observations; it is distinct from the SIDH/SIKE mathematical break. [Banegas, Dimitrova and Trimoska, *From if to Oops: Turning a conditional into a key-recovery oracle*, ePrint 2026/2542](https://eprint.iacr.org/2026/2542), received 19 October and approved 20 October 2026. **Preprint; attack-model-conditional.** This lab does not implement the attacked variants or reproduce the fault experiment.

- **Mathematical hardness does not prevent implementation leakage.** [Kim et al., *Power Analysis on SQIsign via Ideal Reconstruction from Quaternion Leakages* (ePrint 2026/2508)](https://eprint.iacr.org/2026/2508), received 16 October and published 17 October 2026, is a **preprint** reporting key recovery from leaked intermediate values in Round-3 SQIsign signing, including partial leakage. The result is **attack-model-conditional**: it does not establish a public-key-only mathematical break of SQIsign or a break of CSIDH. This lab does not implement SQIsign or reproduce the reported power analysis.
- **Auxiliary data can be the weakness.** The [original SIDH paper](https://doi.org/10.1515/jmc-2012-0015) acknowledged that the published torsion-point images exposed part of the secret isogeny's action. The authors conjectured that the leakage would not compromise the secret. Those images were central to the later Castryck–Decru result.
- **Long scrutiny is not proof of security.** SIDH survived eleven years of analysis (2011–2022), and SIKE [entered NIST Round 4](https://csrc.nist.gov/News/2022/pqc-candidates-to-be-standardized-and-round-4) in July 2022, before a fast *classical* break ended it.
- **Toy parameters offer no security.** This demo's `GF(419)` field and tiny key space are for visibility only and are exhaustively breakable.
- **CSIDH is subtle in its own right.** Concrete CSIDH security levels and constant-time implementations of the group action remain actively studied; "the SIDH attack does not apply" is not the same as "fast and safe at scale."

## Real-World Usage

- **SIKE**, a KEM built from SIDH, was a NIST Round-1 candidate, a Round-3 alternate and one of four KEMs advanced to Round 4 on 5 July 2022. The [Castryck–Decru paper](https://doi.org/10.1007/978-3-031-30589-4_15) reported about ten minutes on one core for SIKEp434 in the authors' implementation. SIDH and SIKE are insecure and should not be used.
- **CSIDH** is studied as a compact, commutative isogeny key exchange with very small keys, of ongoing academic interest.
- **SQIsign** is an isogeny-based signature submitted to NIST's additional-signatures process, notable for very small signatures. It [advanced to round 3](https://csrc.nist.gov/News/2026/nist-advances-9-candidates-to-the-3rd-round-of-pqc) on 14 May 2026 as the only isogeny-based candidate — NIST IR 8610 gives the rationale — and its round-3 specification (version 3.0, 1 September 2026) raised the parameter sizes, listing an 83-byte public key and a 200-byte signature at NIST level I.
- **Isogeny machinery** is used for both cryptanalysis and design. The [original SQIsign signature scheme](https://doi.org/10.1007/978-3-030-64837-4_3) appeared in 2020, before the 2022 SIDH break.

**Standards reviewed 15 November 2026:** SQIsign's round status is from NIST IR 8610 (May 2026), which closed round 2 on 14 May 2026 and selected nine third-round candidates, SQIsign the only isogeny-based one. Sizes are from the round-3 SQIsign specification, version 3.0 (1 September 2026), Table 12. This lab implements CSIDH at toy parameters and does not implement SQIsign, so no SQIsign parameter or timing figure is reproduced here.

## How to Run Locally

You need Node.js 24 (24.15 or later) or Node.js 22 (22.22.2 or later). The interface tests do not start on Node 20.

```bash
git clone https://github.com/systemslibrarian/crypto-lab-isogeny-gate
cd crypto-lab-isogeny-gate
npm install
npm run dev
```

## Reading the toy graph

The code walks in the positive rational directions of degrees 5 and 7 at p = 419. The canvas draws connections without arrowheads. Each implemented step moves forward in its chosen direction. To find a point for a step, the sampler tries an x-coordinate, tests whether the curve equation has a square root, and takes the root returned by the routine. It does not draw a fresh random sign for y. This sample locates the same rational
kernel up to a choice of generator. It is unsuitable for cryptographic sampling.

Graph walks can continue past the toy key range so students can see full cycles. The exchange and its action helpers require one integer exponent from 0 through 7 for each direction in this configuration.

## Why CSIDH, to tell SIDH's story?

SIDH and CSIDH are cousins. SIDH had each party publish, alongside their curve,
the **images of torsion points** under their secret isogeny. The original authors
identified this leakage and conjectured it would be safe. Castryck and Decru
showed otherwise. CSIDH publishes a curve representative without torsion images,
so that specific attack does not apply to it. Demonstrating the restricted toy action and then
explaining what extra information sank SIDH is the most honest way to show *why*
beautiful, well-scrutinised math can still fail.

## Testing

```bash
npm test           # run the Python kit tests and the Vitest suite
npm run typecheck  # tsc --noEmit
npm run build      # typecheck + production build to dist/
```

The test suite verifies the mathematics that matters: the group law, the Hasse
bound, supersingularity, that Vélu codomains stay supersingular, that Vélu image
points land on the codomain and that φ is a genuine homomorphism (the property
Exhibit 1 animates), that the whole kernel collapses to the identity, that the
group action commutes, that Alice and Bob always agree, and that the brute-force
recovery reproduces the public key.

It also pins the claims the UI makes about itself: that the walk built with the
`+1 ℓ-isogeny` buttons agrees with the group action for all 64 exponent vectors
and lands on the same vertex in either ℓ order; that graph vertices are
isomorphism classes rather than j-invariants; and the numbers in the model note —
27 vertices carrying 14 distinct j-invariants, out of the 36 supersingular
classes and 18 supersingular j-invariants that exist over `GF(419)`, with ℓ = 3
reaching nothing the drawn ℓ cannot.

## Build & Verify

```bash
npm ci
npm test                             # Python kit tests, then the Vitest suite
npm run typecheck
npm run build                        # reading-list check, publish-request test, tsc, vite build
npm run test:e2e                     # Playwright, against the production build
npm run test:challenge-mutations     # deliberate mistakes in the Challenge rules must be caught
```

- `npm test` runs 16 Python kit tests (`python/tests/test_kit.py`) and 132 Vitest
  tests in 7 files, 11 of them for the Challenge game (`src/challenge/alice-key.test.ts`).
- `npm run build` also runs the 2 tests in `tests/publish-request.node.mjs`.
- `npm run test:e2e` runs 50 Playwright tests in 6 files, 13 of them in
  `e2e/challenge.spec.ts`. The accessibility gate also drives the Challenge to a
  finished and to a stopped run.
- `npm run test:challenge-mutations` applies the 43 deliberate mistakes in
  `scripts/challenge-mutations.mjs` one at a time; each must make its named test fail.

## Further reading

<!-- BEGIN GENERATED FURTHER READING -->

The research papers and specifications behind this lab: where each construction comes from, the attacks and analyses that test it, and the standards it follows. Each note says what that source adds to this lab.

- **Original CSIDH paper.** W. Castryck, T. Lange, C. Martindale, L. Panny, J. Renes. CSIDH: An Efficient Post-Quantum Commutative Group Action. Advances in Cryptology – ASIACRYPT 2018, Springer, 2018, pp. 395–427. [doi:10.1007/978-3-030-03332-3_15](https://doi.org/10.1007/978-3-030-03332-3_15). Proposes the commutative group action on supersingular curves over a large prime field that Exhibits 2 to 4 run in a restricted toy form: a non-interactive Diffie–Hellman-style key exchange with cheap public-key validation and 64-byte public keys at a conjectured NIST category I level.
- **SIDH construction, journal version.** L. De Feo, D. Jao, J. Plût. Towards quantum-resistant cryptosystems from supersingular elliptic curve isogenies. Journal of Mathematical Cryptology 8(3), De Gruyter, 2014, pp. 209–247. [doi:10.1515/jmc-2012-0015](https://doi.org/10.1515/jmc-2012-0015). The extended journal version of the 2011 SIDH paper. Each party sends the images of torsion bases under its secret isogeny so that both can complete a commutative square; Exhibit 4 explains how the 2022 attack used this extra public data.
- **Key-recovery attack on SIDH.** W. Castryck, T. Decru. An Efficient Key Recovery Attack on SIDH. Advances in Cryptology – EUROCRYPT 2023, Springer, 2023, pp. 423–447. [doi:10.1007/978-3-031-30589-4_15](https://doi.org/10.1007/978-3-031-30589-4_15). The classical attack that Exhibit 4 describes but does not implement: it recovers SIDH secret keys from the published torsion-point images by way of Kani's lemma and higher-dimensional isogenies, and the authors' implementation took about ten minutes on one core for SIKEp434.
- **Key search on small-key CSIDH.** J.-J. Chi-Domínguez, A. Esser, S. Kunzweiler, A. May. Low Memory Attacks on Small Key CSIDH. Applied Cryptography and Network Security – ACNS 2023, Springer, 2023, pp. 276–304. [doi:10.1007/978-3-031-33491-7_11](https://doi.org/10.1007/978-3-031-33491-7_11). Attacks on CSIDH when the secret exponent vectors come from a small range, designed to need little memory: research on the key search that Exhibit 4 and the Challenge run over this lab's 64 vectors.
- **Quantum security of CSIDH.** X. Bonnetain, A. Schrottenloher. Quantum Security Analysis of CSIDH. Advances in Cryptology – EUROCRYPT 2020, Springer, 2020, pp. 493–522. [doi:10.1007/978-3-030-45724-2_17](https://doi.org/10.1007/978-3-030-45724-2_17). Works out the concrete cost of quantum hidden-shift attacks on CSIDH, including a procedure that evaluates CSIDH-512 with fewer than 40,000 logical qubits, and concludes that the proposed parameters do not meet their expected quantum security: one reason the lab says concrete CSIDH security levels are still studied.
- **Fault attacks on constant-time CSIDH.** F. Campos, M. J. Kannwischer, M. Meyer, H. Onuki, M. Stöttinger. Trouble at the CSIDH: Protecting CSIDH with Dummy-Operations Against Fault Injection Attacks. Workshop on Fault Detection and Tolerance in Cryptography (FDTC), IEEE, 2020, pp. 57–65. [doi:10.1109/fdtc51366.2020.00015](https://doi.org/10.1109/fdtc51366.2020.00015). Tests fault injection against constant-time CSIDH implementations that use dummy isogeny computations, in simulation and in practical attacks, and adds countermeasures that cost 7% on a Cortex-M4: implementation attacks of the kind the lab's fault-research note describes, which its toy arithmetic does not model.
- **ML-KEM comparison standard.** National Institute of Standards and Technology (US). Module-lattice-based key-encapsulation mechanism standard. FIPS 203, National Institute of Standards and Technology (U.S.), 2024. [doi:10.6028/NIST.FIPS.203](https://doi.org/10.6028/NIST.FIPS.203). The defining ML-KEM construction standard for the separately named standardized-KEM comparison.

<!-- END GENERATED FURTHER READING -->

The page and this list share `src/reading.json`. Run `npm run reading:write` in the application directory after editing it; the build runs `npm run reading:check`. [The verification record](docs/doi-verification.json) records bibliographic metadata and editions. Existing cryptographic code and dated research claims are unchanged.

## Related demos

<!-- BEGIN GENERATED RELATED DEMOS -->

- [Isogeny Atlas](https://systemslibrarian.github.io/crypto-lab-isogeny-atlas/)
- [PQ Families](https://systemslibrarian.github.io/crypto-lab-pq-families/)
- [Kyber Vault](https://systemslibrarian.github.io/crypto-lab-kyber-vault/)
- [McEliece Gate](https://systemslibrarian.github.io/crypto-lab-mceliece-gate/)
- [Multivariate UOV](https://systemslibrarian.github.io/crypto-lab-multivariate/)
- [LLL Break](https://systemslibrarian.github.io/crypto-lab-lll-break/)

<!-- END GENERATED RELATED DEMOS -->

---

*Part of the [Crypto Lab](https://crypto-lab.systemslibrarian.dev/) suite.*

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*
