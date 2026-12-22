/**
 * Challenge game: find an exponent vector that walks from the base curve to Alice's public curve.
 *
 * Every game draws a new Alice with the lab's own key generation and publishes her curve with a
 * fresh random equation of its curve class. The student's program can apply the lab's real group
 * action through `oracle.act`. The answer is judged with the lab's `groupAction` and
 * `isIsomorphic`. Nothing here re-implements the isogeny arithmetic.
 */

import {
  createBudgetedGame,
  type KitJudgement,
  type KitLogEntry,
  type StudentGame,
  type WireValue,
} from 'crypto-lab-hidden-bit/experiments';

import { PARAMS, candidateAt, groupAction, keyGen, keySpaceSize, type KeyPair, type Secret } from '../csidh';
import { countPoints, isIsomorphic, jInvariant, mod, type Curve } from '../ec';

/** `oracle.info()` is free and returns the same values every time within one game. */
export const INFO_LIMIT = 8;
/** `oracle.act` may be called this often in one game: once for every vector in the key space. */
export const ACT_BUDGET = 64;
/** Each exponent of a vector is a whole number from 0 to this bound, as in exhibit 4's grid. */
export const MAX_EXPONENT = PARAMS.expBound;
/** The largest coefficient of a curve equation over GF(419). */
const MAX_COEFFICIENT = Number(PARAMS.p) - 1;

/** One Alice: her secret vector, the curve her walk reached, and the equation she publishes. */
export interface Alice {
  readonly secret: Secret;
  /** `groupAction(E0, secret)`: the equation the lab's walk produces. */
  readonly walked: Curve;
  /** The nonzero number u that turns the walked equation into the published one. */
  readonly scale: bigint;
  /** (u⁴·A, u⁶·B): another equation of the same curve class. */
  readonly published: Curve;
}

export interface AnswerEvaluation {
  /** The curve that the returned vector reaches from the base curve, with the lab's group action. */
  readonly reached: Curve;
  /** That curve has the same j-invariant as Alice's curve. It explains a loss and decides nothing. */
  readonly sameJInvariant: boolean;
  /** That curve and Alice's curve are the same curve over GF(419): the only win condition. */
  readonly sameCurveClass: boolean;
  /** The returned vector is the one Alice chose. It decides nothing. */
  readonly aliceOwnVector: boolean;
  readonly won: boolean;
}

const equationKey = (curve: Curve): string => `${mod(curve.a, curve.p)},${mod(curve.b, curve.p)}`;

let walkCache: ReadonlyMap<string, Secret> | undefined;

/** The equations that the vectors of the key space produce from the base curve, one for each vector. */
export function walkEquations(): ReadonlyMap<string, Secret> {
  if (!walkCache) {
    const equations = new Map<string, Secret>();
    for (let index = 0; index < keySpaceSize(PARAMS); index += 1) {
      const vector = candidateAt(index, PARAMS);
      equations.set(equationKey(groupAction(PARAMS.E0, vector, PARAMS)), vector);
    }
    walkCache = equations;
  }
  return walkCache;
}

/** The same curve written with another equation: (u⁴·A, u⁶·B) for a nonzero u. */
export function rescale(curve: Curve, u: bigint): Curve {
  const { p } = curve;
  const u2 = mod(u * u, p);
  return { a: mod(curve.a * u2 * u2, p), b: mod(curve.b * u2 * u2 * u2, p), p };
}

/** A uniform nonzero number modulo p, from the browser's cryptographic random source. */
function randomScale(): bigint {
  const range = MAX_COEFFICIENT;
  const limit = 65_536 - (65_536 % range);
  const word = new Uint16Array(1);
  do globalThis.crypto.getRandomValues(word); while (word[0]! >= limit);
  return BigInt(1 + (word[0]! % range));
}

/** Fixed random sources for tests. Real games use the lab's key generation and the browser's random source. */
export interface AliceSource {
  readonly keyPair?: () => KeyPair;
  readonly scale?: () => bigint;
}

