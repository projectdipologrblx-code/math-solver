import pathlib
exec((pathlib.Path(__file__).parent.parent / "src/engines/safe_math.py").read_text())
assert solve_local_math("Solve x*(x-1)/(x-1) = 1")[0] == "No solution found"
assert "Valid only where x ≠ 0." in solve_local_math("Simplify x/x")[1]
assert solve_local_math("Solve (x^2-1)/(x-1) = 0")[0] == "x = -1"
print("OK")
