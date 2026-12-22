"""The Isogeny Gate game: find a key for Alice's curve.

Alice picks a secret vector (m, n): m 5-isogeny steps and then n 7-isogeny steps, each number from 0
to 7, starting at the base curve y^2 = x^3 + 1 over GF(419). She publishes the curve she reaches,
written with a random equation of that curve. Your program returns a vector that walks from the
base curve to the same curve. Any such vector wins, also one that Alice did not choose.

This file is a separate Python version of the lab's curve arithmetic and of the game on the page.
It uses only the Python standard library.
"""

import random
from collections import namedtuple

EXERCISES = ("alice-key",)
P = 419
BASE_CURVE = (0, 1)
DEGREES = (5, 7)
MAX_EXPONENT = 7
INFO_LIMIT = 8
ACT_BUDGET = 64

Alice = namedtuple("Alice", "secret walked scale published")
Evaluation = namedtuple("Evaluation", "reached same_j_invariant same_curve_class alice_own_vector won")
Result = namedtuple("Result", "won title detail record")

_random = random.SystemRandom()


# ---- the field and the curve group ------------------------------------------------------------

def _inverse(value):
    return pow(value % P, P - 2, P)


def _add(first, second, curve):
    """Add two points of the curve. None is the point at infinity."""
    if first is None:
        return second
    if second is None:
        return first
    (x1, y1), (x2, y2) = first, second
    if x1 == x2:
        if (y1 + y2) % P == 0:
            return None
        slope = (3 * x1 * x1 + curve[0]) * _inverse(2 * y1) % P
    else:
        slope = (y2 - y1) * _inverse(x2 - x1) % P
    x3 = (slope * slope - x1 - x2) % P
    return x3, (slope * (x1 - x3) - y1) % P


def _multiply(k, point, curve):
    result = None
    while k:
        if k & 1:
            result = _add(result, point, curve)
        point = _add(point, point, curve)
        k >>= 1
    return result


