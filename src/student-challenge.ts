import { addNativeKitNotice } from './native-kit-notice';
import 'crypto-lab-hidden-bit/experiments/style.css';
import {
  mountStudentWorkspace,
  type StudentExercise,
  type StudentWorkspace,
} from 'crypto-lab-hidden-bit/experiments';

import aliceKeySolution from '../python/solutions/alice_key.py?raw';
import meetInTheMiddleSolution from '../python/solutions/meet_in_the_middle.py?raw';
import aliceKeyStarter from '../python/starters/alice_key.py?raw';
import { ACT_BUDGET, INFO_LIMIT, MAX_EXPONENT, createAliceKeyChallenge } from './challenge/alice-key';
import type { Secret } from './csidh';

/** The shared panel can also run JavaScript. This lab offers Python only, so this is never shown. */
const UNUSED_JAVASCRIPT = 'async function attack() { return new Uint8Array(2); }';

const API_HINT =
  'def recover(oracle) -> bytes. oracle.info() returns a dictionary with "p" (419), "base_curve" ([0, 1]) and "alice_curve" ([A, B]). A curve [A, B] means y² = x³ + A·x + B modulo 419. oracle.act(curve, [m, n]) takes m 5-isogeny steps and then n 7-isogeny steps from that curve and returns the curve it reaches, again as [A, B].';

export const aliceKey: StudentExercise<Secret> = {
  id: 'isogeny-alice-key',
  label: 'Find a key for Alice’s curve',
  description:
    'Alice walks from the base curve with a secret exponent vector and publishes the curve she reaches. Find a vector that reaches the same curve.',
  inputHint:
    `Return the vector as two bytes: bytes([m, n]), where m is the number of 5-isogeny steps and n is the number of 7-isogeny steps, each from 0 to ${MAX_EXPONENT}.`,
  apiHint: API_HINT,
  metric: {
    kind: 'recovery',
    explanation:
      'Success is the share of fresh games you won. A game counts as won only when the vector you return walks from the base curve to Alice’s curve over GF(419), checked with the lab’s isomorphism test. Any such vector counts, not only the one Alice chose. The result is about this lab’s toy key space, whose vectors reach only 27 curves. It says nothing about CSIDH at real sizes.',
  },
  card: {
    construction:
      `The lab’s toy CSIDH-style walks over GF(419). A vector (m, n) takes m 5-isogeny steps and then n 7-isogeny steps from the base curve y² = x³ + 1. Each number is from 0 to ${MAX_EXPONENT}. The 64 vectors reach only 27 different curves. One curve has many equations: y² = x³ + A·x + B and y² = x³ + (u⁴A)·x + u⁶B, calculated modulo 419, are the same curve for every u from 1 to 418. The exhibits call a curve with all its equations a curve class.`,
    game:
      'Alice draws a secret vector and publishes the curve she reaches, written with a random equation of that curve. Her curve is never the base curve itself. Her equation is never one of the 64 that the vectors give you from the base curve. Return any vector that walks from the base curve to her curve.',
    budget: `Reading the public values is free, up to ${INFO_LIMIT} times. You may call oracle.act ${ACT_BUDGET} times, once for every vector. You get one answer per game.`,
    predict:
      'Before you run anything, decide how many of the 64 vectors can reach the same curve, and whether comparing equations with == can find Alice’s curve.',
    notes: [
      'Two different curves over GF(419) can have the same j-invariant, for example a curve and its quadratic twist y² = x³ + A·x − B. Exhibit 2 shows such pairs, for example 0 and 0′.',
    ],
    links: [
      {
        href: 'https://doi.org/10.1007/978-3-030-03332-3_15',
        label: 'Castryck, Lange, Martindale, Panny and Renes (2018), CSIDH: the key exchange that this toy imitates',
      },
    ],
  },
  starter: UNUSED_JAVASCRIPT,
  python: { starter: aliceKeyStarter, apiHint: API_HINT },
  worked: {
    source: UNUSED_JAVASCRIPT,
    pythonSource: aliceKeySolution,
    title: 'Try every vector, and compare curves instead of equations',
    prediction: `Every fresh game is won: 100% success, with at most ${ACT_BUDGET} calls.`,
    explanation:
      'The program tries the 64 vectors one after the other and stops at the first one that reaches Alice’s curve. It recognizes her curve with the rule for two equations of one curve: some u from 1 to 418 gives A′ = u⁴A and B′ = u⁶B. Comparing equations with == finds nothing, because Alice published an equation that none of the 64 vectors gives. Comparing j-invariants is not enough either: 13 of the 14 j-invariants here belong to two curves, a curve and its quadratic twist. Each of the 27 curves is reached by one, two or three vectors, so the vector found is often not the one Alice chose. It reaches her curve, so it gives the same shared curve class with Bob and works as her key. The search works only because this key space is tiny. Real CSIDH has far too many vectors for it.',
    extension: {
      source: UNUSED_JAVASCRIPT,
      pythonSource: meetInTheMiddleSolution,
      title: 'Meet in the middle: at most 14 calls instead of 64',
      prediction: 'Every fresh game is won: 100% success, with at most 14 calls.',
      explanation:
        'Alice took m 5-isogeny steps and then n 7-isogeny steps from the base curve. So n 7-isogeny steps backwards from her curve end where m 5-isogeny steps forwards from the base curve end. The program walks 7 steps forwards from the base curve and up to 7 steps backwards from Alice’s curve, and stops when the two walks meet. A backward step has three parts: go to the quadratic twist (change B to −B), take a forward step there, and change B to −B again. For a key space of K vectors this needs about 2√K calls instead of K, so the saving grows with the key space. This toy can be searched without it. The 64 vectors reach only 27 curves, so a plain search that stops after 14 calls already wins about a third of the games in the order of the first solution, and about two thirds in the order of exhibit 4.',
    },
  },
  createGame: () => createAliceKeyChallenge(),
};

