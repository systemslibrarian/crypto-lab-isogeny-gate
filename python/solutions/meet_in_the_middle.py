P = 419


def curve_key(curve):
    """One label for all equations of a curve: the smallest pair (u^4 * A, u^6 * B)."""
    A, B = curve
    return min((A * pow(u, 4, P) % P, B * pow(u, 6, P) % P) for u in range(1, P))


def twist(curve):
    """The quadratic twist of y^2 = x^3 + A*x + B over GF(419) is y^2 = x^3 + A*x - B."""
    A, B = curve
    return [A, (-B) % P]


def recover(oracle) -> bytes:
    info = oracle.info()
    base, alice = info["base_curve"], info["alice_curve"]

    # Alice took m 5-isogeny steps and then n 7-isogeny steps from the base curve. So n
    # 7-isogeny steps BACK from her curve end where m 5-isogeny steps from the base curve end.
    # Forward walk: 0 to 7 of the 5-isogeny steps from the base curve (7 calls).
    forward = {curve_key(base): 0}
    curve = base
    for m in range(1, 8):
        curve = oracle.act(curve, [1, 0])
        forward.setdefault(curve_key(curve), m)

    # Backward walk: 0 to 7 of the 7-isogeny steps back from Alice's curve (at most 7 calls).
    # A forward step on the twist, twisted back, is a backward step on the curve.
    curve = twist(alice)
    for n in range(8):
        if n > 0:
            curve = oracle.act(curve, [0, 1])
        m = forward.get(curve_key(twist(curve)))
        if m is not None:
            return bytes([m, n])   # the two walks meet: (m, n) reaches Alice's curve
    return bytes([0, 0])