def _square_root(n):
    """A square root modulo P, or None. P = 419 is 3 mod 4, so one power is enough."""
    n %= P
    if n == 0:
        return 0
    root = pow(n, (P + 1) // 4, P)
    return root if root * root % P == n else None


def count_points(curve):
    """#E(GF(419)), the point at infinity included."""
    a, b = curve
    total = 1
    for x in range(P):
        rhs = (x * x * x + a * x + b) % P
        if rhs == 0:
            total += 1
        elif pow(rhs, (P - 1) // 2, P) == 1:
            total += 2
    return total


def j_invariant(curve):
    a, b = curve
    a3 = a * a * a % P
    return 1728 * 4 * a3 * _inverse(4 * a3 + 27 * b * b) % P


def same_curve(first, second):
    """Two equations describe the same curve over GF(419) when A2 = u^4 A1 and B2 = u^6 B1 for some u."""
    return any(
        second[0] == first[0] * pow(u, 4, P) % P and second[1] == first[1] * pow(u, 6, P) % P
        for u in range(1, P)
    )


def isogeny_step(curve, degree):
    """One step of the given degree: Velu's formulas on the kernel of rational points of that order."""
    a, b = curve
    cofactor = (P + 1) // degree
    for _ in range(400):
        x = _random.randrange(P)
        y = _square_root(x * x * x + a * x + b)
        if y is None:
            continue
        kernel = _multiply(cofactor, (x, y), curve)
        if kernel is None or _multiply(degree, kernel, curve) is not None:
            continue
        v = w = 0
        point = kernel
        for _ in range((degree - 1) // 2):
            gx = (3 * point[0] * point[0] + a) % P
            gy = (-2 * point[1]) % P
            v = (v + 2 * gx) % P
            w = (w + gy * gy + point[0] * 2 * gx) % P
            point = _add(point, kernel, curve)
        return (a - 5 * v) % P, (b - 7 * w) % P
    raise RuntimeError(f"no rational point of order {degree} was found")


def group_action(curve, vector):
    """Walk vector[0] 5-isogeny steps and then vector[1] 7-isogeny steps."""
    for degree, steps in zip(DEGREES, vector):
        for _ in range(steps):
            curve = isogeny_step(curve, degree)
    return tuple(curve)


# ---- Alice --------------------------------------------------------------------------------------

_walks = None


def walk_equations():
    """The equations that the 64 vectors of the key space produce from the base curve."""
    global _walks
    if _walks is None:
        _walks = {group_action(BASE_CURVE, (a, b)): (a, b) for b in range(8) for a in range(8)}
    return _walks


def rescale(curve, u):
    return curve[0] * pow(u, 4, P) % P, curve[1] * pow(u, 6, P) % P


def draw_alice():
    """A new Alice: never on the base curve, and never published with one of the 64 walked equations."""
    while True:
        secret = (_random.randrange(8), _random.randrange(8))
        walked = group_action(BASE_CURVE, secret)
        if not same_curve(walked, BASE_CURVE):
            break
    while True:
        scale = _random.randrange(1, P)
        published = rescale(walked, scale)
        if published not in walk_equations():
            return Alice(secret, walked, scale, published)


# ---- the rules of the game ---------------------------------------------------------------------

def _whole(value, largest):
    """A whole number from 0 to largest. 3.0 counts, as on the page, where it arrives as 3."""
    if type(value) is float and value.is_integer():
        value = int(value)
    return type(value) is int and 0 <= value <= largest


def _number(value):
    return int(value) if type(value) is float else value


def read_vector(answer):
    if isinstance(answer, (list, tuple)):
        raise TypeError("recover(oracle) must return the vector as 2 bytes, but it returned a list. Write return bytes([m, n]).")
    if not isinstance(answer, bytes):
        raise TypeError("recover(oracle) must return the vector as 2 bytes: return bytes([m, n]), with m 5-isogeny steps and n 7-isogeny steps.")
    if len(answer) != 2:
        raise ValueError(f"recover(oracle) must return exactly 2 bytes, but it returned {len(answer)}. Write return bytes([m, n]).")
    if any(exponent > MAX_EXPONENT for exponent in answer):
        raise ValueError(f"Each exponent must be from 0 to {MAX_EXPONENT}, as in the grid of exhibit 4, but your vector is ({answer[0]}, {answer[1]}).")
    return answer[0], answer[1]


def read_act_arguments(argument):
    """The two arguments of act(), checked in the same order as on the page."""
    def is_list(value):
        return isinstance(value, (list, tuple, bytes))

    if not isinstance(argument, (list, tuple)) or len(argument) != 2 or not all(is_list(item) for item in argument):
        raise TypeError("Call oracle.act(curve, vector) with two arguments, such as oracle.act([0, 1], [3, 5]).")
    curve, vector = argument
    if isinstance(curve, bytes) or len(curve) != 2 or not all(_whole(value, P - 1) for value in curve):
        raise ValueError(f"The curve must be a list of two whole numbers from 0 to {P - 1}: [A, B] for y\u00b2 = x\u00b3 + A\u00b7x + B.")
    if len(vector) != 2 or not all(_whole(value, MAX_EXPONENT) for value in vector):
        raise ValueError(f"The vector must be two whole numbers from 0 to {MAX_EXPONENT}, such as [3, 5].")
    curve = tuple(_number(value) for value in curve)
    vector = tuple(_number(value) for value in vector)
    a, b = curve
    if (4 * a ** 3 + 27 * b ** 2) % P == 0:
        raise ValueError(f"The equation y\u00b2 = x\u00b3 + {a}\u00b7x + {b} is not an elliptic curve: 4A\u00b3 + 27B\u00b2 is 0 modulo {P}.")
    points = count_points(curve)
    if points != P + 1:
        raise ValueError(f"oracle.act walks only on supersingular curves over GF({P}), which have {P + 1} points. This curve has {points} points.")
    return curve, vector


def evaluate(vector, alice):
    reached = group_action(BASE_CURVE, vector)
    same_j = j_invariant(reached) == j_invariant(alice.published)
    same_class = same_curve(reached, alice.published)
    return Evaluation(reached, same_j, same_class, tuple(vector) == tuple(alice.secret), same_class)


def judge(vector, alice, act_calls=0):
    """Judge one vector and say what happened, with the same titles as the page."""
    result = evaluate(vector, alice)
    mine = f"({vector[0]}, {vector[1]})"
    if result.won:
        title = "Alice\u2019s curve reached"
        detail = f"Your vector {mine} walks from the base curve to Alice\u2019s curve class. " + (
            "It is the vector Alice chose."
            if result.alice_own_vector
            else f"Alice chose ({alice.secret[0]}, {alice.secret[1]}), a different vector that reaches the same curve, so yours works as her key too."
        )
    elif result.same_j_invariant:
        title = "A different curve with the same j-invariant"
        detail = (
            f"Your vector {mine} reaches a curve with j-invariant {j_invariant(result.reached)}, the same as Alice\u2019s curve. "
            f"It is still a different curve over GF({P}): no u turns one equation into the other. Compare curve classes, not j-invariants."
        )
    else:
        title = "A different curve"
        detail = f"Your vector {mine} reaches a curve with j-invariant {j_invariant(result.reached)}. Alice\u2019s curve has j-invariant {j_invariant(alice.published)}."
    record = {
        "exercise": "alice-key",
        "alice_vector": list(alice.secret),
        "alice_walked_curve": list(alice.walked),
        "scale_u": alice.scale,
        "alice_published_curve": list(alice.published),
        "returned_vector": list(vector),
        "reached_curve": list(result.reached),
        "same_j_invariant": result.same_j_invariant,
        "same_curve_class": result.same_curve_class,
        "alice_own_vector": result.alice_own_vector,
        "act_calls": act_calls,
    }
    return Result(result.won, title, detail, record)


class Game:
    """One fresh game. Your program receives this object as `oracle`."""

    def __init__(self, exercise="alice-key", alice=None):
        if exercise not in EXERCISES:
            raise ValueError(f"choose one of: {', '.join(EXERCISES)}")
        self._alice = alice or draw_alice()
        self._info_calls = 0
        self._act_calls = 0

    def info(self, *arguments):
        """The public values: the field size, the base curve and Alice's published curve."""
        self._info_calls += 1
        if self._info_calls > INFO_LIMIT:
            raise RuntimeError(f"This game allows at most {INFO_LIMIT} calls to its public helper oracles.")
        argument = arguments[0] if len(arguments) == 1 else list(arguments)
        if not (argument is None or (isinstance(argument, (list, tuple)) and not argument)):
            raise TypeError("Call oracle.info() with nothing between the parentheses.")
        return {"p": P, "base_curve": list(BASE_CURVE), "alice_curve": list(self._alice.published)}

    def act(self, *arguments):
        """act(curve, vector): walk vector[0] 5-isogeny steps and then vector[1] 7-isogeny steps from the curve."""
        self._act_calls += 1
        if self._act_calls > ACT_BUDGET:
            raise RuntimeError(
                f"Over budget: this game allows {ACT_BUDGET} oracle calls, and your program made call number "
                f"{self._act_calls} (oracle.act). The game ends as an error, never a win."
            )
        argument = arguments[0] if len(arguments) == 1 else list(arguments)
        curve, vector = read_act_arguments(argument)
        return list(group_action(curve, vector))

    def finish(self, answer):
        return judge(read_vector(answer), self._alice, self._act_calls)


def create_game(exercise="alice-key"):
    return Game(exercise)
