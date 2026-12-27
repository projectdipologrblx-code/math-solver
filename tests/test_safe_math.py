import pathlib, unittest
exec((pathlib.Path(__file__).parent.parent / "src/engines/safe_math.py").read_text())

class T(unittest.TestCase):
    def test_supported(self):
        for q, a in {"Solve 2x + 8 = 20": "x = 6", "Differentiate x^3 + 2x": "3*x^2 + 2",
                     "Integrate 2x": "x^2 + C", "Solve x = x + 1": "No solution", "2e": "2*e"}.items():
            self.assertEqual(solve_local_math(q)[0], a, q)

    def test_new_operations(self):
        for q, a in {
            "2x + 3y = 17\n5x - 2y = 4": "x = 46/19 (≈ 2.421052632), y = 77/19 (≈ 4.052631579)",
            "Solve x + y = 5, x - y = 1": "x = 3, y = 2",
            "Solve x + y = 3 and x - y = 1 by substitution": "x = 2, y = 1",
            "Solve x+y+z=6; 2y+5z=-4; 2x+5y-z=27": "x = 5, y = 3, z = -2",
            "Solve x + y = 1\nx + y = 2": "No solution (inconsistent system)",
            "Solve x + y = 1\n2x + 2y = 2": "Infinitely many solutions: x = 1 - y (y free)",
            "Integrate x^2 + 2*x from 1 to 4": "36",
            "Integrate x^2 + 2x dx from 4 to 1": "-36",
            "∫ sin(x) dx between 0 and pi": "2",
            "Integrate abs(x) from -1 to 1": "1",
            "Integrate x from 2 to 2": "0",
            "Simplify (x + 3)(x - 3) + 2x": "x^2 + 2*x - 9",
            "Expand (x+1)^3": "x^3 + 3*x^2 + 3*x + 1",
            "Factorise x^2 - 9": "(x - 3)*(x + 3)",
            "Simplify (x^2-1)/(x-1)": "x + 1",
            "Integrate 6x(3*x^2 + 2)^4": "(3*x^2 + 2)^5/5 + C",
            "Integrate 2x cos(x^2)": "sin(x^2) + C",
            "Integrate x/(x^2+1)": "ln(x^2 + 1)/2 + C",
            "d/dx x²": "2*x",
            "Differentiate a*x^2 with respect to x": "2*a*x",
            "Solve x^2 - 5x + 6 = 0": "x = 2, x = 3",
            "Solve 2(x-1)/3 = x/2": "x = 4",
            "Solve a*x = b for x": "x = b/a",
            "Differentiate sin(x)": "cos(x)",
            "Differentiate exp(2x)": "2*exp(2*x)",
            "Differentiate ln(x)": "1/x",
            "Integrate cos(x)": "sin(x) + C",
        }.items():
            self.assertEqual(solve_local_math(q)[0], a, q)

    def test_antiderivatives_differentiate_back(self):
        x = SYMBOLS["x"]
        for text in ["6x(3x^2+2)^4", "x^2 sqrt(x^3+1)", "sin(x)^3 cos(x)", "x exp(x^2)", "(2x+1)^5", "x sin(x)"]:
            answer = solve_local_math("Integrate " + text)[0][:-4].replace("ln(", "log(")
            self.assertEqual(sp.simplify(sp.diff(parse(answer), x) - parse(text)), 0, text)

    def test_bad_requests(self):
        for q in ["Integrate 1/x from -1 to 1", "Integrate sqrt(x) from -1 to 1", "Integrate tan(x) from 0 to 2",
                  "Integrate x from 1", "Integrate x from a to 2", "Integrate exp(-x) from 0 to infinity",
                  "Solve x*y = 1, x + y = 2", "Solve x + y = 1", "Simplify x = 2", "Simplify 2 3",
                  "Simplify sin x", "Expand (a+b+c+x+y+z)^50", "Simplify ((x+1)^100)^100", "Solve a+b+c+x+y=1, a=1",
                  "Simplify 1e999"]:
            with self.assertRaises(ValueError, msg=q):
                solve_local_math(q)

    def test_rejected(self):
        for q in ["__import__('os')", "x.__class__", "open(1)", "lambda: 1", "[1]*9", "9^9^9",
                  "((99^99)^99)^99", "1/0", "what is the area of a circle"]:
            with self.assertRaises(ValueError, msg=q):
                solve_local_math(q)

unittest.main()
