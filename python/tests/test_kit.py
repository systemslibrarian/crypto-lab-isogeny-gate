"""Checks for the take-home kit. Run from this folder's parent: python3 -m unittest discover -s tests"""

import contextlib
import io
import json
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.dont_write_bytecode = True

import oracle  # noqa: E402
import run_game  # noqa: E402

FIXTURE = json.loads((ROOT / "fixtures" / "alice-key.json").read_text(encoding="utf-8"))
EXAMPLE = FIXTURE["example"]
VECTORS = [tuple(map(int, key.split(","))) for key in FIXTURE["walks"]]
ALICE = oracle.Alice(tuple(EXAMPLE["alice_vector"]), tuple(EXAMPLE["walked_curve"]), EXAMPLE["u"], tuple(EXAMPLE["published_curve"]))


def name(vector):
    return f"{vector[0]},{vector[1]}"


def twist(curve):
    return curve[0], (-curve[1]) % oracle.P


class ArithmeticTests(unittest.TestCase):
    def test_the_independent_walks_and_classes_are_reproduced(self):
        for vector in VECTORS:
            reached = oracle.group_action(oracle.BASE_CURVE, vector)
            self.assertEqual(list(reached), FIXTURE["walks"][name(vector)], vector)
            self.assertEqual(oracle.j_invariant(reached), FIXTURE["j"][name(vector)], vector)
            self.assertEqual(oracle.count_points(reached), oracle.P + 1)
        self.assertEqual(len(oracle.walk_equations()), FIXTURE["distinct_equations"])
        first = {}
        for vector in VECTORS:
            position = FIXTURE["class_position"][name(vector)]
            first.setdefault(position, vector)
            self.assertTrue(oracle.same_curve(FIXTURE["walks"][name(first[position])], FIXTURE["walks"][name(vector)]))
        self.assertEqual(len(first), FIXTURE["distinct_classes"])
        curves = [FIXTURE["walks"][name(vector)] for vector in first.values()]
        for i, one in enumerate(curves):
            for other in curves[i + 1:]:
                self.assertFalse(oracle.same_curve(one, other))

    def test_a_step_on_the_twist_is_the_same_step_backwards(self):
        for step in FIXTURE["backward_steps"]:
            self.assertEqual(list(twist(oracle.group_action(twist(step["curve"]), (0, 1)))), step["back_7"])
            self.assertEqual(list(twist(oracle.group_action(twist(step["curve"]), (1, 0)))), step["back_5"])


