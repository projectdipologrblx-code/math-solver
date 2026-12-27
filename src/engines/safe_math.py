# Builds SymPy objects from an allowlisted syntax tree. Never calls eval/sympify on user text.
import ast, math, re
import sympy as sp
from sympy.calculus.util import continuous_domain

VARIABLES = "abcntuvwxyz"
SYMBOLS = {n: sp.Symbol(n) for n in VARIABLES}
CONSTANTS = {"pi": sp.pi, "e": sp.E}
FUNCTIONS = {"sin": sp.sin, "cos": sp.cos, "tan": sp.tan, "asin": sp.asin, "acos": sp.acos,
             "atan": sp.atan, "sqrt": sp.sqrt, "exp": sp.exp, "log": sp.log, "ln": sp.log, "abs": sp.Abs}
ALIASES = {"arcsin": "asin", "arccos": "acos", "arctan": "atan"}
UNSUPPORTED = "Unsupported input. Use notation such as 'Solve 2x + 8 = 20', 'Factor x^2 - 9' or 'Integrate x^2 from 1 to 4'."
TOKEN = re.compile(r"\s*(?:((?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)|([A-Za-z]+)|(\*\*|[+\-*/()]))")

# ---------- Parsing ----------

def _normalize(text):
    for old, new in (("×", "*"), ("·", "*"), ("÷", "/"), ("−", "-"), ("–", "-"), ("π", " pi "), ("√", "sqrt")):
        text = text.replace(old, new)
    text = re.sub("[⁰¹²³⁴⁵⁶⁷⁸⁹]+", lambda m: "^" + "".join(str("⁰¹²³⁴⁵⁶⁷⁸⁹".index(c)) for c in m[0]), text)
    return text.replace("^", "**").strip()

def _tokens(text):
    out, position = [], 0
    while position < len(text):
        match = TOKEN.match(text, position)
        if not match:
            raise ValueError(UNSUPPORTED)
        position = match.end()
        number, name, operator = match.groups()
        if number:
            out.append(("number", number))
        elif operator:
            out.append(("op", operator))
        else:
            lower = ALIASES.get(name.lower(), name.lower())
            if len(name) > 1 and (lower in FUNCTIONS or lower == "pi"):
                out.append(("function" if lower in FUNCTIONS else "value", lower))
            elif name in SYMBOLS or name == "e":
                out.append(("value", name))
            elif len(name) <= 3 and all(c in SYMBOLS for c in name):
                out.extend(("value", c) for c in name)  # xy means x*y
            else:
                raise ValueError(f"'{name[:20]}' is not recognized. Variables are single letters from {VARIABLES}; write functions as sin(x).")
    return out

def _with_products(tokens):
    """Make implicit multiplication explicit: 6x(x+1) -> 6*x*(x+1)."""
    out, previous = [], None
    for kind, text in tokens:
        ends_value = previous and (previous[0] in ("number", "value") or previous[1] == ")")
        if ends_value and (kind in ("value", "function") or text == "("):
            out.append("*")
        if previous and previous[0] == "function" and text != "(":
            raise ValueError(f"Put parentheses after {previous[1]}, such as {previous[1]}(x).")
        out.append(text)
        previous = (kind, text)
    return " ".join(out)

def _power(a, b):
    if b.is_number:
        if not abs(b) <= 100:
            raise ValueError("Exponents are limited to 100.")
        if a.is_Rational and max(abs(a.p), a.q).bit_length() * abs(b) > 4000:
            raise ValueError("That power is too large.")
        if b.is_Integer:
            terms = len(sp.Add.make_args(a))
            if terms > 1 and math.comb(int(abs(b)) + terms - 1, terms - 1) > 3000:
                raise ValueError("Expanding that power would be too large.")
    return a ** b

OPS = {ast.Add: lambda a, b: a + b, ast.Sub: lambda a, b: a - b, ast.Mult: lambda a, b: a * b,
       ast.Div: lambda a, b: a / b, ast.Pow: _power}

# Divisors seen while parsing. SymPy cancels (x-1)/(x-1) at once, so they are kept here.
DIVISORS = []

