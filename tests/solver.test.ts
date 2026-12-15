import test from 'node:test';
import assert from 'node:assert/strict';
import katex from 'katex';
import { Q, solve, preview } from '../src/solver.ts';

function expectSolution(eq:string[], vars:string[], expected:string[]) {const r=solve(eq,vars);assert.equal(r.kind,'unique');assert.equal(r.verified,true);assert.deepEqual(r.values.map(q=>q.text()),expected);for(const m of ['rref','elimination','substitution'] as const){assert.ok(r.steps[m].length>1);for(const s of r.steps[m]) assert.doesNotThrow(()=>katex.renderToString(s.tex,{throwOnError:true}));}return r;}
test('mesh circuit: all methods agree, exact verification, valid LaTeX',()=>{expectSolution(['10I1 - 2I2 - 2I3 = 12','-2I1 + 8I2 - 2I3 = -2','-2I1 - 2I2 + 10I3 = 24'],['I1','I2','I3'],['2','1','3']);});
test('node voltages with fractions',()=>{expectSolution(['(V1-12)/1000 + (V1-V2)/2000 = 0','(V2-V1)/2000 + V2/3000 = 0'],['V1','V2'],['10','6']);});
test('exact decimals, scientific notation, powers, implicit multiplication',()=>{expectSolution(['0.1x + .2y = .3','1e3*x - 10^3*y = 0'],['x','y'],['1','1']);});
test('brackets, Unicode operators and subscripts',()=>{expectSolution(['2×[I_1 − I2] = 4','I1+I2=6'],['I1','I2'],['4','2']);expectSolution(['10↑3*x=2000'],['x'],['2']);});
test('nested LaTeX fractions and subscript braces',()=>{expectSolution(['\\frac{\\frac{V_{1}}{2}}{3}=2'],['V1'],['12']);});
test('unary minus has correct precedence around powers',()=>{expectSolution(['-2^2*x = -8'],['x'],['2']);expectSolution(['2^-2*x=1'],['x'],['4']);});
test('row swap required',()=>{const r=expectSolution(['y=2','x+y=3'],['x','y'],['1','2']);assert.ok(r.steps.rref.some(s=>s.title.startsWith('Swap')));});
test('overdetermined consistent system',()=>{expectSolution(['x+y=3','x-y=1','2x=4'],['x','y'],['2','1']);});
test('inconsistent system',()=>{const r=solve(['x+y=1','2x+2y=3'],['x','y']);assert.equal(r.kind,'inconsistent');assert.equal(r.verified,false);assert.equal(r.checks.length,0);});
test('dependent system and full affine-family verification',()=>{const r=solve(['x+y=3','2x+2y=6'],['x','y']);assert.equal(r.kind,'infinite');assert.equal(r.verified,true);assert.deepEqual(r.free,[1]);assert.deepEqual(r.expressions,['3 -t_{1}','t_{1}']);});
test('free variable before pivot and multiple free variables',()=>{const r=solve(['y+z=2'],['x','y','z']);assert.equal(r.verified,true);assert.deepEqual(r.free,[0,2]);assert.deepEqual(r.expressions,['t_{1}','2 -t_{2}','t_{2}']);});
test('identities, empty coefficient rows and contradictions',()=>{assert.equal(solve(['0=0'],['x']).kind,'infinite');assert.equal(solve(['0=1'],['x']).kind,'inconsistent');expectSolution(['0=0','x=5'],['x'],['5']);});
test('reject undefined, nonlinear, malformed and unknown input',()=>{for(const eq of ['x^2=1','1/x=2','x*x=1','x/(1-1)=3','x+=2','(x+2=3','x=1=2','y=2','x+alert(1)=2','x^0.5=1','0^0*x=1','1e999*x=1','x^0=1'])assert.throws(()=>solve([eq],['x']),eq);assert.throws(()=>solve(['I1=2'],['I1','I_1']));assert.throws(()=>solve(['a=2'],['a{b}']));});
test('zero exponent and constants on both sides',()=>{expectSolution(['2(x+1)=x+5'],['x'],['3']);expectSolution(['2^0*x=1'],['x'],['1']);});
test('rational arithmetic retains tiny and large values',()=>{assert.equal(Q.parse('0.000000000000000001').text(),'1/1000000000000000000');assert.equal(new Q(1,3).add(new Q(1,6)).text(),'1/2');expectSolution(['0.000000000000000001x = 1'],['x'],['1000000000000000000']);});
test('previews produce valid LaTeX',()=>{for(const eq of ['(x-y)/1000=0','2x+3y=7','-2^3*x=10','\\frac{x}{2}=y'])assert.doesNotThrow(()=>katex.renderToString(preview(eq,['x','y']),{throwOnError:true}));});
test('150 deterministic random systems: checked against known integer solutions',()=>{let seed=9182;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed%11-5;};for(let t=0;t<150;t++){const n=2+t%5;const vars=Array.from({length:n},(_,i)=>`x${i+1}`);const answer=vars.map(()=>rand());const a=vars.map((_,i)=>vars.map((_,j)=>i===j?35+Math.abs(rand()):rand()));const eq=a.map(row=>row.map((c,j)=>`(${c})*${vars[j]}`).join('+')+'='+row.reduce((s,c,j)=>s+c*answer[j],0));const r=solve(eq,vars);assert.equal(r.verified,true);assert.equal(r.kind,'unique');assert.deepEqual(r.values.map(q=>q.text()),answer.map(String));}});