export function mountIsogenyGateChallenge(panel: HTMLElement): StudentWorkspace {
  panel.classList.add('student-workspace');
  return mountStudentWorkspace(panel, {
    exercises: [aliceKey],
    kind: 'Recover',
    level: 'Advanced',
    heading: 'Challenge',
    kicker: 'STUDENT-WRITTEN PYTHON',
    goal: 'Find an exponent vector that walks from the base curve to Alice’s public curve.',
    intro:
      'Exhibit 4 searched the 64 vectors of the key space for you. Now you write the search yourself in Python and measure how often it finds a working key. One curve can be written with many equations, and Alice does not publish the equation that your walk gives. So your program has to recognize one curve behind two equations. Any vector that reaches her curve works as her key.',
    rules:
      `Every game draws a new secret vector for Alice and publishes her curve with a new random equation of that curve. Your program may call oracle.act up to ${ACT_BUDGET} times. You win a game when the vector you return walks from the base curve to the same curve as Alice’s, checked with the lab’s isomorphism test over GF(419). An exception, a wrong return type, a broken rule of the game or a timeout stops the run as an error. It is never counted as a win.`,
    runtimeHint:
      'Every game starts your program again from the beginning, with a new Alice. Your Python runs inside this page, in a separate worker. A program that needs more than 4 seconds is stopped, and the next run starts clean.',
    traceHint:
      'This shows the oracle calls that your program made in the last game and what each call returned. The input of oracle.act has four numbers: A and B of the curve, then m and n of the vector. Alice’s secret vector is never sent to your program.',
    languages: ['python'],
    classroom: {
      title: 'A classroom experiment',
      steps: [
        'Predict how many of the 64 vectors can reach the same curve. Exhibit 4 says how many curves the 64 vectors reach.',
        'Run the starter without changing it. It returns (0, 0) and never wins. Explain why.',
        'Search all 64 vectors and compare each curve with Alice’s curve using ==. Explain why you still win no game.',
        'Compare j-invariants instead: j = 1728 · 4A³ / (4A³ + 27B²) modulo 419. In Python, dividing by d modulo 419 is multiplying by pow(d, -1, 419). Measure your success and explain the games that you lose.',
        'Compare curves with the u⁴ and u⁶ rule. Then load the meet-in-the-middle extension and compare how many calls the two programs need.',
      ],
      handIn: 'Hand in your program, the exported results and two sentences: why == finds nothing, and why equal j-invariants are not enough.',
    },
    defaultTrials: 10,
    maxTrials: 20,
    pythonKit: { href: 'isogeny-gate-python-kit.zip', label: 'Download the Python kit' },
    exportFilename: 'isogeny-gate-challenge.json',
    onMount: addNativeKitNotice,
  });
}