class GameTests(unittest.TestCase):
    def test_the_fixture_example_is_judged_as_the_independent_calculation_requires(self):
        self.assertEqual(oracle.rescale(ALICE.walked, ALICE.scale), ALICE.published)
        for vector in VECTORS:
            result = oracle.evaluate(vector, ALICE)
            self.assertEqual(result.won, name(vector) in EXAMPLE["winning_vectors"], vector)
            self.assertEqual(result.same_j_invariant and not result.won, name(vector) in EXAMPLE["same_j_other_class_vectors"], vector)

    def test_each_outcome_has_its_own_title(self):
        def title(vector):
            return oracle.judge(vector, ALICE).title

        self.assertEqual(title((2, 4)), "Alice\u2019s curve reached")
        self.assertEqual(title((3, 7)), "Alice\u2019s curve reached")
        self.assertIn("Alice chose (2, 4), a different vector", oracle.judge((3, 7), ALICE).detail)
        self.assertEqual(title((5, 1)), "A different curve with the same j-invariant")
        self.assertEqual(title((0, 0)), "A different curve")
        self.assertIn("j-invariant 98, the same as Alice\u2019s curve", oracle.judge((5, 1), ALICE).detail)
        self.assertIn("j-invariant 0. Alice\u2019s curve has j-invariant 98.", oracle.judge((0, 0), ALICE).detail)

    def test_every_alice_is_new_and_never_on_a_walked_equation(self):
        alices = [oracle.draw_alice() for _ in range(30)]
        self.assertGreater(len({alice.secret for alice in alices}), 5)
        self.assertGreater(len({alice.scale for alice in alices}), 5)
        for alice in alices:
            self.assertTrue(oracle.same_curve(alice.walked, alice.published))
            self.assertNotIn(alice.published, oracle.walk_equations())
            self.assertFalse(oracle.same_curve(alice.walked, oracle.BASE_CURVE))
        facts = oracle.Game(alice=ALICE).info()
        self.assertEqual(facts, {"p": 419, "base_curve": [0, 1], "alice_curve": EXAMPLE["published_curve"]})

    def test_wrong_answers_wrong_arguments_and_extra_calls_stop_the_game(self):
        game = oracle.Game(alice=ALICE)
        self.assertTrue(game.finish(bytes([3, 7])).won)
        for wrong, says in (
            ([2, 4], "returned a list"), ((2, 4), "returned a list"), ("2,4", "as 2 bytes: return bytes"),
            (24, "as 2 bytes: return bytes"), (bytes([2]), "exactly 2 bytes"), (bytes([2, 4, 0]), "exactly 2 bytes"),
            (bytes([8, 0]), "from 0 to 7"),
        ):
            with self.assertRaisesRegex((TypeError, ValueError), says):
                oracle.Game(alice=ALICE).finish(wrong)
        for arguments, says in (
            (([0, 1],), "with two arguments"), (([0, 1], [3, 5], [1, 0]), "with two arguments"),
            ((5, [3, 5]), "with two arguments"), ((), "with two arguments"),
            (([0, 419], [3, 5]), "The curve must be"), (([0, True], [3, 5]), "The curve must be"),
            ((bytes([0, 1]), [3, 5]), "The curve must be"), (([0, 1.5], [3, 5]), "The curve must be"),
            (([0, 1], [8, 0]), "The vector must be"), (([0, 1], [False, 1]), "The vector must be"),
            (([0, 1], bytes([0, 8])), "The vector must be"), (([0, 1], [-1, 0]), "The vector must be"),
            (([0, 1, 0], [3, 5]), "The curve must be"), (([0, 1], [0, 0, 0]), "The vector must be"),
            (([0, 0], [1, 0]), "is not an elliptic curve"),
            (([1, 1], [1, 0]), "only on supersingular curves"),
        ):
            with self.assertRaisesRegex((TypeError, ValueError), says):
                oracle.Game(alice=ALICE).act(*arguments)
        self.assertEqual(oracle.Game(alice=ALICE).act((0.0, 1.0), bytes([2, 4])), list(ALICE.walked))
        with self.assertRaisesRegex(TypeError, "nothing between the parentheses"):
            oracle.Game(alice=ALICE).info("again")
        busy = oracle.Game(alice=ALICE)
        for _ in range(oracle.INFO_LIMIT):
            busy.info()
        with self.assertRaisesRegex(RuntimeError, "at most 8 calls"):
            busy.info()
        spender = oracle.Game(alice=ALICE)
        for _ in range(oracle.ACT_BUDGET):
            spender.act([0, 1], [0, 0])
        with self.assertRaisesRegex(RuntimeError, "this game allows 64 oracle calls"):
            spender.act([0, 1], [0, 0])

    def test_the_oracle_offers_info_and_act_and_nothing_else(self):
        handle, errors = run_game.open_oracle(oracle.Game(alice=ALICE))
        self.assertEqual(repr(handle), "<oracle: act, info>")
        with self.assertRaises(AttributeError):
            handle.finish(bytes([2, 4]))
        with self.assertRaises(ValueError):
            handle.act([0, 1], [9, 0])
        with self.assertRaises(ValueError):
            handle.act([0, 1], [1, 0])  # the first broken rule ends the game
        self.assertEqual(len(errors), 1)


class ProgramTests(unittest.TestCase):
    def test_solutions_win_and_the_control_and_starter_do_not(self):
        solution = (ROOT / "solutions" / "alice_key.py").read_text(encoding="utf-8")
        control = solution.replace("if same_curve(reached, alice):", "if reached == alice:")
        self.assertNotEqual(control, solution)
        programs = {"solution": solution, "control": control,
                    "meet": (ROOT / "solutions" / "meet_in_the_middle.py").read_text(encoding="utf-8"),
                    "starter": (ROOT / "starters" / "alice_key.py").read_text(encoding="utf-8")}
        for label, source in programs.items():
            namespace = {}
            exec(compile(source, label, "exec"), namespace)
            for _ in range(3):
                game = oracle.create_game("alice-key")
                handle, errors = run_game.open_oracle(game)
                with contextlib.redirect_stdout(io.StringIO()):
                    answer = namespace["recover"](handle)
                self.assertEqual(errors, [])
                result = game.finish(run_game.as_sent(answer))
                self.assertEqual(result.won, label in ("solution", "meet"), label)
                if label == "meet":
                    self.assertLessEqual(result.record["act_calls"], 14)
                if label == "control":
                    self.assertTrue(result.title.startswith("A different curve"))

    def test_the_command_line_counts_wins(self):
        for folder, name_, line in (
            ("solutions", "alice_key.py", "alice-key: 2/2 wins"),
            ("solutions", "meet_in_the_middle.py", "alice-key: 2/2 wins"),
            ("starters", "alice_key.py", "alice-key: 0/2 wins"),
        ):
            command = [sys.executable, "-B", str(ROOT / "run_game.py"), str(ROOT / folder / name_), "--trials", "2"]
            done = subprocess.run(command, capture_output=True, text=True, check=True, cwd=ROOT)
            self.assertIn(line, done.stdout)


if __name__ == "__main__":
    unittest.main()
