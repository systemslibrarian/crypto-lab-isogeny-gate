P = 419


def same_curve(e, f):
    """True when two equations describe the same curve over GF(419).

    y^2 = x^3 + A*x + B and y^2 = x^3 + A2*x + B2 are the same curve exactly when
    A2 = u^4 * A and B2 = u^6 * B for some u from 1 to 418. An equal j-invariant is not
    enough: a curve and its quadratic twist have the same j-invariant, but they are usually
    different curves over GF(419).
    """
    for u in range(1, P):
        if f[0] == e[0] * pow(u, 4, P) % P and f[1] == e[1] * pow(u, 6, P) % P:
            return True
    return False


def recover(oracle) -> bytes:
    info = oracle.info()
    base, alice = info["base_curve"], info["alice_curve"]

    # The key space has only 8 x 8 = 64 vectors, and a game allows 64 calls: try every one.
    for m in range(8):
        for n in range(8):
            reached = oracle.act(base, [m, n])
            # Alice published another equation of her curve, so compare curves, not equations.
            if same_curve(reached, alice):
                # Any vector that reaches her curve is a working key, not only the one she chose.
                return bytes([m, n])
    return bytes([0, 0])