def _divisor(value):
    if value.free_symbols and value not in DIVISORS:
        DIVISORS.append(value)

def _build(node):
    if isinstance(node, ast.Constant) and type(node.value) in (int, float):
        if type(node.value) is float and not math.isfinite(node.value):
            raise ValueError("That number is too large.")
        return sp.Rational(str(node.value))
    if isinstance(node, ast.Name):
        if node.id in SYMBOLS: return SYMBOLS[node.id]
        if node.id in CONSTANTS: return CONSTANTS[node.id]
    if isinstance(node, ast.UnaryOp) and isinstance(node.op, (ast.UAdd, ast.USub)):
        value = _build(node.operand)
        return -value if isinstance(node.op, ast.USub) else value
    if isinstance(node, ast.BinOp) and type(node.op) in OPS:
        left, right = _build(node.left), _build(node.right)
        if isinstance(node.op, ast.Div): _divisor(right)
        if isinstance(node.op, ast.Pow) and right.is_number and right.is_negative: _divisor(left)
        return OPS[type(node.op)](left, right)
    if (isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id in FUNCTIONS
            and len(node.args) == 1 and not node.keywords):
        return FUNCTIONS[node.func.id](_build(node.args[0]))
    raise ValueError(UNSUPPORTED)

def parse(text):
    source = _with_products(_tokens(_normalize(text)))
    try:
        tree = ast.parse(source, mode="eval").body
    except (SyntaxError, RecursionError, MemoryError):
        raise ValueError(UNSUPPORTED)
    if sum(1 for _ in ast.walk(tree)) > 150:
        raise ValueError("That expression is too complex.")
    value = _build(tree)
    if value.has(sp.zoo, sp.nan, sp.oo, -sp.oo):
        raise ValueError("Undefined result (for example, division by zero).")
    if any(p.exp.is_number and abs(p.exp) > 1000 for p in value.atoms(sp.Pow)):
        raise ValueError("Combined exponents are too large.")
    return value

def show(value):
    text = sp.sstr(value).replace("**", "^")
    for pattern, new in ((r"\bE\b", "e"), (r"\bI\b", "i"), (r"\blog\(", "ln("), (r"\bAbs\(", "abs(")):
        text = re.sub(pattern, new, text)
    return text

def approx(value):
    return show(sp.N(value, 10))

# ---------- Equations and systems ----------

def _sides(equation):
    if equation.count("=") != 1:
        raise ValueError("Each equation needs exactly one '=' sign. Put system equations on separate lines.")
    left, right = equation.split("=")
    return parse(left), parse(right)

def _solve_equation(equation, target=None):
    left, right = _sides(equation)
    diff = left - right
    if sp.simplify(diff) == 0:
        return ("True for all values where both sides are defined", ["Both sides simplify to the same expression."])
    if not diff.free_symbols:
        return ("No solution", ["The two sides are never equal."])
    if target:
        var = SYMBOLS[target]
        if var not in diff.free_symbols:
            raise ValueError(f"The equation does not depend on {target}.")
    elif len(diff.free_symbols) == 1:
        var = next(iter(diff.free_symbols))
    else:
        raise ValueError("This equation has several variables. Add 'for x', or enter one equation per line to solve a system.")
    unknown = var
    if diff.has(sp.Abs):  # absolute values are solved over the real numbers
        unknown = sp.Dummy(var.name, real=True)
        diff = diff.subs(var, unknown)
    try:
        found = sp.solve(diff, unknown)
    except NotImplementedError:
        raise ValueError("No exact solution method is available for this equation.")
    allowed = [v for v in found if not any(sp.simplify(d.subs(var, v)) == 0 for d in DIVISORS)]
    removed, found = len(allowed) != len(found), allowed
    parts = [f"{var} ≈ {approx(v)}" if v.has(sp.CRootOf) else f"{var} = {show(v)}" for v in found]
    answer = ", ".join(parts) or "No solution found"
    steps = [f"Move all terms to one side and solve for {var}.", answer]
    if diff.has(sp.sin, sp.cos, sp.tan):
        steps.append("Trigonometric equations repeat: only principal solutions are listed, not every periodic one.")
    if removed:
        steps.insert(1, "A value that makes a denominator zero is not a solution, so it was rejected.")
    worked = None if removed else _polynomial_steps(diff, var)
    if worked:
        steps = [steps[0]] + worked + ["All solutions: " + answer]
    return (answer, steps, _ideas(diff, var))

