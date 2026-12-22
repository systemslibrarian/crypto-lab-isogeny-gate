import { readFileSync } from 'node:fs';
import type { StudentGame } from 'crypto-lab-hidden-bit/experiments';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PARAMS, deriveShared, groupAction, type KeyPair, type Secret } from '../csidh';
import { isIsomorphic, jInvariant, mod, type Curve } from '../ec';
import {
  ACT_BUDGET,
  INFO_LIMIT,
  MAX_EXPONENT,
  createAliceKeyChallenge,
  drawAlice,
  evaluateAnswer,
  explainAnswer,
  readActArguments,
  readVector,
  rescale,
  walkEquations,
  type Alice,
} from './alice-key';

/** Values from an independent script: full point enumeration and Vélu sums over the whole kernel. */
const fixture = JSON.parse(
  readFileSync(new URL('../../python/fixtures/alice-key.json', import.meta.url), 'utf8'),
) as {
  walks: Record<string, [number, number]>;
  class_position: Record<string, number>;
  j: Record<string, number>;
  cycle_lengths: Record<'5' | '7', number>;
  distinct_classes: number;
  distinct_j: number;
  distinct_equations: number;
  base_class_vectors: string[];
  backward_steps: { curve: [number, number]; back_7: [number, number]; back_5: [number, number] }[];
  example: {
    alice_vector: [number, number];
    walked_curve: [number, number];
    u: number;
    published_curve: [number, number];
    published_j: number;
    winning_vectors: string[];
    same_j_other_class_vectors: string[];
  };
};

const curve = ([a, b]: readonly number[]): Curve => ({ a: BigInt(a!), b: BigInt(b!), p: PARAMS.p });
const list = (c: Curve): number[] => [Number(c.a), Number(c.b)];
const twist = (c: Curve): Curve => ({ a: c.a, b: mod(-c.b, c.p), p: c.p });
const VECTORS: Secret[] = Object.keys(fixture.walks).map((key) => key.split(',').map(Number));
const name = (vector: Secret): string => vector.join(',');

const example = fixture.example;
const fixtureAlice: Alice = {
  secret: example.alice_vector,
  walked: curve(example.walked_curve),
  scale: BigInt(example.u),
  published: curve(example.published_curve),
};

type Info = { p: number; base_curve: number[]; alice_curve: number[] };
const info = async (game: StudentGame<Secret>): Promise<Info> => await game.oracles.info(null) as unknown as Info;
const act = async (game: StudentGame<Secret>, from: readonly number[], vector: Secret): Promise<number[]> =>
  await game.oracles.act([[...from], [...vector]]) as unknown as number[];
const sameCurve = (e: readonly number[], f: readonly number[]): boolean => isIsomorphic(curve(e), curve(f));

/** The worked solution: every vector of the key space, compared as curves. */
async function searchEveryVector(game: StudentGame<Secret>, compare = sameCurve): Promise<Secret> {
  const { base_curve: base, alice_curve: alice } = await info(game);
  for (let a = 0; a <= MAX_EXPONENT; a += 1) {
    for (let b = 0; b <= MAX_EXPONENT; b += 1) {
      if (compare(await act(game, base, [a, b]), alice)) return [a, b];
    }
  }
  return [0, 0];
}

/** The worked extension: forward 5-steps from the base curve meet backward 7-steps from Alice's curve. */
async function meetInTheMiddle(game: StudentGame<Secret>): Promise<Secret> {
  const { base_curve: base, alice_curve: alice } = await info(game);
  const left: number[][] = [base];
  for (let a = 1; a <= MAX_EXPONENT; a += 1) left.push(await act(game, left[a - 1]!, [1, 0]));
  let right = list(twist(curve(alice)));
  for (let b = 0; b <= MAX_EXPONENT; b += 1) {
    if (b > 0) right = await act(game, right, [0, 1]);
    const a = left.findIndex((c) => sameCurve(c, list(twist(curve(right)))));
    if (a >= 0) return [a, b];
  }
  return [0, 0];
}

