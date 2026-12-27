# Builds SymPy objects from an allowlisted syntax tree. Never calls eval/sympify on user text.
import ast, re
import sympy as sp

SYMBOLS = {n: sp.Symbol(n) for n in "abcntxyz"}
CONSTANTS = {"pi": sp.pi, "e": sp.E}
FUNCTIONS = {"sin": sp.sin, "cos": sp.cos, "tan": sp.tan, "asin": sp.asin, "acos": sp.acos,
             "atan": sp.atan, "sqrt": sp.sqrt, "exp": sp.exp, "log": sp.log, "ln": sp.log, "abs": sp.Abs}
UNSUPPORTED = "Unsupported input. Use notation such as 'Solve 2x + 8 = 20', 'Differentiate x^3' or 'Integrate sin(x)'."

def _power(a, b):
    if b.is_number:
        if not abs(b) <= 100:
            raise ValueError("Exponents are limited to 100.")
        if a.is_Rational and max(abs(a.p), a.q).bit_length() * abs(b) > 4000:
            raise ValueError("That power is too large.")
    return a ** b

OPS = {ast.Add: lambda a, b: a + b, ast.Sub: lambda a, b: a - b, ast.Mult: lambda a, b: a * b,
       ast.Div: lambda a, b: a / b, ast.Pow: _power}

def _build(node):
    if isinstance(node, ast.Constant) and type(node.value) in (int, float):
        return sp.Rational(str(node.value))
    if isinstance(node, ast.Name):
        if node.id in SYMBOLS: return SYMBOLS[node.id]
        if node.id in CONSTANTS: return CONSTANTS[node.id]
    if isinstance(node, ast.UnaryOp) and isinstance(node.op, (ast.UAdd, ast.USub)):
        value = _build(node.operand)
        return -value if isinstance(node.op, ast.USub) else value
    if isinstance(node, ast.BinOp) and type(node.op) in OPS:
        return OPS[type(node.op)](_build(node.left), _build(node.right))
    if (isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id in FUNCTIONS
            and len(node.args) == 1 and not node.keywords):
        return FUNCTIONS[node.func.id](_build(node.args[0]))
    raise ValueError(UNSUPPORTED)

def parse(text):
    text = text.strip().replace("^", "**").replace("×", "*").replace("÷", "/").replace("−", "-")
    if not re.fullmatch(r"[A-Za-z0-9\s.+\-*/()]+", text):
        raise ValueError(UNSUPPORTED)
    text = re.sub(r"(?<![A-Za-z_])(\d+(?:\.\d+)?)\s*(?=[a-df-z(]|e(?![+\-]?\d))", r"\1*", text)
    try:
        tree = ast.parse(text, mode="eval").body
    except (SyntaxError, RecursionError, MemoryError):
        raise ValueError(UNSUPPORTED)
    if sum(1 for _ in ast.walk(tree)) > 150:
        raise ValueError("That expression is too complex.")
    value = _build(tree)
    if value.has(sp.zoo, sp.nan, sp.oo, -sp.oo):
        raise ValueError("Undefined result (for example, division by zero).")
    return value

def solve_local_math(question):
    q = question.strip().rstrip("?")
    if len(q) > 300:
        raise ValueError("Advanced questions are limited to 300 characters.")
    m = re.match(r"(solve|differentiate|derivative of|integrate|integral of)\s+(.+)$", q, re.I)
    command, body = (m[1].lower(), m[2]) if m else ("", q)
    if command == "solve":
        if body.count("=") != 1:
            raise ValueError("Write one equation, such as: Solve 2x + 8 = 20")
        left, right = body.split("=")
        diff = parse(left) - parse(right)
        if sp.simplify(diff) == 0:
            return ("True for all values where both sides are defined", ["Both sides simplify to the same expression."])
        if len(diff.free_symbols) != 1:
            if not diff.free_symbols:
                return ("No solution", ["The two sides are never equal."])
            raise ValueError("Use exactly one variable in an equation.")
        var = diff.free_symbols.pop()
        found = sp.solve(diff, var)
        answer = ", ".join(f"{var} = {sp.sstr(v)}" for v in found) or "No solution found"
        return (answer, [f"Move all terms to one side and solve for {var}.", answer])
    expr = parse(body)
    if not command:
        answer = sp.sstr(sp.simplify(expr))
        return (answer, ["Simplify the expression.", "Result: " + answer])
    if len(expr.free_symbols) > 1:
        raise ValueError("Use only one variable for calculus.")
    var = next(iter(expr.free_symbols), SYMBOLS["x"])
    if command.startswith("d"):
        answer = sp.sstr(sp.diff(expr, var))
        return (answer, [f"Differentiate with respect to {var}.", "Derivative: " + answer])
    result = sp.integrate(expr, var)
    if result.has(sp.Integral):
        raise ValueError("No antiderivative was found for this form.")
    answer = sp.sstr(result) + " + C"
    return (answer, [f"Integrate with respect to {var}.", "Antiderivative: " + answer])