def _linear_text(expr, names):
    constant = expr.subs({v: 0 for v in names})
    return f"{show(expr - constant)} = {show(-constant)}"

def _solve_system(equations, method=None):
    if len(equations) > 6:
        raise ValueError("Systems are limited to 6 equations.")
    pairs = [_sides(e) for e in equations]
    exprs = [sp.expand(left - right) for left, right in pairs]
    names = sorted(set().union(*(e.free_symbols for e in exprs)), key=str)
    if len(names) > 4:
        raise ValueError("Systems are limited to 4 variables.")
    if not names:
        ok = all(e == 0 for e in exprs)
        return ("True for all values" if ok else "No solution (inconsistent system)", ["The variables cancel out."])
    if not all(e.is_polynomial(*names) and sp.Poly(e, *names).total_degree() <= 1 for e in exprs):
        raise ValueError("Only linear systems are supported (no powers, products or functions of the variables).")
    steps = [f"Equation {i}: {_linear_text(e, names)}" for i, e in enumerate(exprs, 1)]
    found = sp.linsolve(exprs, names)
    if found == sp.S.EmptySet:
        steps.append("Elimination leads to a contradiction, so the equations cannot all hold.")
        return ("No solution (inconsistent system)", steps)
    values = [sp.simplify(v) for v in next(iter(found))]
    if any(v.free_symbols & set(names) for v in values):
        answer = ", ".join(f"{n} = {show(v)}" for n, v in zip(names, values) if v != n)
        free = ", ".join(str(n) for n, v in zip(names, values) if v == n)
        steps.append(f"There are fewer independent equations than variables, so {free} can take any value.")
        return (f"Infinitely many solutions: {answer} ({free} free)", steps)
    solution = dict(zip(names, values))
    if len(names) == 2 and len(exprs) == 2:
        x, y = names
        first, second = exprs
        if method == "substitution":
            if first.coeff(x) == 0 and first.coeff(y) == 0:
                first, second = second, first
            isolated = x if first.coeff(x) != 0 else y
            other = y if isolated == x else x
            rule = sp.solve(first, isolated)[0]
            steps.append(f"Rearrange one equation: {isolated} = {show(rule)}.")
            steps.append(f"Substitute into the other: {show(sp.expand(second.subs(isolated, rule)))} = 0, so {other} = {show(solution[other])}.")
            steps.append(f"Back-substitute to get {isolated} = {show(solution[isolated])}.")
        else:
            reduced = sp.expand(first * second.coeff(y) - second * first.coeff(y))
            if reduced.has(x):
                steps.append(f"Eliminate {y}: {_linear_text(reduced, [x])}, so {x} = {show(solution[x])}.")
                steps.append(f"Substitute {x} back to get {y} = {show(solution[y])}.")
            else:
                steps.append("Combine the equations to eliminate one variable, then substitute back.")
    else:
        steps.append("Apply Gaussian elimination, then back-substitute.")
    if all(sp.simplify(e.subs(solution)) == 0 for e in exprs):
        steps.append("Check: the values satisfy every equation.")
    answer = ", ".join(f"{n} = {show(v)}" + ("" if v.is_Integer else f" (≈ {approx(v)})") for n, v in solution.items())
    return (answer, steps)

# ---------- Explanations ----------