/**
 * A new Alice. Her vector comes from the lab's key generation, drawn again while her curve is the
 * base curve itself. Her equation is drawn again while it is one of the 64 that the vectors of the
 * key space produce from the base curve, so comparing those equations never finds her curve.
 */
export function drawAlice(source: AliceSource = {}): Alice {
  const nextKey = source.keyPair ?? (() => keyGen(PARAMS));
  const nextScale = source.scale ?? randomScale;
  let pair = nextKey();
  while (isIsomorphic(pair.publicCurve, PARAMS.E0)) pair = nextKey();
  const taken = walkEquations();
  let scale: bigint;
  let published: Curve;
  do {
    scale = nextScale();
    published = rescale(pair.publicCurve, scale);
  } while (taken.has(equationKey(published)));
  return { secret: pair.secret, walked: pair.publicCurve, scale, published };
}

/** Judge one vector with the lab's group action and isomorphism test, condition by condition. */
export function evaluateAnswer(vector: Secret, alice: Alice): AnswerEvaluation {
  const reached = groupAction(PARAMS.E0, vector, PARAMS);
  const sameJInvariant = jInvariant(reached) === jInvariant(alice.published);
  const sameCurveClass = isIsomorphic(reached, alice.published);
  const aliceOwnVector = vector.length === alice.secret.length && vector.every((e, i) => e === alice.secret[i]);
  return { reached, sameJInvariant, sameCurveClass, aliceOwnVector, won: sameCurveClass };
}

const pair = (vector: readonly unknown[]): string => `(${vector.join(', ')})`;

/** Say what happened in plain words. */
export function explainAnswer(
  result: AnswerEvaluation,
  vector: Secret,
  alice: Alice,
): { readonly title: string; readonly detail: string } {
  const mine = pair(vector);
  if (result.won) {
    return {
      title: 'Alice’s curve reached',
      detail: result.aliceOwnVector
        ? `Your vector ${mine} walks from the base curve to Alice’s curve class. It is the vector Alice chose.`
        : `Your vector ${mine} walks from the base curve to Alice’s curve class. Alice chose ${pair(alice.secret)}, a different vector that reaches the same curve, so yours works as her key too.`,
    };
  }
  const reachedJ = jInvariant(result.reached);
  if (result.sameJInvariant) {
    return {
      title: 'A different curve with the same j-invariant',
      detail: `Your vector ${mine} reaches a curve with j-invariant ${reachedJ}, the same as Alice’s curve. It is still a different curve over GF(${PARAMS.p}): no u turns one equation into the other. Compare curve classes, not j-invariants.`,
    };
  }
  return {
    title: 'A different curve',
    detail: `Your vector ${mine} reaches a curve with j-invariant ${reachedJ}. Alice’s curve has j-invariant ${jInvariant(alice.published)}.`,
  };
}

