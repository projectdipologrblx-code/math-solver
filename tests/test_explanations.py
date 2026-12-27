import pathlib, unittest
exec((pathlib.Path(__file__).parent.parent / "src/engines/safe_math.py").read_text())

class E(unittest.TestCase):
    def test_quartic(self):
        answer, steps, ideas = solve_local_math("Solve x^4 + 2*x^3 - 13*x^2 - 14*x + 24 = 0")
        self.assertEqual(answer, "x = -4, x = -2, x = 1, x = 3")
        self.assertIn("(x - 3)", steps[1])
        self.assertIn("factor theorem", ideas[0])

    def test_repeated_and_every_command_has_ideas(self):
        self.assertIn("multiplicity 3", " ".join(solve_local_math("Solve (x-2)^3 = 0")[1]))
        for q in ("x + y = 1\nx - y = 1", "Integrate 2x", "Differentiate x^2", "Expand (x+1)^2", "Solve x = x + 1"):
            self.assertTrue(solve_local_math(q)[2], q)