def _polynomial_steps(diff, var):
    """Factor-based steps and multiplicities; nothing is claimed that SymPy did not produce."""
    if not diff.is_polynomial(var) or diff.free_symbols != {var} or sp.degree(diff, var) < 2:
        return []
    steps = [f"Factor over the rationals: {show(sp.factor(diff))} = 0."]
    for factor, power in sp.factor_list(diff)[1]:
        roots = sp.roots(sp.Poly(factor, var))
        if sum(roots.values()) != sp.degree(factor, var):
            steps.append(f"{show(factor)} = 0 has no closed-form roots here, so no symbolic derivation is shown for it.")
            continue
        how = "" if sp.degree(factor, var) == 1 else " (quadratic formula or radicals)"
        again = f", a root of multiplicity {power}" if power > 1 else ""
        values = ", ".join(f"{var} = {show(r)}" for r in roots)
        steps.append(f"Set {show(factor)} = 0{how}: {values}{again}.")
        if any(r.is_real is False for r in roots):
            steps.append("These include complex roots, which are not on the real number line.")
    return steps

def _ideas(diff, var):
    notes = []
    if diff.is_polynomial(var):
        notes.append(f"A product is zero only when one of its factors is zero. By the factor theorem, r is a root exactly when ({var} - r) is a factor.")
        if diff.free_symbols == {var}:
            notes.append(f"This has degree {sp.degree(diff, var)}, so it has that many roots counting repeats and complex values.")
    denominator = sp.denom(sp.together(diff))
    if denominator.has(var):
        notes.append(f"Dividing by zero is undefined, so any value making {show(denominator)} = 0 is excluded.")
    if any(p.exp.is_Rational and not p.exp.is_integer and p.base.has(var) for p in diff.atoms(sp.Pow)):
        notes.append("Squaring can create extraneous roots, so candidates must satisfy the original equation.")
    if diff.has(sp.log):
        notes.append("A logarithm needs a positive argument (over the reals), which restricts the allowed values.")
    if diff.has(sp.sin, sp.cos, sp.tan):
        notes.append("Sine and cosine repeat every 2*pi and tangent every pi, so one principal solution stands for a family.")
    if diff.has(sp.Abs):
        notes.append("abs(u) means u when u is at least 0 and -u otherwise, so each case is solved and checked separately.")
    return notes or ["Doing the same reversible operation to both sides keeps the solutions unchanged."]

IDEAS = {
    "derivative": "A derivative is a rate of change. Sums split term by term, and nested functions use the chain rule.",
    "integral": "Integration reverses differentiation. Differentiating the antiderivative should give back the integrand; limits use F(b) - F(a).",
    "system": "A solution must satisfy every equation at once. In two variables, it is where the lines meet: once, never, or everywhere.",
    "simplify": "Rewriting changes the form, not the value, wherever the original expression is defined.",
}

# ---------- Calculus ----------

def _pick_variable(expr, chosen):
    if chosen:
        return SYMBOLS[chosen]
    if len(expr.free_symbols) > 1:
        raise ValueError("Several variables found. Add 'with respect to x'.")
    return next(iter(expr.free_symbols), SYMBOLS["x"])

def _substitution(expr, var):
    """Reverse chain rule: find u = g(x) with expr = h(u) * g'(x)."""
    inner = []
    for node in sp.preorder_traversal(expr):
        if isinstance(node, sp.Pow):
            inner += [node.base, node.exp]
        elif isinstance(node, sp.Function):
            inner.append(node.args[0])
    u = sp.Dummy("u")
    for g in dict.fromkeys(inner):
        if g == var or not g.has(var):
            continue
        derivative = sp.factor_terms(sp.diff(g, var))
        if derivative == 0:
            continue
        rest = (sp.factor_terms(expr) / derivative).subs(g, u)
        if rest.has(var) or not rest.has(u):
            continue
        outer = sp.integrate(rest, u)
        if not outer.has(sp.Integral, sp.Piecewise):
            return outer.subs(u, g), g, derivative, rest.subs(u, sp.Symbol("u"))
    return None

def _antiderivative(expr, var):
    found = _substitution(expr, var)
    if found:
        result, g, derivative, rest = found
        return result, [f"Substitute u = {show(g)}, so du = ({show(derivative)}) d{var}.",
                        f"The integral becomes ∫ {show(rest)} du.", "Integrate, then replace u."]
    result = sp.integrate(expr, var)
    return (None, []) if result.has(sp.Integral) else (result, [f"Integrate with respect to {var}."])