const isWhole = (value: unknown, largest: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= largest;

/** The answer: exactly two bytes, each from 0 to 7. */
export function readVector(raw: unknown): Secret {
  if (Array.isArray(raw)) {
    throw new Error('recover(oracle) must return the vector as 2 bytes, but it returned a list. Write return bytes([m, n]).');
  }
  if (!(raw instanceof Uint8Array)) {
    throw new Error('recover(oracle) must return the vector as 2 bytes: return bytes([m, n]), with m 5-isogeny steps and n 7-isogeny steps.');
  }
  if (raw.length !== 2) {
    throw new Error(`recover(oracle) must return exactly 2 bytes, but it returned ${raw.length}. Write return bytes([m, n]).`);
  }
  const vector = Array.from(raw);
  if (vector.some((exponent) => exponent > MAX_EXPONENT)) {
    throw new Error(`Each exponent must be from 0 to ${MAX_EXPONENT}, as in the grid of exhibit 4, but your vector is ${pair(vector)}.`);
  }
  return vector;
}

/** The two arguments of `oracle.act`, checked in a fixed order. */
export function readActArguments(argument: unknown): { readonly curve: Curve; readonly vector: Secret } {
  const isList = (value: unknown): boolean => Array.isArray(value) || value instanceof Uint8Array;
  if (!Array.isArray(argument) || argument.length !== 2 || !argument.every(isList)) {
    throw new Error('Call oracle.act(curve, vector) with two arguments, such as oracle.act([0, 1], [3, 5]).');
  }
  const [curve, vector] = argument as [unknown, unknown];
  if (!Array.isArray(curve) || curve.length !== 2 || !curve.every((value) => isWhole(value, MAX_COEFFICIENT))) {
    throw new Error(`The curve must be a list of two whole numbers from 0 to ${MAX_COEFFICIENT}: [A, B] for y² = x³ + A·x + B.`);
  }
  const exponents = vector instanceof Uint8Array ? Array.from(vector) : vector;
  if (!Array.isArray(exponents) || exponents.length !== 2 || !exponents.every((value) => isWhole(value, MAX_EXPONENT))) {
    throw new Error(`The vector must be two whole numbers from 0 to ${MAX_EXPONENT}, such as [3, 5].`);
  }
  const [a, b] = curve as [number, number];
  const parsed: Curve = { a: BigInt(a), b: BigInt(b), p: PARAMS.p };
  if (mod(4n * parsed.a ** 3n + 27n * parsed.b ** 2n, PARAMS.p) === 0n) {
    throw new Error(`The equation y² = x³ + ${a}·x + ${b} is not an elliptic curve: 4A³ + 27B² is 0 modulo ${PARAMS.p}.`);
  }
  const points = countPoints(parsed);
  if (points !== PARAMS.p + 1n) {
    throw new Error(`oracle.act walks only on supersingular curves over GF(${PARAMS.p}), which have ${PARAMS.p + 1n} points. This curve has ${points} points.`);
  }
  return { curve: parsed, vector: exponents as number[] };
}

const curveList = (curve: Curve): number[] => [Number(curve.a), Number(curve.b)];

export interface AliceKeyOptions {
  /** A fixed Alice for tests. Real games always draw a new one. */
  readonly alice?: Alice;
}

/** One fresh game for the browser Challenge. */
export function createAliceKeyChallenge(options: AliceKeyOptions = {}): StudentGame<Secret> {
  const alice = options.alice ?? drawAlice();
  const info: WireValue = {
    p: Number(PARAMS.p),
    base_curve: curveList(PARAMS.E0),
    alice_curve: curveList(alice.published),
  };

  return createBudgetedGame<Secret>({
    budget: ACT_BUDGET,
    publicLimit: INFO_LIMIT,
    methods: {
      info: {
        counted: false,
        run(argument: unknown): WireValue {
          const empty = argument === null || argument === undefined || (Array.isArray(argument) && argument.length === 0);
          if (!empty) throw new Error('Call oracle.info() with nothing between the parentheses.');
          return info;
        },
      },
      act: {
        counted: true,
        run(argument: unknown): WireValue {
          const { curve, vector } = readActArguments(argument);
          return curveList(groupAction(curve, vector, PARAMS));
        },
      },
    },
    parseResult: readVector,
    judge(vector: Secret, log: readonly KitLogEntry[]): KitJudgement {
      const result = evaluateAnswer(vector, alice);
      return {
        won: result.won,
        ...explainAnswer(result, vector, alice),
        record: {
          exercise: 'alice-key',
          alice_vector: [...alice.secret],
          alice_walked_curve: curveList(alice.walked),
          scale_u: Number(alice.scale),
          alice_published_curve: curveList(alice.published),
          returned_vector: [...vector],
          reached_curve: curveList(result.reached),
          same_j_invariant: result.sameJInvariant,
          same_curve_class: result.sameCurveClass,
          alice_own_vector: result.aliceOwnVector,
          act_calls: log.filter((entry) => entry.method === 'act').length,
        },
      };
    },
  });
}
