// Exact, bounded rational arithmetic. No eval, floating-point elimination, or network required.
const gcd = (a: bigint, b: bigint): bigint => b ? gcd(b, a % b) : a < 0n ? -a : a;
export class Q {
  n: bigint; d: bigint;
  constructor(n: bigint | number | string = 0, d: bigint | number = 1) {
    let nn = BigInt(n), dd = BigInt(d);
    if (!dd) throw new Error('Division by zero is undefined.');
    if (nn.toString(2).length > 8192 || dd.toString(2).length > 8192) throw new Error('These numbers are too large. Use smaller coefficients.');
    if (dd < 0n) { nn = -nn; dd = -dd; }
    const g = gcd(nn, dd); this.n = nn / g; this.d = dd / g;
  }
  static parse(s: string) {
    const [mantissa, exp = '0'] = s.toLowerCase().split('e');
    const e = Number(exp); if (Math.abs(e) > 100) throw new Error('Use scientific exponents between -100 and 100.');
    const digits = mantissa.split('.')[1]?.length || 0;
    let n = BigInt(mantissa.replace('.', '')), d = 10n ** BigInt(digits);
    if (e >= 0) n *= 10n ** BigInt(e); else d *= 10n ** BigInt(-e);
    return new Q(n, d);
  }
  add(q: Q) { return new Q(this.n*q.d+q.n*this.d, this.d*q.d); }
  sub(q: Q) { return this.add(q.neg()); }
  mul(q: Q) { return new Q(this.n*q.n, this.d*q.d); }
  div(q: Q) { return new Q(this.n*q.d, this.d*q.n); }
  neg() { return new Q(-this.n, this.d); }
  eq(q: Q) { return this.n === q.n && this.d === q.d; }
  get zero() { return this.n === 0n; }
  text() { return this.d === 1n ? `${this.n}` : `${this.n}/${this.d}`; }
  tex() { return this.d === 1n ? `${this.n}` : `${this.n < 0 ? '-' : ''}\\frac{${this.n < 0 ? -this.n : this.n}}{${this.d}}`; }
  decimal() { const n = Number(this.n)/Number(this.d); return Number.isFinite(n) ? Number(n.toPrecision(8)).toString() : this.text(); }
}
const QZ = new Q(), QO = new Q(1);
const qAbs = (q: Q) => q.n < 0n ? q.neg() : q;
const qDecimalTex = (q: Q) => q.decimal().replace(/e([+-]?\d+)$/, '\\times 10^{$1}');
// Exact complex rational a + bj, with j² = −1. Real-only systems behave exactly as before.
export class C {
  re: Q; im: Q;
  constructor(re: Q = QZ, im: Q = QZ) { this.re = re; this.im = im; }
  static of(n: bigint | number | string = 0, d: bigint | number = 1) { return new C(new Q(n, d)); }
  add(c: C) { return new C(this.re.add(c.re), this.im.add(c.im)); }
  sub(c: C) { return new C(this.re.sub(c.re), this.im.sub(c.im)); }
  mul(c: C) { return new C(this.re.mul(c.re).sub(this.im.mul(c.im)), this.re.mul(c.im).add(this.im.mul(c.re))); }
  div(c: C) {
    const den = c.re.mul(c.re).add(c.im.mul(c.im));
    if (den.zero) throw new Error('Division by zero is undefined.');
    const num = this.mul(c.conj());
    return new C(num.re.div(den), num.im.div(den));
  }
  pow(p: bigint): C {
    if (p < 0n) { if (this.zero) throw new Error('Division by zero is undefined.'); return O.div(this.pow(-p)); }
    let result: C = O, base: C = this, e = p;
    while (e) { if (e & 1n) result = result.mul(base); e >>= 1n; if (e) base = base.mul(base); }
    return result;
  }
  neg() { return new C(this.re.neg(), this.im.neg()); }
  conj() { return new C(this.re, this.im.neg()); }
  eq(c: C) { return this.re.eq(c.re) && this.im.eq(c.im); }
  get zero() { return this.re.zero && this.im.zero; }
  get real() { return this.im.zero; }
  get integer() { return this.re.d === 1n && this.im.d === 1n; }
  /** Sign that can be pulled out front when writing ±c (only for purely real or purely imaginary values). */
  get negative() { return this.im.zero ? this.re.n < 0n : this.re.zero && this.im.n < 0n; }
  /** True when the value needs brackets as a coefficient, e.g. (3 + 4j)x. */
  get compound() { return !this.re.zero && !this.im.zero; }
  private format(part: (q: Q) => string, imag: (q: Q) => string, gap: string) {
    if (this.im.zero) return part(this.re);
    const im = imag(qAbs(this.im));
    if (this.re.zero) return `${this.im.n < 0n ? '-' : ''}${im}`;
    return `${part(this.re)}${gap}${this.im.n < 0n ? '-' : '+'}${gap}${im}`;
  }
  text() { return this.format(q => q.text(), q => q.eq(QO) ? 'j' : q.d === 1n ? `${q.text()}j` : `(${q.text()})j`, ''); }
  tex() { return this.format(q => q.tex(), q => q.eq(QO) ? 'j' : `${q.tex()}j`, ' '); }
  decimalTex() { return this.format(qDecimalTex, q => { const t = qDecimalTex(q); return t === '1' ? 'j' : /times/.test(t) ? `\\left(${t}\\right)j` : `${t}j`; }, ' '); }
  /** Floating-point view for plotting: rectangular parts, magnitude, and angle in degrees. */
  approx() {
    const re = Number(this.re.n) / Number(this.re.d), im = Number(this.im.n) / Number(this.im.d);
    return { re, im, mag: Math.hypot(re, im), deg: Math.atan2(im, re) * 180 / Math.PI };
  }
  /** Magnitude and angle in degrees, for AC phasor readouts. */
  polarTex() {
    const re = Number(this.re.n) / Number(this.re.d), im = Number(this.im.n) / Number(this.im.d);
    const fmt = (x: number) => { const s = Number(x.toPrecision(6)).toString(); return s.replace(/e([+-]?\d+)$/, '\\times 10^{$1}'); };
    return `${fmt(Math.hypot(re, im))} \\angle ${fmt(Math.atan2(im, re) * 180 / Math.PI)}^\\circ`;
  }
}
const Z = new C(), O = C.of(1), J = new C(QZ, QO);
export const varTex = (v: string) => { const m = v.match(/^([a-zA-Z]+)_?(\d+)$/); return m ? `${m[1]}_{${m[2]}}` : `\\mathrm{${v}}`; };
type Expr = { kind: 'number'; value: C } | { kind: 'imag' } | { kind: 'variable'; name: string } | { kind: 'neg'; child: Expr } | { kind: 'binary'; op: string; left: Expr; right: Expr };
type Linear = { a: C[]; b: C };
export type Step = { title: string; detail: string; tex: string };
export type Method = 'elimination' | 'substitution' | 'rref';
export type Check = { left: C; right: C; tex: string };
export type Result = { kind: 'unique'|'infinite'|'inconsistent'; variables: string[]; matrix: C[][]; reduced: C[][]; steps: Record<Method, Step[]>; values: C[]; expressions: string[]; checks: Check[]; verified: boolean; free: number[]; latex: string[]; complex: boolean };
export function normalize(s: string): string {
  s = s.replace(/\\(?:left|right)/g, '').replace(/\\(?:cdot|times)/g, '*').replace(/\\div/g, '/').replace(/\\[,;! ]/g, '').replace(/−|–/g, '-').replace(/×|·/g, '*').replace(/÷/g, '/').replace(/↑/g, '^').replace(/²/g, '^2').replace(/³/g, '^3').replace(/([A-Za-z])_\{(\d+)\}/g, '$1$2');
  // Expand nested TeX fractions without evaluating source text.
  function group(at: number): [string, number] {
    if (s[at] !== '{') throw new Error('Use braces around both parts of a LaTeX fraction.');
    let depth = 1, i = at+1;
    for (; i<s.length && depth; i++) { if(s[i]==='{') depth++; if(s[i]==='}') depth--; }
    if(depth) throw new Error('Close the braces in your fraction.');
    return [s.slice(at+1,i-1),i];
  }
  while (/\\(?:dfrac|tfrac|frac)/.test(s)) {
    const m = /\\(?:dfrac|tfrac|frac)/.exec(s)!; const [a,end] = group(m.index+m[0].length); const [b,last] = group(end);
    s = s.slice(0,m.index)+`((${a})/(${b}))`+s.slice(last);
  }
  return s.replace(/[\[{]/g, '(').replace(/[\]}]/g, ')');
}
function parse(source: string, vars: string[]): Expr {
  const s = normalize(source); const tokens: string[] = []; let at = 0;
  const declared = (t: string) => vars.find(v=>v.replace(/_/g,'')===t.replace(/_/g,''));
  while (at<s.length) {
    if (/\s/.test(s[at])) { at++; continue; }
    const m = /^(?:(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[A-Za-z][A-Za-z_0-9]*|[+*/^()\-])/.exec(s.slice(at));
    if (!m) throw new Error(`Unrecognized symbol “${s[at]}”. Use numbers, declared variables, +, −, ×, /, ^, and brackets.`);
    let t=m[0], step=t.length;
    if(/^[A-Za-z]/.test(t)&&!declared(t)) {
      if(t.length>1&&t[0]==='j') t='j', step=1; // j2, jI1, jx → j · … (re-tokenize the rest)
      else if(t.length>1&&t.endsWith('j')&&declared(t.slice(0,-1))) { tokens.push(t.slice(0,-1)); t='j'; } // I1j → I1 · j
    }
    tokens.push(t); at+=step;
  }
  let i=0;
  function primary(): Expr {
    const t=tokens[i++];
    if(t==='(') { const x=sum(); if(tokens[i++]!==')') throw new Error('A closing bracket is missing.'); return x; }
    if(t && /^(\d|\.)/.test(t)) return {kind:'number',value:new C(Q.parse(t))};
    if(t==='j') return {kind:'imag'};
    if(t && /^[A-Za-z]/.test(t)) {
      const v = declared(t);
      if(!v) throw new Error(`“${t}” is not a declared variable. Add it above, or use * between variables.`);
      return {kind:'variable',name:v};
    }
    throw new Error('An expression is incomplete. Check operators and brackets.');
  }
  function power(): Expr { let x=primary(); if(tokens[i]==='^') { i++; x={kind:'binary',op:'^',left:x,right:unary()}; } return x; }
  function unary(): Expr { if(tokens[i]==='-') {i++;return {kind:'neg',child:unary()};} if(tokens[i]==='+'){i++;return unary();} return power(); }
  function product(): Expr {
    let x=unary();
    while(i<tokens.length) {
      const t=tokens[i]; if(t==='*'||t==='/') {i++;x={kind:'binary',op:t,left:x,right:unary()};}
      else if(t==='(' || /^[A-Za-z\d.]/.test(t)) x={kind:'binary',op:'*',left:x,right:unary()}; else break;
    }
    return x;
  }
  function sum(): Expr { let x=product(); while(tokens[i]==='+'||tokens[i]==='-') {const op=tokens[i++];x={kind:'binary',op,left:x,right:product()};} return x; }
  const tree=sum(); if(i!==tokens.length) throw new Error('Unexpected closing bracket or operator.'); return tree;
}
function tex(e: Expr): string {
  const grouped=(x:Expr)=>x.kind==='binary'&&(x.op==='+'||x.op==='-');
  const wrap=(x:Expr)=>grouped(x)?`\\left(${tex(x)}\\right)`:tex(x);
  if(e.kind==='number') return e.value.tex(); if(e.kind==='imag') return 'j'; if(e.kind==='variable') return varTex(e.name); if(e.kind==='neg') return `-${wrap(e.child)}`;
  const a=tex(e.left), b=tex(e.right);
  if(e.op==='/') return `\\frac{${a}}{${b}}`;
  if(e.op==='^') return `{${e.left.kind==='binary'||e.left.kind==='neg'?`\\left(${a}\\right)`:a}}^{${b}}`;
  if(e.op==='*') return `${wrap(e.left)}${e.right.kind==='imag'&&e.left.kind!=='imag'?'':e.right.kind==='number'?'\\cdot':'\\,'}${e.right.kind==='neg'?`\\left(${b}\\right)`:wrap(e.right)}`;
  return `${a} ${e.op} ${e.op==='-'?wrap(e.right):b}`;
}
function linear(e: Expr, vars: string[]): Linear {
  const constant=(b:C):Linear=>({a:vars.map(()=>Z),b});
  if(e.kind==='number') return constant(e.value);
  if(e.kind==='imag') return constant(J);
  if(e.kind==='variable') return {a:vars.map(v=>v===e.name?O:Z),b:Z};
  if(e.kind==='neg') {const x=linear(e.child,vars);return {a:x.a.map(q=>q.neg()),b:x.b.neg()};}
  const x=linear(e.left,vars), y=linear(e.right,vars); const xc=x.a.every(q=>q.zero), yc=y.a.every(q=>q.zero);
  if(e.op==='+'||e.op==='-') return {a:x.a.map((q,j)=>e.op==='+'?q.add(y.a[j]):q.sub(y.a[j])),b:e.op==='+'?x.b.add(y.b):x.b.sub(y.b)};
  if(e.op==='*') {if(!xc&&!yc) throw new Error('This system is nonlinear: variables cannot multiply each other.'); const c=xc?x.b:y.b, v=xc?y:x;return {a:v.a.map(q=>q.mul(c)),b:v.b.mul(c)};}
  if(e.op==='/') {if(!yc) throw new Error('A variable in a denominator is nonlinear. Divide by a number instead.');return {a:x.a.map(q=>q.div(y.b)),b:x.b.div(y.b)};}
  const p=y.b.re.n;
  if(!yc || !y.b.real || y.b.re.d!==1n || p < -100n || p > 100n) throw new Error('Use a constant integer exponent between -100 and 100.');
  if(p===1n)return x;
  if(y.b.zero) {if(!xc) throw new Error('A variable raised to zero can be undefined at zero. Rewrite this expression before solving.');if(x.b.zero) throw new Error('0^0 is undefined.');return constant(O);}
  if(!xc)throw new Error('Powers of variables are nonlinear. These methods solve linear systems.');
  return constant(x.b.pow(p));
}
function evaluate(e: Expr, vars: string[], values: C[]): C {
  if(e.kind==='number')return e.value; if(e.kind==='imag')return J; if(e.kind==='variable')return values[vars.indexOf(e.name)];if(e.kind==='neg')return evaluate(e.child,vars,values).neg();
  const a=evaluate(e.left,vars,values),b=evaluate(e.right,vars,values);
  if(e.op==='+')return a.add(b);if(e.op==='-')return a.sub(b);if(e.op==='*')return a.mul(b);if(e.op==='/')return a.div(b);
  return a.pow(b.re.n);
}
function equation(source: string, vars: string[]) {if(source.length>1200)throw new Error('Keep each equation under 1,200 characters.'); const parts=source.split('=');if(parts.length!==2||parts.some(p=>!p.trim()))throw new Error('Enter exactly one equals sign with an expression on each side.');return parts.map(p=>parse(p,vars));}
export function preview(source: string, vars: string[]) { const [a,b]=equation(source,vars);return `${tex(a)} = ${tex(b)}`; }
export const matrixTex=(m:C[][])=>`\\left[\\begin{array}{${'r'.repeat(m[0].length-1)}|r}${m.map(r=>r.map(q=>q.tex()).join(' & ')).join(' \\\\[6pt] ')}\\end{array}\\right]`;
function terms(a:C[], names:string[], constant?:C):string {
  const items:{negative:boolean;text:string}[]=[];
  if(constant&&!constant.zero)items.push({negative:constant.negative,text:(constant.negative?constant.neg():constant).tex()});
  a.forEach((q,i)=>{if(!q.zero){const abs=q.negative?q.neg():q;items.push({negative:q.negative,text:`${abs.eq(O)?'':abs.compound?`\\left(${abs.tex()}\\right)`:abs.tex()+'\\,'}${names[i]}`});}});
  return items.length?items.map((p,i)=>`${p.negative?'-':i?'+':''}${p.text}`).join(' '):'0';
}
const rowTex=(r:C[],vars:string[])=>`${terms(r.slice(0,-1),vars.map(varTex))} = ${r.at(-1)!.tex()}`;
const systemTex=(m:C[][],vars:string[])=>`\\begin{aligned}${m.map(r=>rowTex(r,vars)).join(' \\\\ ')}\\end{aligned}`;
function reduce(input:C[][], vars:string[], method:Method) {
  const m=input.map(r=>r.slice()), steps:Step[]=[];const n=vars.length;let row=0;const pivots:number[]=[];
  const view=()=>method==='rref'?matrixTex(m):systemTex(m,vars);
  steps.push({title:method==='rref'?'Build the augmented matrix':'Collect like terms',detail:`Use variable order ${vars.join(', ')}. Move constants to the right and include zero coefficients.`,tex:view()});
  for(let col=0;col<n&&row<m.length;col++) {
    const pivot=m.findIndex((r,i)=>i>=row&&!r[col].zero);if(pivot<0)continue;
    if(pivot!==row){[m[pivot],m[row]]=[m[row],m[pivot]];steps.push({title:`Swap ${method==='rref'?'rows':'equations'} ${row+1} and ${pivot+1}`,detail:'Move a nonzero coefficient into the pivot position.',tex:view()});}
    const d=m[row][col];
    if(method==='rref'&&!d.eq(O)) {m[row]=m[row].map(q=>q.div(d));steps.push({title:`Normalize row ${row+1}`,detail:`Divide every entry in row ${row+1} by ${d.compound?`(${d.text()})`:d.text()}.`,tex:`R_{${row+1}}\\leftarrow R_{${row+1}}/\\left(${d.tex()}\\right)\\qquad ${view()}`});}
    let isolated = '';
    if(method==='substitution') {
      const a=m[row].slice(0,n).map((q,j)=>j===col?Z:q.neg().div(d));
      isolated = terms(a,vars.map(varTex),m[row][n].div(d));
      steps.push({title:`Isolate ${vars[col]}`,detail:`Rearrange equation ${row+1}, dividing by ${d.compound?`(${d.text()})`:d.text()}.`,tex:`${varTex(vars[col])} = ${isolated}`});
    }
    const targets=method==='rref'?m.map((_,i)=>i).filter(i=>i!==row):m.map((_,i)=>i).filter(i=>i>row);
    for(const i of targets) {if(m[i][col].zero)continue;
      const substituted = method==='substitution' ? `${terms(m[i].slice(0,n),vars.map((v,j)=>j===col?`\\left(${isolated}\\right)`:varTex(v)))} = ${m[i][n].tex()}` : '';
      const f=m[i][col].div(m[row][col]);m[i]=m[i].map((q,j)=>q.sub(f.mul(m[row][j])));
      steps.push({title:method==='substitution'?`Substitute into equation ${i+1}`:`Eliminate ${vars[col]} from ${method==='rref'?'row':'equation'} ${i+1}`,detail:method==='substitution'?`Replace ${vars[col]} with the expression above, then collect like terms.`:`Subtract (${f.text()}) × ${method==='rref'?'row':'equation'} ${row+1} from ${i+1}.`,tex:method==='rref'?`R_{${i+1}}\\leftarrow R_{${i+1}}-\\left(${f.tex()}\\right)R_{${row+1}}\\qquad ${view()}`:method==='substitution'?`\\begin{gathered}${substituted}\\\\[8pt]${rowTex(m[i],vars)}\\end{gathered}`:view()});
    }
    pivots.push(col);row++;
  }
  return {m,steps,pivots};
}
export function solve(sources:string[], vars:string[]):Result {
  if(vars.length<1||vars.length>8)throw new Error('Choose between 1 and 8 variables.');
  if(vars.some(v=>!(/^[A-Za-z][A-Za-z0-9_]{0,11}$/).test(v)))throw new Error('Variable names must start with a letter and contain only letters, digits, or underscores (up to 12 characters).');
  if(vars.includes('j'))throw new Error('“j” is reserved for the imaginary unit (j² = −1). Choose another variable name.');
  if(new Set(vars.map(v=>v.replace(/_/g,''))).size!==vars.length)throw new Error('Give every variable a distinct name. I1 and I_1 refer to the same variable.');
  if(sources.length<1||sources.length>12)throw new Error('Use between 1 and 12 equations.');
  const parsed=sources.map((s,i)=>{try{const [l,r]=equation(s,vars);const a=linear(l,vars),b=linear(r,vars);return {l,r,row:[...a.a.map((q,j)=>q.sub(b.a[j])),b.b.sub(a.b)]};}catch(e){throw new Error(`Equation ${i+1}: ${(e as Error).message}`);}});
  const matrix=parsed.map(p=>p.row), n=vars.length;
  const rr=reduce(matrix,vars,'rref'), el=reduce(matrix,vars,'elimination'), su=reduce(matrix,vars,'substitution');
  const bad=rr.m.some(r=>r.slice(0,n).every(q=>q.zero)&&!r[n].zero);
  const free=vars.map((_,i)=>i).filter(i=>!rr.pivots.includes(i));const kind=bad?'inconsistent':free.length?'infinite':'unique';
  const values=vars.map(()=>Z), expressions=vars.map(()=> '');
  free.forEach((col,i)=>expressions[col]=`t_{${i+1}}`);
  rr.pivots.forEach((col,i)=>{values[col]=rr.m[i][n];expressions[col]=terms(free.map(j=>rr.m[i][j].neg()),free.map((_,j)=>`t_{${j+1}}`),rr.m[i][n]);});
  const finalTex=bad?'0 = 1\\quad\\text{(contradiction)}':`\\begin{aligned}${vars.map((v,i)=>`${varTex(v)} &= ${expressions[i]}`).join(' \\\\ ')}\\end{aligned}`;
  for(const run of [el,su]) {
    if(!bad) {
      const symbolic=vars.map(()=>({a:free.map(()=>Z),b:Z}));free.forEach((col,i)=>symbolic[col].a[i]=O);
      for(let i=run.pivots.length-1;i>=0;i--) {
        const col=run.pivots[i],r=run.m[i];let b=r[n];const a=free.map(()=>Z);const replacements:string[]=[];
        for(let j=col+1;j<n;j++) {b=b.sub(r[j].mul(symbolic[j].b));a.forEach((q,k)=>a[k]=q.sub(r[j].mul(symbolic[j].a[k])));if(!r[j].zero)replacements.push(`\\left(${r[j].tex()}\\right)\\left(${terms(symbolic[j].a,free.map((_,k)=>`t_{${k+1}}`),symbolic[j].b)}\\right)`);}
        symbolic[col]={a:a.map(q=>q.div(r[col])),b:b.div(r[col])};
        const answer=terms(symbolic[col].a,free.map((_,k)=>`t_{${k+1}}`),symbolic[col].b);
        if(!symbolic[col].b.eq(values[col])||free.some((j,k)=>!symbolic[col].a[k].eq(rr.m[i][j].neg())))throw new Error('Internal verification failed: methods disagree.');
        run.steps.push({title:`Back-substitute for ${vars[col]}`,detail:free.length?'Keep free variables as parameters and substitute the expressions already found.':'Insert the values already found, then divide by the remaining coefficient.',tex:`${varTex(vars[col])} = \\frac{${r[n].tex()}${replacements.map(t=>`- ${t}`).join('')}}{${r[col].tex()}} = ${answer}`});
      }
    }
  }
  const complex=matrix.some(r=>r.some(q=>!q.real));
  const checks=bad?[]:parsed.map(p=>{const left=evaluate(p.l,vars,values),right=evaluate(p.r,vars,values);return {left,right,tex:`${left.tex()} = ${right.tex()}`};});
  // Verify the whole affine solution family: a particular solution plus every nullspace direction.
  const familyVerified=bad?false:matrix.every(r=>free.every((col)=>r.slice(0,n).reduce((sum,q,j)=>sum.add(q.mul(j===col?O:rr.pivots.includes(j)?rr.m[rr.pivots.indexOf(j)][col].neg():Z)),Z).zero));
  const verified=!bad&&checks.every(c=>c.left.eq(c.right))&&familyVerified;
  if(!bad&&!verified)throw new Error('Internal verification failed. No unchecked answer will be displayed.');
  for(const run of [rr,el,su])run.steps.push({title:bad?'Identify the contradiction':free.length?'Write the solution family':'Read the solution',detail:bad?'A row has all zero coefficients but a nonzero constant. The equations cannot all hold.':free.length?`${free.length} free variable(s). Each parameter can be any ${complex?'complex':'real'} number.`:'All three methods agree. The values satisfy every original equation exactly.',tex:bad?systemTex(rr.m.filter(r=>r.slice(0,n).every(q=>q.zero)&&!r[n].zero),vars):finalTex});
  return {kind,variables:vars,matrix,reduced:rr.m,steps:{rref:rr.steps,elimination:el.steps,substitution:su.steps},values,expressions,checks,verified,free,latex:parsed.map(p=>`${tex(p.l)} = ${tex(p.r)}`),complex};
}