def _bound(text, var):
    if re.search(r"inf|∞|\boo\b", text, re.I):
        raise ValueError("Infinite limits (improper integrals) are not supported.")
    value = parse(re.sub(rf"^\s*{var}\s*=", "", text))
    if value.free_symbols or value.is_real is not True:
        raise ValueError("Integration limits must be real numbers, such as 1, -2 or pi/2.")
    return value

def _quadrature(expr, var, a, b):
    import mpmath
    f = sp.lambdify(var, expr, "mpmath")
    with mpmath.workdps(30):
        points = mpmath.linspace(mpmath.mpf(str(sp.N(a, 30))), mpmath.mpf(str(sp.N(b, 30))), 9)
        value, error = mpmath.quad(f, points, error=True)
    if isinstance(value, mpmath.mpc) or not mpmath.isfinite(value) or error > 1e-8 * max(1, abs(value)):
        return None
    return float(value)

def _definite(expr, var, lower, upper):
    if expr.free_symbols - {var}:
        raise ValueError("Definite integrals support one variable only.")
    a, b = _bound(lower, var), _bound(upper, var)
    real = sp.Dummy(var.name, real=True)
    f = expr.subs(var, real)
    low, high = (a, b) if a <= b else (b, a)
    if low != high:
        interval = sp.Interval(low, high)
        try:
            defined = continuous_domain(f, real, interval) == interval
        except (NotImplementedError, TypeError):
            raise ValueError("Could not confirm the integrand is defined on the whole interval.")
        if not defined:
            raise ValueError("The integrand is undefined or not real somewhere in this interval. Improper integrals are not supported.")
    exact = sp.integrate(f, (real, a, b))
    if not exact.has(sp.Integral):
        exact = sp.simplify(exact)
    try:
        numeric = _quadrature(f, real, a, b)
    except (ArithmeticError, NameError, TypeError, ValueError):
        numeric = None
    heading = f"Integrate with respect to {var} from {show(a)} to {show(b)}."
    closed = not exact.has(sp.Integral, sp.Piecewise)
    if closed and numeric is not None:
        closed = abs(complex(sp.N(exact, 20)) - numeric) <= 1e-6 * max(1, abs(numeric))
    if not closed:
        if numeric is None:
            raise ValueError("This integral could not be evaluated reliably.")
        answer = f"≈ {numeric:.10g}"
        return (answer, [heading, "No reliable closed form was found, so numerical quadrature was used."])
    steps = [heading]
    antiderivative, method = _antiderivative(expr, var)
    if antiderivative is not None:
        top, bottom = antiderivative.subs(var, b), antiderivative.subs(var, a)
        if sp.simplify(top - bottom - exact) == 0:
            steps += [m for m in method if not m.startswith("Integrate with")] + [f"Antiderivative: F({var}) = {show(antiderivative)}.",
                               f"F({show(b)}) - F({show(a)}) = ({show(top)}) - ({show(bottom)})."]
    answer = show(exact) + ("" if exact.is_Integer else f" (≈ {approx(exact)})")
    return (answer, steps + ["Value: " + answer])

# ---------- Command recognition ----------

COMMANDS = (
    ("derivative", r"differentiate|(?:find\s+)?(?:the\s+)?derivative\s+of|derive|d\s*/\s*d[abcntuvwxyz]"),
    ("integral", r"integrate|(?:find\s+)?(?:the\s+)?(?:(?:definite|indefinite)\s+)?(?:integral|antiderivative)\s+of|∫"),
    ("solve", r"solve(?:\s+(?:the\s+)?(?:simultaneous\s+equations|(?:linear\s+)?system(?:\s+of(?:\s+linear)?\s+equations)?|equations?|simultaneously))?"),
    ("simplify", r"simplify"),
    ("expand", r"expand"),
    ("factor", r"factori[sz]e|factor"),
    ("evaluate", r"evaluate|calculate|compute|what\s+is"),
)

