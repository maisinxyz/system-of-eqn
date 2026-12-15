import test from 'node:test';
import assert from 'node:assert/strict';
import katex from 'katex';
import { C, Q, solve, preview } from '../src/solver.ts';

const renders = (tex: string) => assert.doesNotThrow(() => katex.renderToString(tex, { throwOnError: true }), tex);
function expectSolution(eq: string[], vars: string[], expected: string[]) {
  const r = solve(eq, vars);
  assert.equal(r.kind, 'unique'); assert.equal(r.verified, true);
  assert.deepEqual(r.values.map(q => q.text()), expected);
  for (const m of ['rref', 'elimination', 'substitution'] as const) { assert.ok(r.steps[m].length > 1); for (const s of r.steps[m]) renders(s.tex); }
  for (const c of r.checks) renders(c.tex);
  return r;
}

test('complex arithmetic is exact', () => {
  const a = new C(new Q(3), new Q(4)), b = new C(new Q(1), new Q(-2));
  assert.equal(a.add(b).text(), '4+2j');
  assert.equal(a.mul(b).text(), '11-2j');
  assert.equal(a.div(b).text(), '-1+2j');
  assert.equal(new C(new Q(), new Q(1)).pow(2n).text(), '-1');
  assert.equal(new C(new Q(1), new Q(1)).pow(-2n).text(), '-(1/2)j');
  assert.equal(new C(new Q(1, 2), new Q(-3, 4)).text(), '1/2-(3/4)j');
  assert.throws(() => a.div(new C()));
});

test('j is the imaginary unit: j^2 = -1, 1/j = -j', () => {
  expectSolution(['x = j^2'], ['x'], ['-1']);
  expectSolution(['j*j*x = 1'], ['x'], ['-1']);
  expectSolution(['x = 1/j'], ['x'], ['-j']);
  expectSolution(['(1+j)x = 2'], ['x'], ['1-j']);
});

test('implicit multiplication with j: 2j, jx, xj, j2, jI1', () => {
  expectSolution(['2jx = 4'], ['x'], ['-2j']);
  expectSolution(['jx = 1'], ['x'], ['-j']);
  expectSolution(['xj = 1'], ['x'], ['-j']);
  expectSolution(['j2x = 4'], ['x'], ['-2j']);
  expectSolution(['3 + jI1 = 3 + 2j'], ['I1'], ['2']);
  expectSolution(['I_1j = -5'], ['I1'], ['5j']);
});

test('AC mesh analysis with complex impedances', () => {
  // Z = [[10+5j, -5j], [-5j, 8-3j]], I = [1+2j, 3-j]
  expectSolution(['(10+5j)I1 - 5jI2 = -5 + 10j', '-5jI1 + (8-3j)I2 = 31 - 22j'], ['I1', 'I2'], ['1+2j', '3-j']);
});

test('complex fractions and dependent complex systems', () => {
  expectSolution(['(2+j)x = 1'], ['x'], ['2/5-(1/5)j']);
  const r = solve(['x + jy = 1', 'jx - y = j'], ['x', 'y']);
  assert.equal(r.kind, 'infinite'); assert.equal(r.verified, true); assert.equal(r.complex, true);
  assert.ok(r.steps.rref.at(-1)!.detail.includes('complex number'));
  for (const s of r.steps.rref) renders(s.tex);
  assert.equal(solve(['x + jy = 1', 'jx - y = 0'], ['x', 'y']).kind, 'inconsistent');
});

test('real systems are flagged real; complex results format for display', () => {
  assert.equal(solve(['x = 2'], ['x']).complex, false);
  const v = solve(['x = 1/3 + 2/3 j'], ['x']).values[0];
  assert.equal(v.integer, false);
  renders(v.decimalTex()); renders(v.tex()); renders(v.polarTex());
  assert.equal(v.decimalTex(), '0.33333333 + 0.66666667j');
  assert.equal(new C(new Q(0), new Q(1)).polarTex(), '1 \\angle 90^\\circ');
  assert.equal(new C(new Q(1e-9 * 1e9), new Q(-1)).decimalTex(), '1 - j');
});

test('previews render j', () => {
  for (const eq of ['(10+5j)I1 - 5jI2 = 0', 'j^2 x = 1', '\\frac{x}{1+j} = 2j']) renders(preview(eq, ['I1', 'I2', 'x']));
  assert.equal(preview('2jx = 1', ['x']), '2j\\,\\mathrm{x} = 1');
});

test('j is reserved and still rejects nonlinear / undefined use', () => {
  assert.throws(() => solve(['j = 1'], ['j']), /reserved/);
  for (const eq of ['x^j = 1', 'x/(j-j) = 1', 'jx*x = 1', '1/(jx) = 1', 'k = 1']) assert.throws(() => solve([eq], ['x']), eq);
});

test('120 deterministic random complex systems with known solutions', () => {
  let seed = 4242; const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed % 9 - 4; };
  const fmt = (c: C) => `(${c.re.text()}${c.im.n < 0n ? '-' : '+'}${c.im.n < 0n ? -c.im.n : c.im.n}j)`;
  for (let t = 0; t < 120; t++) {
    const n = 2 + t % 4; const vars = Array.from({ length: n }, (_, i) => `z${i + 1}`);
    const cplx = () => new C(new Q(rand()), new Q(rand()));
    const answer = vars.map(cplx);
    const a = vars.map((_, i) => vars.map((_, j) => i === j ? new C(new Q(25 + Math.abs(rand())), new Q(rand())) : cplx()));
    const eq = a.map(row => row.map((c, j) => `${fmt(c)}*${vars[j]}`).join('+') + '=' + fmt(row.reduce((s, c, j) => s.add(c.mul(answer[j])), new C())));
    const r = solve(eq, vars);
    assert.equal(r.verified, true); assert.equal(r.kind, 'unique');
    assert.deepEqual(r.values.map(q => q.text()), answer.map(q => q.text()));
  }
});
