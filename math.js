"use strict";

const transpose = matrix => matrix[0].map((_, column) => matrix.map(row => row[column]));
const dot = (left, right) => left.reduce((sum, x, i) => sum + x * right[i], 0);
function multiply(left, right) {
  if (left[0].length !== right.length) throw new RangeError("Inner dimensions must match.");
  const columns = transpose(right);
  return left.map(row => columns.map(column => dot(row, column)));
}
function softmax(row) {
  const offset = Math.max(...row);
  const exps = row.map(x => Math.exp(x - offset));
  const total = exps.reduce((sum, x) => sum + x, 0);
  return exps.map(x => x / total);
}
function attention({Q, K, V}) {
  const Kt = transpose(K);
  const scores = multiply(Q, Kt);
  const scale = Math.sqrt(K[0].length);
  const scaled = scores.map(row => row.map(x => x / scale));
  const weights = scaled.map(softmax);
  return {Kt, scores, scale, scaled, weights, Z: multiply(weights, V)};
}

const products = [
  {A:[[1,2],[3,4]], B:[[2,0],[1,2]]},
  {A:[[1,0],[2,1],[-1,3]], B:[[2,1,3],[0,4,-1]]},
  {A:[[1,2,0],[0,1,3],[2,0,1]], B:[[1,2],[0,1],[3,-1]]},
  {A:[[2,1,0],[1,0,-1]], B:[[1,2],[3,0],[2,4]]}
];
const examples = [
  {title:"Instructor example", Q:[[1,0],[0,1],[1,1]], K:[[1,0],[0,1],[1,1]], V:[[1,2],[3,4],[5,6]]},
  {title:"Practice A · Two tokens", Q:[[1,0],[0,1]], K:[[2,0],[0,2]], V:[[2,0],[0,4]]},
  {title:"Practice B · Different key and value widths", Q:[[1],[2],[0]], K:[[1],[0],[-1]], V:[[0,2],[3,1],[6,0]]}
];

function matrix(rows, digits, name = "Matrix") {
  return `<span class="matrix" dir="ltr"><table aria-label="${name}"><tbody>${rows.map(row =>
    `<tr>${row.map(x => `<td>${digits === undefined ? x : x.toFixed(digits)}</td>`).join("")}</tr>`
  ).join("")}</tbody></table></span>`;
}
const shape = a => `${a.length} × ${a[0].length}`;
const named = (name, rows, digits) => `<span class="named-matrix"><span>${name}</span>${matrix(rows, digits, name)}</span>`;
const equation = (left, op, right, output = "") => `<div class="equation" dir="ltr" tabindex="0">${left}<span aria-hidden="true">${op}</span>${right}${output}</div>`;
const formulaSheet = `<div class="formula" dir="ltr">Q = XW<sub>Q</sub>, &nbsp; K = XW<sub>K</sub>, &nbsp; V = XW<sub>V</sub></div>
<div class="formula" dir="ltr">K<sup>T</sup> · transpose &nbsp; | &nbsp; S = QK<sup>T</sup> &nbsp; | &nbsp; S′ = S / √d<sub>k</sub></div>
<div class="formula" dir="ltr">A<sub>ij</sub> = exp(S′<sub>ij</sub>) / ∑<sub>j′</sub> exp(S′<sub>ij′</sub>) &nbsp; | &nbsp; Z = AV</div>
<div class="formula" dir="ltr">Attention(Q, K, V) = softmax(QK<sup>T</sup> / √d<sub>k</sub>) V</div>`;