def _command(q):
    q = re.sub(r"^(?:please|can you)\s+", "", q, flags=re.I)
    q = re.sub(r"^(?:evaluate|calculate|compute|find)\s+(?=(?:the\s+)?(?:definite\s+|indefinite\s+)?(?:integral|derivative|antiderivative))", "", q, flags=re.I)
    for name, pattern in COMMANDS:
        match = re.match(rf"(?:{pattern})(?![A-Za-z])\s*:?\s*", q, re.I)
        if match:
            variable = re.match(r"d\s*/\s*d([a-z])", match[0], re.I)
            return name, q[match.end():].strip(), variable[1] if variable else None
    return "", q, None

def solve_local_math(question):
    """Returns (answer, steps, concept notes)."""
    DIVISORS.clear()
    result = _run(question)
    notes = [f"Valid only where {show(d)} ≠ 0." for d in DIVISORS]
    result[1].extend(n for n in notes if n not in result[1])
    if len(result) == 3:
        return result
    command, body, _ = _command(question.strip().rstrip("?. "))
    key = command if command in ("derivative", "integral") else "system" if "=" in body else "simplify"
    return (*result, [IDEAS[key]])

def _run(question):
    q = question.strip().rstrip("?. ")
    if len(q) > 300:
        raise ValueError("Advanced questions are limited to 300 characters.")
    command, body, var_name = _command(q)
    if not body:
        raise ValueError("Add an expression or equation after the instruction.")

    wrt = re.search(rf"\s+(?:with\s+respect\s+to|wrt)\s+([{VARIABLES}])\b", body, re.I)
    if wrt:
        var_name, body = wrt[1], body[:wrt.start()] + body[wrt.end():]

    if command in ("solve", "") and "=" in body:
        method = re.search(r"\s+(?:by|using)\s+(substitution|elimination)\b", body, re.I)
        if method:
            body = body[:method.start()] + body[method.end():]
        target = re.search(rf"\s+for\s+([{VARIABLES}](?:\s*(?:,|and)\s*[{VARIABLES}])*)\s*$", body, re.I)
        if target:
            body = body[:target.start()]
        equations = [e.strip() for e in re.split(r"[\n;,]|\band\b", body) if e.strip()]
        if len(equations) > 1:
            return _solve_system(equations, method and method[1].lower())
        single = var_name or (target[1] if target and len(target[1]) == 1 else None)
        return _solve_equation(equations[0], single)
    if command == "solve":
        raise ValueError("Write an equation with '=', such as: Solve 2x + 8 = 20")

    if command == "integral":
        limits = (re.search(r"\s+from\s+(.+?)\s+to\s+(.+?)(\s+d[a-z])?$", body, re.I)
                  or re.search(r"\s+between\s+(.+?)\s+and\s+(.+?)(\s+d[a-z])?$", body, re.I))
        if limits:
            body = body[:limits.start()] + (limits[3] or "")
        elif re.search(r"\s(from|between)\s", body, re.I):
            raise ValueError("Give both limits, such as: Integrate x^2 from 1 to 4")
        differential = re.search(rf"\s+d([{VARIABLES}])$", body)
        if differential:
            var_name, body = differential[1], body[:differential.start()]
    if "=" in body:
        raise ValueError("This instruction takes an expression, not an equation.")
    expr = parse(body)

    if command == "derivative":
        var = _pick_variable(expr, var_name)
        answer = show(sp.diff(expr, var))
        return (answer, [f"Differentiate with respect to {var}.", "Derivative: " + answer])
    if command == "integral":
        var = _pick_variable(expr, var_name)
        if limits:
            return _definite(expr, var, limits[1], limits[2])
        result, steps = _antiderivative(expr, var)
        if result is None:
            raise ValueError("No antiderivative was found for this form.")
        answer = show(result) + " + C"
        return (answer, steps + ["Antiderivative: " + answer])

    if command == "expand":
        value, first = sp.expand(expr), "Multiply out the brackets and combine like terms."
    elif command == "factor":
        value, first = sp.factor(expr), "Factor over the rational numbers."
    else:
        value, first = sp.simplify(expr), "Simplify the expression."
    answer = show(value)
    steps = [first, "Result: " + answer]
    denominator = sp.denom(sp.together(expr))
    if denominator.free_symbols:
        steps.append(f"Valid only where {show(denominator)} ≠ 0.")
    return (answer, steps)