describe('Alice key Challenge', () => {
  afterEach(() => vi.restoreAllMocks());

  it('pins the budget, the free info calls and what info() discloses', async () => {
    expect([INFO_LIMIT, ACT_BUDGET, MAX_EXPONENT]).toEqual([8, 64, 7]);
    const game = createAliceKeyChallenge({ alice: fixtureAlice });
    expect(await info(game)).toEqual({ p: 419, base_curve: [0, 1], alice_curve: example.published_curve });
  });

  it('reproduces the independent walks, curve classes and backward steps', () => {
    for (const vector of VECTORS) {
      const reached = groupAction(PARAMS.E0, vector, PARAMS);
      expect(list(reached), name(vector)).toEqual(fixture.walks[name(vector)]);
      expect(Number(jInvariant(reached))).toBe(fixture.j[name(vector)]);
    }
    expect(walkEquations().size).toBe(fixture.distinct_equations);
    // One vector per class position, and the classes are exactly the positions of the fixture.
    const first = new Map<number, Secret>();
    for (const vector of VECTORS) {
      const position = fixture.class_position[name(vector)]!;
      if (!first.has(position)) first.set(position, vector);
      expect(sameCurve(fixture.walks[name(first.get(position)!)]!, fixture.walks[name(vector)]!)).toBe(true);
    }
    expect(first.size).toBe(fixture.distinct_classes);
    const representatives = [...first.values()].map((vector) => fixture.walks[name(vector)]!);
    for (let i = 0; i < representatives.length; i += 1) {
      for (let k = i + 1; k < representatives.length; k += 1) {
        expect(sameCurve(representatives[i]!, representatives[k]!)).toBe(false);
      }
    }
    expect(VECTORS.filter((vector) => isIsomorphic(groupAction(PARAMS.E0, vector), PARAMS.E0)).map(name))
      .toEqual(fixture.base_class_vectors);
    // Twist, one forward step, twist back: the same equations as the independent script.
    for (const step of fixture.backward_steps) {
      expect(list(twist(groupAction(twist(curve(step.curve)), [0, 1])))).toEqual(step.back_7);
      expect(list(twist(groupAction(twist(curve(step.curve)), [1, 0])))).toEqual(step.back_5);
      expect(sameCurve(list(groupAction(curve(step.back_7), [0, 1])), step.curve)).toBe(true);
    }
  });

  it('judges the fixture example as the independent calculation requires', () => {
    expect(list(rescale(fixtureAlice.walked, fixtureAlice.scale))).toEqual(example.published_curve);
    for (const vector of VECTORS) {
      const result = evaluateAnswer(vector, fixtureAlice);
      expect(result.won, name(vector)).toBe(example.winning_vectors.includes(name(vector)));
      expect(result.sameJInvariant && !result.won).toBe(example.same_j_other_class_vectors.includes(name(vector)));
      expect(list(result.reached)).toEqual(fixture.walks[name(vector)]);
    }
    // Every winning vector works as Alice's key: with any Bob it gives the shared curve class that hers gives.
    for (const bob of [[0, 0], [5, 6], [7, 1]]) {
      const bobPublic = groupAction(PARAMS.E0, bob);
      const shared = deriveShared(example.alice_vector, bobPublic);
      for (const key of example.winning_vectors) {
        expect(isIsomorphic(deriveShared(key.split(',').map(Number), bobPublic), shared), `${key} with ${name(bob)}`).toBe(true);
      }
    }
  });

  it('is won by the class search and by meeting in the middle, never by comparing equations', async () => {
    for (let trial = 0; trial < 3; trial += 1) {
      const game = createAliceKeyChallenge();
      expect(await game.finish(game.parseResult(Uint8Array.from(await searchEveryVector(game)))))
        .toMatchObject({ won: true, title: 'Alice’s curve reached' });

      const meet = createAliceKeyChallenge();
      const answer = await meetInTheMiddle(meet);
      const outcome = await meet.finish(meet.parseResult(Uint8Array.from(answer)));
      expect(outcome).toMatchObject({ won: true, title: 'Alice’s curve reached' });
      expect((outcome.record as { act_calls: number }).act_calls).toBeLessThanOrEqual(14);

      const control = createAliceKeyChallenge();
      const equal = (e: readonly number[], f: readonly number[]): boolean => e[0] === f[0] && e[1] === f[1];
      const lost = await control.finish(control.parseResult(Uint8Array.from(await searchEveryVector(control, equal))));
      expect(lost.won).toBe(false);
      expect(lost.title).toMatch(/^A different curve/);
    }
  });

  it('draws a new Alice and a new equation for every game', () => {
    const alices = Array.from({ length: 30 }, () => drawAlice());
    expect(new Set(alices.map((alice) => name(alice.secret))).size).toBeGreaterThan(5);
    expect(new Set(alices.map((alice) => alice.scale)).size).toBeGreaterThan(5);
    for (const alice of alices) {
      expect(isIsomorphic(alice.published, alice.walked)).toBe(true);
      expect(walkEquations().has(list(alice.published).join(','))).toBe(false);
      expect(isIsomorphic(alice.walked, PARAMS.E0)).toBe(false);
      expect(list(alice.walked)).toEqual(fixture.walks[name(alice.secret)]);
    }
    // A key on the base curve is drawn again, and so is an equation that a walk produces.
    const keys: KeyPair[] = [
      { secret: [1, 3], publicCurve: groupAction(PARAMS.E0, [1, 3]) },
      { secret: [2, 4], publicCurve: groupAction(PARAMS.E0, [2, 4]) },
    ];
    const scales = [1n, 418n, 2n];
    const drawn = drawAlice({ keyPair: () => keys.shift()!, scale: () => scales.shift()! });
    expect(drawn).toEqual(fixtureAlice);
  });

  it('draws the scale uniformly from 1 to 418', () => {
    // 65,208 = 156 · 418 words are used and the rest are drawn again, so no scale is more likely than another.
    const words = [65_209, 65_535, 417, 0, 65_207, 418, 2];
    const random = vi.spyOn(globalThis.crypto, 'getRandomValues').mockImplementation((array) => {
      (array as Uint16Array)[0] = words.shift()!;
      return array;
    });
    const keyPair = (): KeyPair => ({ secret: [2, 4], publicCurve: groupAction(PARAMS.E0, [2, 4]) });
    // 65,209 and 65,535 are refused; the words 417, 0, 65,207 and 418 are the scales 418, 1, 418 and 1, which
    // give Alice's walked equation; the word 2 is the scale 3.
    expect(drawAlice({ keyPair }).scale).toBe(3n);
    expect(random).toHaveBeenCalledTimes(7);
  });

  it('wins exactly when the reached curve is Alice’s curve class', () => {
    const outcome = (vector: Secret) => {
      const { sameJInvariant, sameCurveClass, aliceOwnVector, won } = evaluateAnswer(vector, fixtureAlice);
      return { sameJInvariant, sameCurveClass, aliceOwnVector, won };
    };
    expect(outcome([2, 4])).toEqual({ sameJInvariant: true, sameCurveClass: true, aliceOwnVector: true, won: true });
    expect(outcome([1, 1])).toEqual({ sameJInvariant: true, sameCurveClass: true, aliceOwnVector: false, won: true });
    expect(outcome([3, 7])).toEqual({ sameJInvariant: true, sameCurveClass: true, aliceOwnVector: false, won: true });
    // The quadratic twist of Alice's curve has her j-invariant and is a different curve.
    expect(outcome([5, 1])).toEqual({ sameJInvariant: true, sameCurveClass: false, aliceOwnVector: false, won: false });
    expect(outcome([0, 0])).toEqual({ sameJInvariant: false, sameCurveClass: false, aliceOwnVector: false, won: false });
    // Alice's own walked equation is not what she published, and it still counts as her curve.
    expect(list(fixtureAlice.walked)).not.toEqual(list(fixtureAlice.published));
  });

  it('names what happened in plain words', () => {
    const say = (vector: Secret): string => {
      const { title, detail } = explainAnswer(evaluateAnswer(vector, fixtureAlice), vector, fixtureAlice);
      return `${title}: ${detail}`;
    };
    expect(say([2, 4])).toBe('Alice’s curve reached: Your vector (2, 4) walks from the base curve to Alice’s curve class. It is the vector Alice chose.');
    expect(say([3, 7])).toBe('Alice’s curve reached: Your vector (3, 7) walks from the base curve to Alice’s curve class. Alice chose (2, 4), a different vector that reaches the same curve, so yours works as her key too.');
    expect(say([5, 1])).toBe(`A different curve with the same j-invariant: Your vector (5, 1) reaches a curve with j-invariant ${example.published_j}, the same as Alice’s curve. It is still a different curve over GF(419): no u turns one equation into the other. Compare curve classes, not j-invariants.`);
    expect(say([0, 0])).toBe(`A different curve: Your vector (0, 0) reaches a curve with j-invariant 0. Alice’s curve has j-invariant ${example.published_j}.`);
  });

  it('stops the game on a wrong answer, a wrong argument or too many calls', async () => {
    expect(readVector(Uint8Array.of(2, 4))).toEqual([2, 4]);
    expect(readVector(Uint8Array.of(0, 7))).toEqual([0, 7]);
    expect(() => readVector([2, 4])).toThrow('must return the vector as 2 bytes, but it returned a list. Write return bytes([m, n]).');
    for (const wrong of ['2,4', 24, null, { a: 2 }]) {
      expect(() => readVector(wrong)).toThrow('must return the vector as 2 bytes: return bytes([m, n])');
    }
    expect(() => readVector(Uint8Array.of(2))).toThrow('must return exactly 2 bytes, but it returned 1.');
    expect(() => readVector(Uint8Array.of(2, 4, 0))).toThrow('must return exactly 2 bytes, but it returned 3.');
    expect(() => readVector(Uint8Array.of(8, 0))).toThrow('Each exponent must be from 0 to 7, as in the grid of exhibit 4, but your vector is (8, 0).');
    expect(() => readVector(Uint8Array.of(0, 8))).toThrow('your vector is (0, 8).');

    expect(readActArguments([[0, 1], [3, 5]])).toEqual({ curve: PARAMS.E0, vector: [3, 5] });
    expect(readActArguments([[418, 0], Uint8Array.of(7, 0)]).vector).toEqual([7, 0]);
    const rules: [unknown, string][] = [
      [[0, 1], 'Call oracle.act(curve, vector) with two arguments'],
      [[[0, 1]], 'Call oracle.act(curve, vector) with two arguments'],
      [[[0, 1], [3, 5], 7], 'Call oracle.act(curve, vector) with two arguments'],
      [[[0, 1], [3, 5], [1, 0]], 'Call oracle.act(curve, vector) with two arguments'],
      [[5, [3, 5]], 'Call oracle.act(curve, vector) with two arguments'],
      [[], 'Call oracle.act(curve, vector) with two arguments'],
      [[[0, 419], [3, 5]], 'The curve must be a list of two whole numbers from 0 to 418'],
      [[[0, -1], [3, 5]], 'The curve must be a list of two whole numbers from 0 to 418'],
      [[[0, 1.5], [3, 5]], 'The curve must be a list of two whole numbers from 0 to 418'],
      [[[0, true], [3, 5]], 'The curve must be a list of two whole numbers from 0 to 418'],
      [[[0, 1, 0], [3, 5]], 'The curve must be a list of two whole numbers from 0 to 418'],
      [[[1], [3, 5]], 'The curve must be a list of two whole numbers from 0 to 418'],
      [[Uint8Array.of(0, 1), [3, 5]], 'The curve must be a list of two whole numbers from 0 to 418'],
      [[[0, 1], [8, 0]], 'The vector must be two whole numbers from 0 to 7, such as [3, 5].'],
      [[[0, 1], [0, 0, 0]], 'The vector must be two whole numbers from 0 to 7'],
      [[[0, 1], [-1, 0]], 'The vector must be two whole numbers from 0 to 7'],
      [[[0, 1], Uint8Array.of(0, 8)], 'The vector must be two whole numbers from 0 to 7'],
      [[[0, 1], [false, 1]], 'The vector must be two whole numbers from 0 to 7'],
      [[[419, 0], [3, 5]], '[A, B] for y² = x³ + A·x + B.'],
      [[[0, 0], [1, 0]], 'The equation y² = x³ + 0·x + 0 is not an elliptic curve: 4A³ + 27B² is 0 modulo 419.'],
      [[[1, 1], [1, 0]], 'oracle.act walks only on supersingular curves over GF(419), which have 420 points. This curve has'],
    ];
    for (const [argument, says] of rules) expect(() => readActArguments(argument), JSON.stringify(argument)).toThrow(says);

    const game = createAliceKeyChallenge({ alice: fixtureAlice });
    await expect(game.oracles.info('again')).rejects.toThrow('Call oracle.info() with nothing between the parentheses.');
    await expect(game.oracles.info(null)).rejects.toThrow(/ended/);

    const busy = createAliceKeyChallenge({ alice: fixtureAlice });
    for (let call = 0; call < INFO_LIMIT; call += 1) await busy.oracles.info(null);
    await expect(busy.oracles.info(null)).rejects.toThrow('at most 8 calls');

    const spender = createAliceKeyChallenge({ alice: fixtureAlice });
    for (let call = 0; call < ACT_BUDGET; call += 1) await act(spender, [0, 1], [0, 0]);
    await expect(act(spender, [0, 1], [0, 0])).rejects.toThrow('this game allows 64 oracle calls');
  });

  it('records Alice, the answer and the decision after the game', async () => {
    const game = createAliceKeyChallenge({ alice: fixtureAlice });
    await info(game);
    await act(game, [0, 1], [2, 4]);
    const outcome = await game.finish(game.parseResult(Uint8Array.of(3, 7)));
    expect(outcome.record).toEqual({
      exercise: 'alice-key',
      alice_vector: [2, 4],
      alice_walked_curve: example.walked_curve,
      scale_u: 2,
      alice_published_curve: example.published_curve,
      returned_vector: [3, 7],
      reached_curve: fixture.walks['3,7'],
      same_j_invariant: true,
      same_curve_class: true,
      alice_own_vector: false,
      act_calls: 1,
    });
    expect(outcome.queries).toEqual([
      { method: 'info (public)', input: 'null', output: `p: 419 ; base_curve: 0 , 1 ; alice_curve: ${example.published_curve.join(' , ')}` },
      { method: 'act', input: '0 , 1 , 2 , 4', output: example.walked_curve.join(' , ') },
    ]);
  });

  it('measures the chance of the shortcuts that miss the idea (statistics, owns no mutation)', () => {
    // Every Alice that a game can draw: the 61 vectors whose curve is not the base curve.
    const alices = VECTORS.filter((vector) => !fixture.base_class_vectors.includes(name(vector)));
    expect(alices).toHaveLength(61);
    let byJ = 0;
    for (const secret of alices) {
      const alice: Alice = { secret, walked: curve(fixture.walks[name(secret)]!), scale: 1n, published: curve(fixture.walks[name(secret)]!) };
      const firstSameJ = VECTORS.find((vector) => fixture.j[name(vector)] === fixture.j[name(secret)])!;
      if (evaluateAnswer(firstSameJ, alice).won) byJ += 1;
    }
    // Comparing j-invariants instead of curves, with m in the outer loop, finds Alice's curve 32 times in 61.
    expect(byJ).toBe(32);
    // A plain search that stops after 14 calls tests 15 vectors. In exhibit 4's order (m changes fastest) it
    // finds Alice’s curve for 39 of the 61 Alices, with m in the outer loop for 22: about a third to two thirds.
    const plain = (order: Secret[]): number => alices.filter((secret) => order.slice(0, 15)
      .some((vector) => fixture.class_position[name(vector)] === fixture.class_position[name(secret)])).length;
    const exhibitOrder = Array.from({ length: 64 }, (_, index): Secret => [index % 8, Math.floor(index / 8)]);
    expect([plain(exhibitOrder), plain(VECTORS)]).toEqual([39, 22]);
    expect(fixture.cycle_lengths).toEqual({ 5: 9, 7: 27 });
    expect([fixture.distinct_classes, fixture.distinct_j]).toEqual([27, 14]);
  });
});