function attentionWalkthrough(e, i) {
  const {Kt, scores, scale, scaled, weights, Z} = attention(e);
  const expRows = scaled.map(row => row.map(Math.exp));
  const totals = expRows.map(row => [row.reduce((sum, x) => sum + x, 0)]);
  const rowMix = weights[0].map((w,j) => `${w.toFixed(4)} × (${e.V[j].join(", ")})`).join(" + ");
  return `<article class="lesson" id="attention-example-${i}">
    <h2>${e.title}</h2><p class="source">Module 5 · Slides 13–14${i ? " · original practice using the same method" : ""}</p>
    <h3>Question</h3><p>Compute scaled dot-product attention for the given matrices. Use d<sub>k</sub> = ${e.K[0].length}. Show K<sup>T</sup>, the raw scores, scaled scores, row-wise softmax weights and the final weighted output.</p>
    <div class="equation" tabindex="0">${named("Q",e.Q)}${named("K",e.K)}${named("V",e.V)}</div>
    <h3>Complete solution</h3>
    <ol class="math-steps">
      <li><strong>Transpose the keys.</strong> Each key row becomes a column so that Q can multiply K<sup>T</sup>.<div class="equation" tabindex="0">${named("Kᵀ",Kt)}</div></li>
      <li><strong>Compute dot products.</strong> Score (1, 1) is (${e.Q[0].join(", ")}) · (${e.K[0].join(", ")}) = ${scores[0][0]}. Do this for every query–key pair.${equation(named("Q",e.Q),"×",named("Kᵀ",Kt),`<span>=</span>${named("S",scores)}`)}</li>
      <li><strong>Scale the scores.</strong> Divide every entry by √d<sub>k</sub> ≈ ${scale.toFixed(4)}. These scaled scores are the softmax inputs.<div class="equation" tabindex="0">${named("S′",scaled,4)}</div></li>
      <li><strong>Apply row-wise softmax.</strong> Exponentiate each scaled score, sum within its row, then divide each exponential by its own row total. Every row of A sums to 1 at full precision.<div class="equation" tabindex="0">${named("exp(S′)",expRows,4)}${named("Row totals",totals,4)}${named("A",weights,4)}</div></li>
      <li><strong>Weight the values.</strong> Multiply A by V. The first row is approximately <span class="formula inline">${rowMix}</span>.<div class="equation" tabindex="0">${named("A",weights,4)}<span>×</span>${named("V",e.V)}</div></li>
      <li><strong>Read the final output.</strong> The result has one row per query and one column per value feature, so its shape is ${shape(Z)}.<div class="equation" tabindex="0">${named("Z",Z,4)}</div></li>
    </ol>
    ${i === 0 ? `<aside class="note"><strong>Slide rounding.</strong> Slide 14 uses two-decimal weights, giving (3.0, 4.0), (3.4, 4.4), (3.5, 4.5). Keeping full precision gives (3.00, 4.00), (3.41, 4.41), (3.51, 4.51) to two decimals. Its speaker note correctly rejects the upstream rows (2.6, 3.6) and (3.2, 4.2), but omits the full-precision change in row 3. The slide’s displayed exponent 2.03 follows rounding of the scaled score to 0.71. At full precision exp(1/√2) ≈ 2.0281.</aside>
    <details class="quick"><summary>Show the instructor’s rounded matrices</summary><p>Using the two-decimal display on slides 13–14, the first row’s displayed exponentials add to 5.06. The deck uses the two-decimal weights below for its final multiplication.</p>
    <div class="equation" tabindex="0">${named("S′",scaled,2)}${named("A",weights,2)}${named("Z",multiply(weights.map(row=>row.map(x=>Number(x.toFixed(2)))),e.V),1)}</div></details>` : ""}
  </article>`;
}

function mathContent() {
  return `<div class="contents"><a href="#math/basics">Matrix skills</a><a href="#math/projections">Projections</a><a href="#math/attention-example-0">Instructor example</a><a href="#math/attention-example-1">Practice examples</a></div>
  <article class="lesson" id="basics"><h2>Matrix skills</h2><p class="source">Module 4 · Slides 6–7 · Module 5 · Slides 11–14</p>
  <p>Dimensions are <strong>rows × columns</strong>. In A<sub>m×r</sub>B<sub>r×p</sub>, the two inner dimensions must agree. The product has shape m × p. Transposing swaps rows and columns. A dot product multiplies aligned entries and adds the products.</p>
  <p>The (i, j) entry of AB comes from row i of A and column j of B. The first example highlights the row and column used to compute the top-left entry.</p>
  <div class="row-column" aria-label="Row and column alignment">${matrix([[1,2],[3,4]],undefined,"A; first row is highlighted")}<span>×</span>${matrix([[2,0],[1,2]],undefined,"B; first column is highlighted")}<span>=</span>${matrix([[4,4],[10,8]],undefined,"AB; top-left entry is highlighted")}</div>
  <div class="formula">AB[1,1] = (1 × 2) + (2 × 1) = 4</div>
  ${products.map(({A,B}) => `<h3>${shape(A)} times ${shape(B)}</h3>${equation(named("A",A),"×",named("B",B),`<span>=</span>${named("AB",multiply(A,B))}`)}<p class="small">Top-left entry = ${A[0].map((x,j)=>`(${x} × ${B[j][0]})`).join(" + ")} = ${dot(A[0],transpose(B)[0])}. Output shape is ${shape(multiply(A,B))}.</p>`).join("")}</article>
  <article class="lesson" id="projections"><h2>Projections and dimensions</h2><p class="source">Module 5 · Slides 10–12, 16</p>
  ${projectionTable}${formulaSheet}
  <p>In self-attention X supplies all three projections. Each row of QK<sup>T</sup> belongs to one query, and each column belongs to one key. Softmax normalizes each query’s row separately. The output keeps the value width d<sub>v</sub>.</p>
  <p><strong>Rounding.</strong> Calculations carry full precision. Displays round to four decimal places unless explicitly labelled otherwise. Rounded weights can sum to 0.9999 or 1.0001.</p></article>
  ${examples.map(attentionWalkthrough).join("")}`;
}
