import pathlib, unittest
exec((pathlib.Path(__file__).parent.parent / "src/engines/safe_math.py").read_text())

class T(unittest.TestCase):
    def test_supported(self):
        for q, a in {"Solve 2x + 8 = 20": "x = 6", "Differentiate x^3 + 2x": "3*x**2 + 2",
                     "Integrate 2x": "x**2 + C", "Solve x = x + 1": "No solution", "2e": "2*E"}.items():
            self.assertEqual(solve_local_math(q)[0], a, q)

    def test_rejected(self):
        for q in ["__import__('os')", "x.__class__", "open(1)", "lambda: 1", "[1]*9", "9^9^9",
                  "((99^99)^99)^99", "1/0", "what is the area of a circle"]:
            with self.assertRaises(ValueError, msg=q):
                solve_local_math(q)

unittest.main()
