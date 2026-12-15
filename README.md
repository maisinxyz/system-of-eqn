# Nodework

A focused system-of-equations solver for circuit analysis, built with React, TypeScript, Vite, and KaTeX.

Live: https://system-of-eqn.vercel.app

## Run

```sh
npm install
npm run dev
npm test
npm run build
```

## Workflow

1. Enter your variable names in the Variables box, separated by commas (for example `I1, I2, V1`). Spaces around commas are optional.
2. Enter one equation per row. Add or remove rows as needed.
3. Choose Fraction (exact) or Decimal for the answer, then choose elimination, substitution, or RREF.
4. Click **Solve system** to see the answer and all steps, expanded by default. You can also switch between fractions and decimals above the result. Your format preference is saved on this device. Decimal answers show 8 significant digits; derivations and verification remain exact.

The interface has no sidebar or AI features. All calculations run locally in the browser, without API keys or server functions.

## Features

- Separate equation inputs with live LaTeX previews and symbol buttons.
- 1–8 named variables and 1–12 equations.
- Exact BigInt rational arithmetic, including exact decimal parsing.
- Complex coefficients and answers using `j` as the imaginary unit (j² = −1), kept exact as `a + bj` with rational parts. Decimal mode also shows polar form (magnitude ∠ angle in degrees) for complex answers.
- Complex-plane (Argand) diagram under complex results: each solution is drawn as a phasor from the origin with its angle arc, plus a table of rectangular form, magnitude, and angle. Hover a point for details.
- Forward elimination with back-substitution, explicit variable isolation and substitution, and full Gauss–Jordan RREF.
- Method agreement checks, substitution into original expression trees, and verification of each direction of a parametric solution family.
- Unique, inconsistent, and underdetermined systems; exact and decimal answer displays.
- Saved drafts, LaTeX copying, text export, responsive layout, and print support.

## Supported syntax

`2I1`, `2*I1`, `(V1-V2)/1000`, `[x+y]/2`, `1e-3`, `10^3`, Unicode minus/multiply/divide, numeric subscripts (`I_1`), and LaTeX fractions (`\frac{x}{2}`), and complex numbers with `j` (`(10+5j)I1 - 5jI2 = 12`, `j^2`, `1/(2+j)`). `j` multiplies implicitly (`2j`, `jI1`, `I1j`) and is reserved: it cannot be a variable name. Variable names are case-sensitive. Standard left-to-right multiplication/division applies; use parentheses to make grouped denominators explicit.

Only linear systems are supported (real or complex coefficients). Enter impedances in rectangular form, for example `50-20j`. Variable products, variable denominators, symbolic component values, and nonlinear device models are rejected. Use consistent units (V, A, Ω); the unit selector labels answers without converting values. Precision is bounded to prevent unbounded computation.

## Deploy

```sh
vercel --prod
```

The app deploys as a static Vite website. No environment variables are required.

## Validation

`npm test` exercises exact circuit results, parsing, all three methods, LaTeX output, pivot swaps, dependent and inconsistent systems, invalid inputs, 150 deterministic generated real systems and 120 generated complex systems with independently known solutions, plus complex parsing, AC mesh analysis, and complex dependent/inconsistent cases.
