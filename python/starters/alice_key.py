def recover(oracle) -> bytes:
    info = oracle.info()
    # A curve is a list of two numbers: [A, B] means y^2 = x^3 + A*x + B modulo 419.
    base = info["base_curve"]     # [0, 1], the base curve y^2 = x^3 + 1
    alice = info["alice_curve"]   # Alice's public curve
    print("base curve:   ", base)
    print("Alice's curve:", alice)

    # oracle.act(curve, [m, n]) takes m 5-isogeny steps and then n 7-isogeny steps from the
    # curve and returns the curve it reaches. Every call counts: a game allows 64 calls.
    reached = oracle.act(base, [1, 0])
    print("one 5-isogeny step from the base curve:", reached)

    # TODO: find a vector (m, n), each number from 0 to 7, that walks from the base curve
    # to Alice's curve, and return it as two bytes: bytes([m, n]).
    # For now this returns (0, 0), which stays on the base curve. Alice's curve is never that one.
    return bytes([0, 0])
