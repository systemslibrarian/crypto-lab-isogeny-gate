# Isogeny Gate Python kit

This kit plays the same game as the
[Challenge on the page](https://systemslibrarian.github.io/crypto-lab-isogeny-gate/#challenge),
on your own computer. You need Python 3.10 or newer. There is nothing to install.

Run only your own or trusted Python files. The native runner executes the selected file with your
local account’s permissions, including access to files and the network available to that account.

## Start here

1. Open `starters/alice_key.py` and read it. It prints the base curve, Alice's curve and one call
   to `oracle.act`.
2. Run it. It returns the vector (0, 0), so it wins no games yet.

   ```sh
   python3 run_game.py starters/alice_key.py
   ```

3. Change the program until it wins.

On Windows, type `py` instead of `python3`.

## The exercise

Alice picks a secret exponent vector (m, n): m 5-isogeny steps and then n 7-isogeny steps from
the base curve y² = x³ + 1 over GF(419). Each number is from 0 to 7. She publishes the curve she
reaches. Your program returns a vector that walks from the base curve to the same curve.

| Your program receives | It must return |
| --- | --- |
| `oracle.info()`: `{"p": 419, "base_curve": [0, 1], "alice_curve": [A, B]}` | the vector as two bytes: `bytes([m, n])` |
| `oracle.act(curve, [m, n])`: the curve that m 5-isogeny steps and then n 7-isogeny steps reach from `curve` | |

A curve `[A, B]` means y² = x³ + A·x + B modulo 419. You may call `oracle.info()` up to 8 times and
`oracle.act` up to 64 times per game, once for every vector of the key space.

You win a game when your vector walks from the base curve to Alice's curve. Any such vector
wins, also one that Alice did not choose: it works as her key too. Her curve is never the base
curve itself.

Alice publishes her curve with a random equation of that curve. It is never one of the 64
equations that the vectors give you from the base curve. Two equations y² = x³ + A·x + B and
y² = x³ + A′·x + B′ describe the same curve over GF(419) when A′ = u⁴·A and B′ = u⁶·B, modulo
419, for some u from 1 to 418. Two different curves can still have the same j-invariant, for
example a curve and its quadratic twist y² = x³ + A·x − B. The formula is
j = 1728 · 4A³ / (4A³ + 27B²) modulo 419.

`run_game.py` prints what happened in each game, then your success rate with a 95% interval.
Add `--trials 20` to play more games.

Your program runs in a separate Python process. The runner keeps the game state and exposes the
oracle methods through the classroom interface. The file you select still runs with your local
account’s permissions, including its access to files and the network. Run only your own or
trusted Python files.

Your program may use 4 seconds for each game. An error, a broken rule or more time than that ends
the whole run. Stopped games are excluded from the win and loss counts.

## What is in the kit

- `starters/alice_key.py`: the program for you to finish.
- `solutions/alice_key.py`: one worked answer that tries all 64 vectors. Try it yourself first.
- `solutions/meet_in_the_middle.py`: the same answer with at most 14 calls instead of 64.
- `oracle.py`: the curve arithmetic, Alice and the rules of the game.
- `run_game.py`: plays the games and counts the wins.
- `labkit/separate_process.py`: runs your program in its own process.
- `labkit/`: small helper functions. You do not need to read them.
- `tests/` and `fixtures/`: checks for the kit itself. Run them with
  `python3 -m unittest discover -s tests`.

The curves here are tiny teaching examples: 64 vectors reach only 27 curves. Real CSIDH uses
far larger numbers, where no search like this one can finish.
