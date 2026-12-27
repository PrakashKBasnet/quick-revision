/* Quick Revision Mobile Interactive Engine:
 * - MathView (Chris Olah cross-step tracing, probability bars, Graspable folding, StatQuest predict-reveal)
 * - Distill.pub inline ML symbol decoder
 * - 21 Interactive Formula Calculators with touch-friendly Tangle.js scrubbing
 * - 7 Flagship Direct-Manipulation Explorable Labs (Canvas + SVG, 60fps, Light/Dark reactive, zero dependencies)
 */
(() => {
  "use strict";

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (n, d = 4) => (Number.isFinite(n) ? Number(n).toFixed(d) : "NaN");
  const f = (v, d = 2) => {
    if (!Number.isFinite(v)) return "–";
    const s = Math.abs(v) < 1e-12 ? (0).toFixed(d) : v.toFixed(d);
    return s.replace(/\.?0+$/, "").replace(/^-0$/, "0").replace(/^-/, "−");
  };
  const sci = v => {
    if (!Number.isFinite(v)) return "–";
    const a = Math.abs(v);
    if (a === 0) return "0";
    if (a >= 1e-3 && a < 1e5) return f(v, a < 1 ? 4 : 2);
    return v.toExponential(2).replace("e+", "×10^").replace("e-", "×10^−");
  };
  const el = html => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; };

  // ---------- 1. Distill.pub ML Symbol Decoder ----------
  const SYMBOLS = [
    ["\\sum", "∑", "Sum — a Python for-loop adding terms (+=)"],
    ["\\prod", "∏", "Product — a loop multiplying terms (*=)"],
    ["\\nabla", "∇", "Gradient — vector of slopes pointing steepest uphill"],
    ["\\partial", "∂", "Partial derivative — slope moving one knob while freezing others"],
    ["\\log_2", "log₂", "Log base 2 — yes/no questions (bits of surprise)"],
    ["\\ln", "ln", "Natural log — turns products into safe sums"],
    ["\\mathbb{E}", "𝔼", "Expected value — probability-weighted average"],
    ["\\mathrm{Var}", "Var", "Variance — average squared spread around the mean"],
    ["\\operatorname{Var}", "Var", "Variance — average squared spread around the mean"],
    ["D_{\\mathrm{KL}}", "D_KL", "KL divergence — extra bits wasted approximating P with Q"],
    ["D_{\\text{KL}}", "D_KL", "KL divergence — extra bits wasted approximating P with Q"],
    ["\\sigma", "σ", "Sigmoid squashing (0 to 1) or standard deviation"],
    ["\\theta", "θ", "Learnable model parameters (model.parameters())"],
    ["\\eta", "η", "Learning rate — gradient step size"],
    ["\\lambda", "λ", "Regularization strength, eigenvalue, or weight factor"],
    ["\\rho", "ρ", "Correlation or policy probability ratio"],
    ["\\mu", "μ", "Mean / center of a distribution"],
    ["\\alpha", "α", "Step size, scale factor, or significance level"],
    ["\\beta", "β", "Momentum decay or KL/inverse-temperature weight"],
    ["\\gamma", "γ", "Discount factor (how much future rewards count)"],
    ["\\varepsilon", "ε", "Small stability constant, tolerance, or PPO clip bound"],
    ["\\epsilon", "ε", "Small stability constant, tolerance, or exploration rate"],
    ["\\odot", "⊙", "Element-wise multiply (Hadamard: A * B)"],
    ["\\mathbb{R}", "ℝ", "Real numbers (floating-point tensor entries)"],
    ["\\in", "∈", "“is an element of” / has shape in"],
    ["\\propto", "∝", "Proportional to (ignoring the normalizing constant)"],
    ["\\top", "⊤", "Transpose — swaps rows and columns (W.T)"],
    ["\\approx", "≈", "Approximately equal to"]
  ];

  function detectSymbols(rawText) {
    const hay = String(rawText || "");
    const seen = new Set(), out = [];
    for (const [pat, glyph, meaning] of SYMBOLS) {
      if (seen.has(glyph)) continue;
      if (hay.includes(pat) || (glyph.length === 1 && hay.includes(glyph))) {
        seen.add(glyph);
        out.push({ glyph, meaning });
      }
    }
    return out;
  }

  // ---------- 2. MathView (Chris Olah tracing + Graspable fold + StatQuest predict-reveal) ----------
  const NUM = /(?<![\w.#&;])-?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:e-?\d+)?%?(?![\w])/g;
  const STEP = /^\s*(?:Step\s*(\d+)\s*[—–:-]+\s*|(\d+)\)\s+)/i;

  function givenNumbers(lines) {
    const out = [];
    for (const l of lines.slice(0, 3)) {
      for (const m of l.matchAll(/=\s*(-?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?%?)/g)) {
        const n = m[1].replace(/,/g, "");
        if (/^-?\d$|^10$/.test(n) || out.includes(n)) continue;
        out.push(n);
      }
      if (out.length) break;
    }
    const seen = new Map();
    lines.forEach((l, li) => {
      for (const m of l.matchAll(/\b(\d+\.\d{2,}|\d{3,})\b/g)) {
        const n = m[1];
        if (!seen.has(n)) seen.set(n, new Set());
        seen.get(n).add(li);
      }
    });
    for (const [n, set] of seen.entries()) {
      if (set.size >= 2 && !out.includes(n)) out.push(n);
    }
    return out.slice(0, 8);
  }

  function formatNumbers(html, given, trace) {
    return html.replace(NUM, n => {
      const clean = n.replace(/,/g, "");
      const i = trace ? given.indexOf(clean) : -1;
      return i >= 0
        ? `<span class="mv-n mv-c${i % 6}" data-n="${esc(clean)}">${n}</span>`
        : `<span class="mv-n">${n}</span>`;
    });
  }

  function splitNote(s) {
    let note = "";
    const arrowL = s.indexOf("←");
    if (arrowL >= 0) { note = s.slice(arrowL + 1).trim(); s = s.slice(0, arrowL).trimEnd(); }
    const m = s.match(/^(.*?[\d)\]])\s+(\([^()]*[A-Za-z][^()]*\)\.?!?)\s*\.?$/);
    if (m && !note) { s = m[1]; note = m[2].replace(/^\(|\)\.?!?$/g, ""); }
    return [s, note];
  }

  function probBars(s) {
    const lists = [...s.matchAll(/\[([^\[\]]+)\]/g)].map(m => m[1].split(",").map(x => parseFloat(x)));
    const last = lists.reverse().find(v => v.length >= 2 && v.length <= 8 && v.every(x => x >= 0 && x <= 1) && !v.every(x => x === 0 || x === 1) && Math.abs(v.reduce((a, b) => a + b, 0) - 1) < 0.02);
    if (!last) return "";
    return `<div class="mv-bars">${last.map(p => `<div class="mv-bar"><span style="width:${(p * 100).toFixed(1)}%"></span><b>${p.toFixed(p < 0.1 ? 3 : 2)}</b></div>`).join("")}</div>`;
  }

  function parseLine(raw, given, opts) {
    let line = raw.trim();
    if (!line) return { kind: "gap" };
    if (/^(given|suppose)\b/i.test(line) && given.length && line.includes("=")) {
      const chips = line.replace(/^(given|suppose)\s*:?\s*/i, "").replace(/\.$/, "").split(/,\s*(?=[^,]*=)/);
      return { kind: "given", chips };
    }
    let step = "";
    const sm = line.match(STEP);
    if (sm) { step = sm[1] || sm[2]; line = line.slice(sm[0].length); }
    let [body, note] = splitNote(line);
    let after = "";
    const arrow = body.search(/\s(→|->)\s/);
    if (arrow > 0) { after = body.slice(arrow).replace(/^\s*(→|->)\s*/, ""); body = body.slice(0, arrow); }
    body = body.replace(/(\d)\.$/, "$1");
    const bars = opts.bars ? probBars(raw) : "";
    const heading = /:\s*$/.test(body) && !after;
    const cont = /^[=≈]/.test(body);
    const parts = body.split(/\s+([=≈])\s+/);
    if (!heading && (cont || (parts.length >= 3 && parts[0].length <= 48))) {
      const lhs = cont ? "" : parts.shift();
      if (cont) { parts[0] = parts[0].replace(/^[=≈]\s*/, ""); parts.unshift(body[0]); }
      const pieces = [];
      for (let i = 0; i < parts.length; i += 2) pieces.push([parts[i], parts[i + 1] || ""]);
      return { kind: "eq", cont, step, lhs, pieces, after, note, bars };
    }
    return { kind: "txt", step, body, after, note, bars, heading };
  }

  function renderMathView(text, opts = {}) {
    const lines = String(text || "").split("\n");
    const given = givenNumbers(lines);
    const fmtS = s => formatNumbers(esc(s), given, opts.trace).replace(/`([^`]+)`/g, "<code>$1</code>");
    const rows = lines.map(l => parseLine(l, given, opts));

    rows.forEach((r, i) => {
      const nx = rows[i + 1];
      if (r.kind === "txt" && !r.heading && !r.note && !r.after && nx && nx.kind === "eq" && nx.cont && r.body.length <= 60 && !/\b[a-z]{4,}\s+[a-z]{4,}\b/i.test(r.body)) {
        Object.assign(r, { kind: "eq", cont: false, lhs: r.body, pieces: [] });
      }
    });

    const badge = s => (s ? `<span class="mv-step">${esc(s)}</span>` : "");
    const noteHtml = r => (r.note ? `<div class="mv-note">${fmtS(r.note)}</div>` : "");
    const afterHtml = r => (r.after ? `<span class="mv-arrow">→</span><span class="mv-then">${fmtS(r.after)}</span>` : "");
    const out = [];
    let chain = null;
    const closeChain = () => {
      if (!chain) return;
      const last = chain[chain.length - 1];
      out.push(`<div class="mv-chain">${chain.map(r => {
        let pcs = "";
        if (r.pieces.length >= 2) {
          const midHtml = r.pieces.slice(0, -1).map(([op, v]) => `<span class="mv-op">${op}</span><span class="mv-v">${fmtS(v)}</span>`).join("");
          const [lastOp, lastV] = r.pieces[r.pieces.length - 1];
          const res = r === last && !r.after;
          pcs = `<span class="mv-mid">${midHtml}</span><button type="button" class="mv-fold" hidden>⋯ algebra</button><span class="mv-op">${lastOp}</span><span class="mv-v${res ? " mv-res" : ""}">${fmtS(lastV)}</span>${res ? `<button type="button" class="mv-peek" hidden>Predict, then reveal →</button>` : ""}`;
        } else {
          pcs = r.pieces.map(([op, v], j) => {
            const res = r === last && j === r.pieces.length - 1 && !r.after;
            return `<span class="mv-op">${op}</span><span class="mv-v${res ? " mv-res" : ""}">${fmtS(v)}</span>${res ? `<button type="button" class="mv-peek" hidden>Predict, then reveal →</button>` : ""}`;
          }).join("");
        }
        return `<div class="mv-row"><div class="mv-l">${badge(r.step)}${fmtS(r.lhs)}</div><div class="mv-r">${pcs}${afterHtml(r)}${noteHtml(r)}${r.bars}</div></div>`;
      }).join("")}</div>`);
      chain = null;
    };

    for (const r of rows) {
      if (r.kind === "eq") {
        if (!r.cont || !chain) { closeChain(); chain = []; }
        chain.push(r);
        continue;
      }
      closeChain();
      if (r.kind === "gap") out.push(`<div class="mv-gap"></div>`);
      else if (r.kind === "given") out.push(`<div class="mv-given"><span class="mv-given-lab">Given</span>${r.chips.map(c => `<span class="mv-chip">${fmtS(c)}</span>`).join("")}</div>`);
      else out.push(`<div class="mv-txt${r.heading ? " mv-head" : ""}">${badge(r.step)}<span class="mv-prose">${fmtS(r.body)}</span>${afterHtml(r)}${noteHtml(r)}</div>${r.bars}`);
    }
    closeChain();

    const root = document.createElement("div");
    root.className = "mv" + (opts.trace ? " mv-trace" : "");
    root.innerHTML = out.join("");

    if (opts.trace) {
      let locked = null;
      const paint = val => {
        root.querySelectorAll(".mv-hot").forEach(x => x.classList.remove("mv-hot"));
        if (val) root.querySelectorAll(`.mv-n[data-n="${CSS.escape(val)}"]`).forEach(x => x.classList.add("mv-hot"));
      };
      root.addEventListener("click", e => {
        const n = e.target.closest(".mv-n[data-n]");
        if (!n) return;
        locked = locked === n.dataset.n ? null : n.dataset.n;
        paint(locked);
      });
      root.addEventListener("mouseover", e => {
        if (locked) return;
        const n = e.target.closest(".mv-n[data-n]");
        paint(n ? n.dataset.n : null);
      });
      root.addEventListener("mouseleave", () => { if (!locked) paint(null); });
    }
    return root;
  }

  // ---------- 3. 21 Interactive Formula Calculators (with touch Tangle scrubbing) ----------
  const CALC_SPECS = {
    "dot-product-def": {
      title: "Dot Product",
      group: "Linear Algebra",
      inputs: [
        { id: "x1", label: "x₁ (waterproof)", val: 0.9, step: 0.1 },
        { id: "x2", label: "x₂ (running)", val: 0.8, step: 0.1 },
        { id: "y1", label: "y₁ (waterproof)", val: 1.0, step: 0.1 },
        { id: "y2", label: "y₂ (running)", val: 0.9, step: 0.1 }
      ],
      compute: v => {
        const p1 = v.x1 * v.y1, p2 = v.x2 * v.y2, s = p1 + p2;
        return `x · y = (${v.x1} × ${v.y1}) + (${v.x2} × ${v.y2})\n= ${fmt(p1, 2)} + ${fmt(p2, 2)} = ${fmt(s, 3)}`;
      }
    },
    "dot-cosine-angle": {
      title: "Cosine Similarity",
      group: "Linear Algebra",
      inputs: [
        { id: "x1", label: "q₁", val: 3, step: 1 },
        { id: "x2", label: "q₂", val: 4, step: 1 },
        { id: "y1", label: "doc₁", val: 30, step: 1 },
        { id: "y2", label: "doc₂", val: 40, step: 1 }
      ],
      compute: v => {
        const dot = v.x1 * v.y1 + v.x2 * v.y2;
        const nx = Math.hypot(v.x1, v.x2), ny = Math.hypot(v.y1, v.y2);
        const cos = nx && ny ? dot / (nx * ny) : 0;
        const deg = (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
        return `q · doc = ${fmt(dot, 2)}\n||q|| = ${fmt(nx, 3)}, ||doc|| = ${fmt(ny, 3)}\ncos(θ) = ${fmt(dot, 2)} / (${fmt(nx, 2)} × ${fmt(ny, 2)}) = ${fmt(cos, 4)} (angle = ${fmt(deg, 1)}°)`;
      }
    },
    "gradient-step": {
      title: "Gradient Descent Step",
      group: "Optimization",
      inputs: [
        { id: "w", label: "w_old", val: 3.0, step: 0.2 },
        { id: "g", label: "grad L (slope)", val: 4.0, step: 0.5 },
        { id: "eta", label: "η (lr)", val: 0.1, step: 0.05, min: 0.0001 }
      ],
      compute: v => {
        const step = v.eta * v.g, wn = v.w - step;
        return `w_new = ${v.w} - ${v.eta} × (${v.g})\n= ${v.w} - ${fmt(step, 4)} = ${fmt(wn, 4)}`;
      }
    },
    "linreg-gaussian-mle": {
      title: "Linear Regression Residual",
      group: "Core ML",
      inputs: [
        { id: "w", label: "w", val: 5, step: 0.5 },
        { id: "x", label: "x (feature)", val: 2, step: 0.5 },
        { id: "b", label: "b (bias)", val: 5, step: 1 },
        { id: "y", label: "y (true)", val: 16, step: 1 }
      ],
      compute: v => {
        const yh = v.w * v.x + v.b, err = v.y - yh;
        return `ŷ = (${v.w} × ${v.x}) + ${v.b} = ${fmt(yh, 2)}\n(y - ŷ) = ${v.y} - ${fmt(yh, 2)} = ${fmt(err, 2)}\n(y - ŷ)² = ${fmt(err * err, 3)}`;
      }
    },
    "bce-loss": {
      title: "Binary Cross-Entropy Loss",
      group: "Losses",
      inputs: [
        { id: "y", label: "y (true label)", val: 1, options: [[1, "1 (Positive)"], [0, "0 (Negative)"]] },
        { id: "p", label: "p (model prob)", val: 0.9, step: 0.05, min: 0.001, max: 0.999 }
      ],
      compute: v => {
        const p = Math.max(1e-6, Math.min(1 - 1e-6, v.p));
        const t1 = v.y * Math.log(p), t2 = (1 - v.y) * Math.log(1 - p), loss = -(t1 + t2);
        return `y·log(p) = ${v.y} × log(${fmt(p, 3)}) = ${fmt(t1, 4)}\n(1-y)·log(1-p) = ${1 - v.y} × log(${fmt(1 - p, 3)}) = ${fmt(t2, 4)}\nLoss = -(${fmt(t1, 4)} + ${fmt(t2, 4)}) = ${fmt(loss, 4)} nats`;
      }
    },
    "logreg-grad": {
      title: "Logistic Regression Gradient",
      group: "Core ML",
      inputs: [
        { id: "p", label: "p (prob)", val: 0.5, step: 0.05, min: 0, max: 1 },
        { id: "y", label: "y (label)", val: 1, options: [[1, "1 (Positive)"], [0, "0 (Negative)"]] },
        { id: "x", label: "x (feature)", val: 2.0, step: 0.5 },
        { id: "w", label: "w_old", val: 0.0, step: 0.1 },
        { id: "eta", label: "η (lr)", val: 0.1, step: 0.05 }
      ],
      compute: v => {
        const err = v.p - v.y, g = err * v.x, wn = v.w - v.eta * g;
        return `Error (p - y) = ${fmt(v.p, 2)} - ${v.y} = ${fmt(err, 3)}\ndLoss/dw = ${fmt(err, 3)} × ${v.x} = ${fmt(g, 3)}\nw_new = ${v.w} - ${v.eta} × (${fmt(g, 3)}) = ${fmt(wn, 3)}`;
      }
    },
    "activations-sigmoid-tanh-relu-gelu": {
      title: "Activation Functions",
      group: "Neural Nets",
      inputs: [{ id: "z", label: "Pre-activation z", val: -1.5, step: 0.25 }],
      compute: v => {
        const z = v.z;
        const sig = 1 / (1 + Math.exp(-z)), th = Math.tanh(z), relu = Math.max(0, z), lrelu = z > 0 ? z : 0.01 * z;
        const gelu = 0.5 * z * (1 + Math.tanh(Math.sqrt(2 / Math.PI) * (z + 0.044715 * z * z * z)));
        return `sigmoid(${z}) = ${fmt(sig, 4)}\ntanh(${z}) = ${fmt(th, 4)}\nReLU(${z}) = ${fmt(relu, 4)}\nLeakyReLU(${z}) = ${fmt(lrelu, 4)}\nGELU(${z}) = ${fmt(gelu, 4)}`;
      }
    },
    "momentum-adamw": {
      title: "AdamW Update",
      group: "Optimization",
      inputs: [
        { id: "w", label: "w_old", val: 2.0, step: 0.2 },
        { id: "g", label: "grad g", val: 0.5, step: 0.1 },
        { id: "lr", label: "lr", val: 0.001, step: 0.001 },
        { id: "wd", label: "weight_decay", val: 0.01, step: 0.01 },
        { id: "t", label: "step t", val: 1, step: 1, min: 1 }
      ],
      compute: v => {
        const b1 = 0.9, b2 = 0.999, eps = 1e-8, t = Math.max(1, v.t);
        const m = (1 - Math.pow(b1, t)) * v.g, vv = (1 - Math.pow(b2, t)) * v.g * v.g;
        const mh = m / (1 - Math.pow(b1, t)), vh = vv / (1 - Math.pow(b2, t));
        const step = v.lr * mh / (Math.sqrt(vh) + eps), decay = v.lr * v.wd * v.w, wn = v.w - step - decay;
        return `m̂ = ${fmt(mh, 5)}, v̂ = ${fmt(vh, 6)}\nAdam step = -${fmt(step, 6)}\nDecay term = -${fmt(decay, 6)}\nw_new = ${fmt(wn, 6)}`;
      }
    },
    "cosine-lr-schedule": {
      title: "Warmup + Cosine LR",
      group: "Optimization",
      inputs: [
        { id: "lrmax", label: "lr_max", val: 0.0003, step: 0.0001 },
        { id: "lrmin", label: "lr_min", val: 0.00003, step: 0.00001 },
        { id: "step", label: "current step", val: 5500, step: 500, min: 0 },
        { id: "warmup", label: "warmup steps", val: 1000, step: 500, min: 0 },
        { id: "total", label: "total steps", val: 10000, step: 1000, min: 100 }
      ],
      compute: v => {
        let lr, phase;
        if (v.step < v.warmup && v.warmup > 0) {
          lr = v.lrmax * (v.step / v.warmup); phase = "Linear warmup";
        } else {
          const p = Math.min(1, Math.max(0, (v.step - v.warmup) / Math.max(1, v.total - v.warmup)));
          lr = v.lrmin + 0.5 * (v.lrmax - v.lrmin) * (1 + Math.cos(Math.PI * p));
          phase = `Cosine decay (${fmt(p * 100, 1)}%)`;
        }
        return `Phase: ${phase}\nEffective LR = ${lr.toExponential(3)} (${fmt(lr, 6)})`;
      }
    },
    "xavier-he-init": {
      title: "Xavier / He Initialization",
      group: "Neural Nets",
      inputs: [
        { id: "fan", label: "fan_in", val: 512, step: 64, min: 1 },
        { id: "act", label: "Activation", val: "relu", options: [["relu", "ReLU / SiLU (He)"], ["linear", "Linear / Tanh (Xavier)"]] }
      ],
      compute: v => {
        const fan = Math.max(1, v.fan), gain = v.act === "relu" ? 2 : 1, std = Math.sqrt(gain / fan);
        return `std = sqrt(${gain} / ${fan}) = ${fmt(std, 5)}\nOutput Var = ${fan} × σ² × ${v.act === "relu" ? "0.5" : "1.0"} = ${fmt(fan * std * std * (v.act === "relu" ? 0.5 : 1), 3)}`;
      }
    },
    "scaled-dot-attention": {
      title: "Scaled Dot-Product Logit",
      group: "Transformers",
      inputs: [
        { id: "dot", label: "Raw dot q·k", val: 16, step: 2 },
        { id: "dk", label: "head_dim d_k", val: 64, step: 16, min: 1 }
      ],
      compute: v => {
        const s = Math.sqrt(Math.max(1, v.dk));
        return `sqrt(d_k) = sqrt(${v.dk}) = ${fmt(s, 2)}\nScaled logit = ${v.dot} / ${fmt(s, 2)} = ${fmt(v.dot / s, 4)}`;
      }
    },
    "kv-cache-bytes": {
      title: "KV Cache VRAM",
      group: "LLM Systems",
      inputs: [
        { id: "layers", label: "Layers", val: 32, step: 4, min: 1 },
        { id: "heads", label: "KV heads (GQA)", val: 8, step: 2, min: 1 },
        { id: "hdim", label: "head_dim", val: 128, step: 32, min: 16 },
        { id: "seq", label: "Seq len", val: 8192, step: 1024, min: 1 },
        { id: "batch", label: "Batch size", val: 1, step: 1, min: 1 },
        { id: "bpe", label: "Precision", val: 2, options: [[2, "BF16/FP16 (2B)"], [1, "FP8/INT8 (1B)"]] }
      ],
      compute: v => {
        const perTok = 2 * v.layers * v.heads * v.hdim * v.bpe;
        const gb = (perTok * v.seq * v.batch) / 1e9;
        return `Per token = 2 × ${v.layers} × ${v.heads} × ${v.hdim} × ${v.bpe}B = ${(perTok / 1024).toFixed(1)} KB/tok\nTotal KV Cache (${v.batch} × ${v.seq}) = ${fmt(gb, 3)} GB VRAM`;
      }
    },
    "chinchilla-scaling": {
      title: "Chinchilla Compute Scaling",
      group: "LLM Systems",
      inputs: [
        { id: "n", label: "Params N (B)", val: 7, step: 1, min: 0.1 },
        { id: "d", label: "Tokens D (B)", val: 140, step: 20, min: 1 }
      ],
      compute: v => {
        const flops = 6 * (v.n * 1e9) * (v.d * 1e9), ratio = v.d / v.n;
        const verdict = ratio >= 18 && ratio <= 24 ? "Chinchilla optimal (~20 tok/param)" : ratio < 18 ? "Undertrained (<20 tok/param)" : "Overtrained for cheap inference (>20×)";
        return `FLOPs ≈ 6 × N × D = ${flops.toExponential(2)}\nTokens / param = ${fmt(ratio, 1)}×\nVerdict: ${verdict}`;
      }
    },
    "dpo-loss": {
      title: "DPO Alignment Loss",
      group: "Post-Training",
      inputs: [
        { id: "lw", label: "log π(y_w|x)", val: -10, step: 1 },
        { id: "ll", label: "log π(y_l|x)", val: -14, step: 1 },
        { id: "rw", label: "log π_ref(y_w)", val: -12, step: 1 },
        { id: "rl", label: "log π_ref(y_l)", val: -11, step: 1 },
        { id: "beta", label: "β", val: 0.1, step: 0.05, min: 0.01 }
      ],
      compute: v => {
        const margin = (v.lw - v.rw) - (v.ll - v.rl), z = v.beta * margin;
        const loss = z >= 0 ? Math.log1p(Math.exp(-z)) : -z + Math.log1p(Math.exp(z));
        return `Win margin = (${v.lw} - ${v.rw}) - (${v.ll} - ${v.rl}) = ${fmt(margin, 2)}\nβ·margin = ${fmt(z, 3)}\nL_DPO = -log σ(${fmt(z, 3)}) = ${fmt(loss, 4)}`;
      }
    },
    "grpo-advantage-clip": {
      title: "GRPO Group Advantage",
      group: "Post-Training",
      inputs: [
        { id: "r1", label: "r₁", val: 1.0, step: 0.2 },
        { id: "r2", label: "r₂", val: 0.0, step: 0.2 },
        { id: "r3", label: "r₃", val: 0.0, step: 0.2 },
        { id: "r4", label: "r₄", val: 1.0, step: 0.2 }
      ],
      compute: v => {
        const rs = [v.r1, v.r2, v.r3, v.r4];
        const mean = rs.reduce((a, b) => a + b, 0) / 4;
        const sd = Math.sqrt(rs.reduce((a, b) => a + (b - mean) ** 2, 0) / 3) || 1e-6;
        const adv = rs.map(r => (r - mean) / sd);
        return `Group mean = ${fmt(mean, 3)}, sample std = ${fmt(sd, 3)}\nAdvantages A = [${adv.map(a => fmt(a, 2)).join(", ")}]`;
      }
    },
    "ab-sample-size": {
      title: "A/B Test Sample Size",
      group: "Statistics",
      inputs: [
        { id: "p", label: "Baseline p", val: 0.10, step: 0.02, min: 0.01, max: 0.99 },
        { id: "delta", label: "Min effect δ", val: 0.01, step: 0.005, min: 0.001 }
      ],
      compute: v => {
        const p = Math.min(0.9999, Math.max(0.0001, v.p)), delta = Math.max(1e-6, Math.abs(v.delta));
        const ni = Math.ceil(16 * p * (1 - p) / (delta * delta));
        return `n ≈ 16 × ${p} × ${fmt(1 - p, 3)} / (${delta}²) = ${ni.toLocaleString()} / group\nTotal traffic (A + B) = ${(ni * 2).toLocaleString()} users`;
      }
    },
    "mfu-gpu-cost": {
      title: "Cluster MFU & GPU Cost",
      group: "LLM Systems",
      inputs: [
        { id: "n", label: "Params N (B)", val: 7, step: 1, min: 0.1 },
        { id: "tok", label: "Tokens (B)", val: 1000, step: 100, min: 1 },
        { id: "gpus", label: "# GPUs", val: 512, step: 64, min: 1 },
        { id: "hrs", label: "Wall hours", val: 240, step: 24, min: 1 },
        { id: "rate", label: "$ / GPU-hr", val: 2.5, step: 0.5, min: 0.1 }
      ],
      compute: v => {
        const flops = 6 * (v.n * 1e9) * (v.tok * 1e9), peak = 989e12 * v.gpus * v.hrs * 3600;
        const mfu = (flops / peak) * 100, cost = v.gpus * v.hrs * v.rate;
        return `Work FLOPs = ${flops.toExponential(2)}\nH100 MFU = ${fmt(mfu, 1)}% (35–55% is strong)\nCost = ${v.gpus} × ${v.hrs}h × $${v.rate} = $${Math.round(cost).toLocaleString()}`;
      }
    },
    "agent-horizon-se": {
      title: "Agent Horizon Reliability",
      group: "Agents",
      inputs: [
        { id: "p", label: "Step reliability p", val: 0.95, step: 0.01, min: 0.05, max: 0.999 },
        { id: "k", label: "Steps n", val: 20, step: 5, min: 1 },
        { id: "n", label: "Eval tasks", val: 100, step: 25, min: 1 }
      ],
      compute: v => {
        const passk = Math.pow(v.p, v.k), se = Math.sqrt(passk * (1 - passk) / Math.max(1, v.n));
        return `Episode success p^n = ${v.p}^${v.k} = ${fmt(passk * 100, 1)}%\nEval 95% CI (±1.96·SE) = ±${fmt(1.96 * se * 100, 1)} pp`;
      }
    },
    "local-vram-quant-speed": {
      title: "Local VRAM & Token/s",
      group: "Local AI",
      inputs: [
        { id: "n", label: "Params (B)", val: 32, step: 1, min: 0.5 },
        { id: "bits", label: "Bits / weight", val: 4.5, step: 0.5, min: 1, max: 16 },
        { id: "kv", label: "KV cache (GB)", val: 2.15, step: 0.5, min: 0 },
        { id: "bw", label: "GPU BW (GB/s)", val: 1008, step: 50, min: 20 }
      ],
      compute: v => {
        const w = (v.n * v.bits) / 8, tot = w + v.kv, tok = tot > 0 ? v.bw / tot : 0;
        return `Weights = (${v.n} × ${v.bits}) / 8 = ${fmt(w, 2)} GB\nWeights + KV = ${fmt(tot, 2)} GB VRAM\nBandwidth ceiling ≈ ${v.bw} / ${fmt(tot, 2)} = ${fmt(tok, 1)} tok/s`;
      }
    },
    "cfg-guidance-scale": {
      title: "Diffusion CFG Guidance",
      group: "Gen Media",
      inputs: [
        { id: "eu", label: "eps_uncond", val: 0.2, step: 0.05 },
        { id: "ec", label: "eps_cond", val: 0.6, step: 0.05 },
        { id: "w", label: "CFG scale w", val: 7.5, step: 0.5, min: 0 }
      ],
      compute: v => {
        const diff = v.ec - v.eu, res = v.eu + v.w * diff;
        return `Prompt direction = ${fmt(diff, 3)}\neps_cfg = ${v.eu} + ${v.w} × (${fmt(diff, 3)}) = ${fmt(res, 3)}`;
      }
    },
    "latent-diffusion-compression": {
      title: "Latent Diffusion VAE Ratio",
      group: "Gen Media",
      inputs: [
        { id: "h", label: "Height (px)", val: 1024, step: 128, min: 64 },
        { id: "w", label: "Width (px)", val: 1024, step: 128, min: 64 },
        { id: "f", label: "Downsample f", val: 8, step: 2, min: 1 },
        { id: "c", label: "Latent C", val: 4, step: 4, min: 1 }
      ],
      compute: v => {
        const f0 = Math.max(1, v.f), c0 = Math.max(1, v.c);
        const lh = Math.max(1, Math.round(v.h / f0)), lw = Math.max(1, Math.round(v.w / f0));
        const pix = v.h * v.w * 3, lat = lh * lw * c0;
        return `Pixel tensor = ${v.h} × ${v.w} × 3 = ${pix.toLocaleString()}\nLatent tensor = ${lh} × ${lw} × ${c0} = ${lat.toLocaleString()}\nCompression = ${fmt(pix / lat, 1)}× smaller`;
      }
    }
  };

  function renderCalculator(key) {
    const spec = CALC_SPECS[key];
    if (!spec) return null;
    const box = document.createElement("div");
    box.className = "calc-plate";

    const headBar = document.createElement("div");
    headBar.className = "calc-head";
    headBar.innerHTML = `<span class="calc-kicker">${esc(spec.title || "Calculator")} · ↔ drag labels</span><button type="button" class="calc-rst">Reset</button>`;

    const grid = document.createElement("div");
    grid.className = "calc-grid";
    const outWrap = document.createElement("div");
    outWrap.className = "calc-out";

    const controls = [];
    for (const inp of spec.inputs) {
      const label = document.createElement("label");
      label.className = "calc-field";
      const span = document.createElement("span");
      span.textContent = inp.label;
      let ctrl;
      if (inp.options) {
        ctrl = document.createElement("select");
        for (const [val, text] of inp.options) {
          const opt = document.createElement("option");
          opt.value = String(val);
          opt.textContent = text;
          if (String(val) === String(inp.val)) opt.selected = true;
          ctrl.append(opt);
        }
      } else {
        ctrl = document.createElement("input");
        ctrl.type = "number";
        ctrl.inputMode = "decimal";
        ctrl.value = String(inp.val);
        if (inp.step !== undefined) ctrl.step = String(inp.step);
        if (inp.min !== undefined) ctrl.min = String(inp.min);
        if (inp.max !== undefined) ctrl.max = String(inp.max);
        span.className = "calc-scrub";
        span.addEventListener("pointerdown", e => {
          e.preventDefault();
          const x0 = e.clientX, v0 = Number(ctrl.value) || 0;
          const step = Number(inp.step) || (Math.abs(v0) >= 10 ? 1 : 0.1);
          const dec = (String(step).split(".")[1] || "").length;
          span.classList.add("dragging");
          try { span.setPointerCapture(e.pointerId); } catch (_) {}
          const onMove = ev => {
            const ticks = Math.round((ev.clientX - x0) / 10);
            let nv = v0 + ticks * step;
            if (inp.min !== undefined) nv = Math.max(Number(inp.min), nv);
            if (inp.max !== undefined) nv = Math.min(Number(inp.max), nv);
            ctrl.value = String(dec ? Number(nv.toFixed(Math.min(6, dec + 1))) : Math.round(nv));
            update();
          };
          const onUp = () => {
            span.classList.remove("dragging");
            span.removeEventListener("pointermove", onMove);
            span.removeEventListener("pointerup", onUp);
            span.removeEventListener("pointercancel", onUp);
          };
          span.addEventListener("pointermove", onMove);
          span.addEventListener("pointerup", onUp);
          span.addEventListener("pointercancel", onUp);
        });
      }
      controls.push({ inp, ctrl });
      label.append(span, ctrl);
      grid.append(label);
    }

    const update = () => {
      const vals = {};
      for (const { inp, ctrl } of controls) {
        if (inp.options && isNaN(Number(ctrl.value))) vals[inp.id] = ctrl.value;
        else {
          const num = Number(ctrl.value);
          vals[inp.id] = Number.isFinite(num) ? num : inp.val;
        }
      }
      outWrap.innerHTML = "";
      outWrap.append(renderMathView(spec.compute(vals), { trace: true, bars: true }));
    };

    headBar.querySelector(".calc-rst").onclick = () => {
      for (const { inp, ctrl } of controls) ctrl.value = String(inp.val);
      update();
    };
    for (const { ctrl } of controls) {
      ctrl.addEventListener("input", update);
      ctrl.addEventListener("change", update);
    }
    update();
    box.append(headBar, grid, outWrap);
    return box;
  }

  // ---------- 4. Pure Math Helpers for the 7 Explorable Labs ----------
  const M = {
    rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; },
    gauss(r) { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); },
    solve(A, b) {
      const n = b.length, a = A.map((r, i) => [...r, b[i]]);
      for (let c = 0; c < n; c++) {
        let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
        [a[c], a[p]] = [a[p], a[c]];
        for (let r = c + 1; r < n; r++) { const k = a[r][c] / a[c][c]; for (let j = c; j <= n; j++) a[r][j] -= k * a[c][j]; }
      }
      const x = Array(n).fill(0);
      for (let r = n - 1; r >= 0; r--) { let s = a[r][n]; for (let j = r + 1; j < n; j++) s -= a[r][j] * x[j]; x[r] = s / a[r][r]; }
      return x;
    },
    cheb: (k, x) => Math.cos(k * Math.acos(Math.max(-1, Math.min(1, x)))),
    polyfit(xs, ys, deg, lam) {
      const n = deg + 1, A = Array.from({ length: n }, () => Array(n).fill(0)), b = Array(n).fill(0);
      xs.forEach((x, i) => { const r = Array.from({ length: n }, (_, k) => M.cheb(k, x)); for (let p = 0; p < n; p++) { b[p] += r[p] * ys[i]; for (let q = 0; q < n; q++) A[p][q] += r[p] * r[q]; } });
      for (let p = 0; p < n; p++) A[p][p] += lam + 1e-12;
      const c = M.solve(A, b);
      return x => c.reduce((s, ck, k) => s + ck * M.cheb(k, x), 0);
    },
    mse: (f0, xs, ys) => xs.reduce((s, x, i) => s + (f0(x) - ys[i]) ** 2, 0) / xs.length,
    softmax(v) { const m = Math.max(...v), e = v.map(x => Math.exp(x - m)), s = e.reduce((a, b) => a + b, 0); return e.map(x => x / s); },
    matmul: (A, B) => A.map(r => B[0].map((_, j) => r.reduce((s, x, k) => s + x * B[k][j], 0))),
    T: A => A[0].map((_, j) => A.map(r => r[j])),
    log2: x => Math.log(x) / Math.LN2,
    H2: p => [p, 1 - p].reduce((s, x) => s - (x > 0 ? x * M.log2(x) : 0), 0),
    deriv(fn, a, k) {
      if (fn === "sin") return Math.sin(a + k * Math.PI / 2);
      if (fn === "exp") return Math.exp(a);
      if (k === 0) return Math.log(1 + a);
      let fa = 1; for (let i = 1; i < k; i++) fa *= i;
      return (k % 2 ? 1 : -1) * fa / (1 + a) ** k;
    },
    taylor(fn, a, n, x) {
      let s = 0, fa = 1;
      for (let k = 0; k <= n; k++) { if (k) fa *= k; s += M.deriv(fn, a, k) / fa * (x - a) ** k; }
      return s;
    },
    eig2(a, b, c, d) {
      const tr = a + d, det = a * d - b * c, disc = tr * tr - 4 * det;
      if (disc < -1e-12) return [];
      const r = Math.sqrt(Math.max(0, disc)), ls = disc > 1e-12 ? [(tr + r) / 2, (tr - r) / 2] : [tr / 2];
      return ls.map(l => {
        const v = Math.abs(b) > 1e-9 ? [b, l - a] : Math.abs(c) > 1e-9 ? [l - d, c] : (Math.abs(l - a) < 1e-9 ? [1, 0] : [0, 1]);
        const n = Math.hypot(...v);
        return { l, v: [v[0] / n, v[1] / n] };
      });
    }
  };

  // ---------- 5. Explorable Lab Engine Primitives (EX) ----------
  const repainters = new Set();
  if (typeof MutationObserver !== "undefined" && typeof document !== "undefined") {
    new MutationObserver(() => repainters.forEach(fn => fn())).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    if (window.matchMedia) {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      if (mq.addEventListener) mq.addEventListener("change", () => repainters.forEach(fn => fn()));
    }
  }

  const EX = {
    css: name => {
      const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
      return v;
    },
    canvas(canvas, drawFn) {
      let cw = 340, ch = 340;
      const ctx = canvas.getContext("2d");
      const resize = () => {
        const rect = canvas.getBoundingClientRect();
        if (!rect.width) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        cw = rect.width; ch = rect.height;
        canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawFn(ctx, cw, ch);
      };
      const repaint = () => { if (canvas.isConnected) drawFn(ctx, cw, ch); else repainters.delete(repaint); };
      repainters.add(repaint);
      let ro = null;
      if (typeof ResizeObserver !== "undefined") { ro = new ResizeObserver(resize); ro.observe(canvas); }
      else window.addEventListener("resize", resize);
      requestAnimationFrame(resize);
      return { repaint, size: () => ({ cw, ch }), cleanup: () => { repainters.delete(repaint); if (ro) ro.disconnect(); } };
    },
    arrow(ctx, x1, y1, x2, y2, color, width, dashed = false) {
      const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
      if (len < 1) return;
      const ux = dx / len, uy = dy / len, head = Math.min(13, Math.max(8, width * 3.3));
      ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width; ctx.lineCap = "round";
      if (dashed) ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - ux * head * .65, y2 - uy * head * .65); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - ux * head - uy * head * .46, y2 - uy * head + ux * head * .46);
      ctx.lineTo(x2 - ux * head + uy * head * .46, y2 - uy * head - ux * head * .46);
      ctx.closePath(); ctx.fill(); ctx.restore();
    },
    handle(ctx, px, py, color, label, hot, drag) {
      ctx.save();
      ctx.beginPath(); ctx.arc(px, py, drag ? 16 : hot ? 13 : 9.5, 0, Math.PI * 2);
      ctx.fillStyle = color; ctx.globalAlpha = drag ? .3 : hot ? .22 : .14; ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(px, py, drag ? 7 : hot ? 6.5 : 5.5, 0, Math.PI * 2);
      ctx.fillStyle = EX.css("--surf") || "#fdfbf5"; ctx.fill();
      ctx.lineWidth = 2.4; ctx.strokeStyle = color; ctx.stroke();
      if (label) {
        ctx.font = "700 11.5px 'JetBrains Mono', monospace";
        const tw = ctx.measureText(label).width + 10;
        const maxX = (ctx.canvas.width / Math.min(window.devicePixelRatio || 1, 2)) - tw - 4;
        const ox = (px + 11 > maxX) ? Math.max(4, px - tw - 11) : px + 11;
        const oy = Math.max(15, py - 13);
        ctx.fillStyle = EX.css("--surf") || "#fdfbf5"; ctx.strokeStyle = color; ctx.lineWidth = 1.2;
        ctx.fillRect(ox, oy - 11, tw, 16); ctx.strokeRect(ox, oy - 11, tw, 16);
        ctx.fillStyle = color; ctx.fillText(label, ox + 5, oy + 1);
      }
      ctx.restore();
    },
    scrub(node, getVal, setVal, { min = -10, max = 10, step = 0.03, round = 2, onStart } = {}) {
      node.addEventListener("pointerdown", e => {
        e.preventDefault();
        if (onStart) onStart();
        const x0 = e.clientX, v0 = getVal();
        node.classList.add("dragging");
        try { node.setPointerCapture(e.pointerId); } catch (_) {}
        const onMove = ev => {
          const raw = v0 + (ev.clientX - x0) * step;
          const v = Math.max(min, Math.min(max, round === 0 ? Math.round(raw) : Number(raw.toFixed(round))));
          setVal(v);
        };
        const onUp = () => {
          node.classList.remove("dragging");
          node.removeEventListener("pointermove", onMove);
          node.removeEventListener("pointerup", onUp);
          node.removeEventListener("pointercancel", onUp);
        };
        node.addEventListener("pointermove", onMove);
        node.addEventListener("pointerup", onUp);
        node.addEventListener("pointercancel", onUp);
      });
    },
    linkTapHover(root, onTarget) {
      let locked = null;
      root.querySelectorAll("[data-hl]").forEach(n => {
        n.addEventListener("mouseenter", () => { if (!locked) onTarget(n.dataset.hl); });
        n.addEventListener("mouseleave", () => { if (!locked) onTarget(null); });
        n.addEventListener("click", () => {
          const t = n.dataset.hl;
          locked = locked === t ? null : t;
          onTarget(locked);
        });
      });
    },
    lerp(dur, onFrame, onDone) {
      let id = 0; const t0 = performance.now();
      const ease = u => u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      const tick = now => {
        const u = Math.min(1, (now - t0) / dur);
        onFrame(ease(u), u);
        if (u < 1) id = requestAnimationFrame(tick); else if (onDone) onDone();
      };
      id = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(id);
    }
  };

  // ---------- 6. The 7 Flagship Explorable Labs ----------
  const LABS = [
    {
      id: "matrix-grid", book: "book-math", ch: 2, sec: "2.1",
      tag: "Linear Algebra",
      title: "A matrix bends the grid",
      lead: "Drag î, ĵ, or v directly on the plane—or scrub matrix numbers and animate I → A.",
      q: "Why does a determinant of 0 mean the matrix has no inverse?",
      a: "Area 0 means the whole plane was squashed onto a line (or a point); many inputs land on the same output, so there is no way to undo it.",
      mount(body) {
        const PRESETS = [
          { name: "Stretch", m: [2, 0, 0, 3] }, { name: "Tilted", m: [2, 1, 1, 2] },
          { name: "Rotate 90°", m: [0, -1, 1, 0] }, { name: "Shear", m: [1, 1.2, 0, 1] },
          { name: "det = 0", m: [2, 1, 1, .5] }, { name: "Flip (det<0)", m: [1.5, .5, .5, -1.5] },
          { name: "Identity", m: [1, 0, 0, 1] }
        ];
        const st = { a: 2, b: 0, c: 0, d: 2, vx: 1.2, vy: 1, t: 1, hl: null, drag: null, hover: null, pre: -1 };
        let cancelAnim = null;
        const R = 4.6;
        const root = el(`<div class="ex-lab">
          <div class="ex-presets">${PRESETS.map((p, i) => `<button type="button" class="ex-pbtn" data-p="${i}">${p.name}</button>`).join("")}</div>
          <div class="ex-canvas-wrap">
            <canvas class="ex-canvas"></canvas>
            <div class="ex-probe"></div>
            <div class="ex-hint">Drag <b>î</b>, <b>ĵ</b>, or <b>v</b> on the plane</div>
          </div>
          <div class="ex-morph">
            <button type="button" class="ex-act" data-play>▶ Animate I → A</button>
            <span>t</span>
            <input type="range" min="0" max="1" step="0.005" value="1" data-morph />
            <b data-mval>1.00</b>
          </div>
          <div class="ex-box">
            <h4><span>Scrub Matrix · v</span><span style="color:var(--pri)">↔ drag numbers</span></h4>
            <div class="ex-eqrow">
              <div class="ex-mat">
                <span class="ex-scrub c1" data-var="a" data-hl="col1">2.0</span>
                <span class="ex-scrub c2" data-var="b" data-hl="col2">0.0</span>
                <span class="ex-scrub c1" data-var="c" data-hl="col1">0.0</span>
                <span class="ex-scrub c2" data-var="d" data-hl="col2">2.0</span>
              </div>
              <span>×</span>
              <div class="ex-mat vec">
                <span class="ex-scrub c3" data-var="vx" data-hl="vec">1.2</span>
                <span class="ex-scrub c3" data-var="vy" data-hl="vec">1.0</span>
              </div>
              <span>=</span>
              <div class="ex-mat vec"><span class="ex-out" data-ox>2.4</span><span class="ex-out" data-oy>2.0</span></div>
            </div>
            <div class="ex-decomp" data-decomp></div>
          </div>
          <div class="ex-box">
            <h4><span>Geometry</span><span>tap to highlight</span></h4>
            <div class="ex-metric" data-hl="det" data-detrow><span>Determinant (area)</span><b data-det>4.00</b></div>
            <div class="ex-metric" data-hl="det" data-rankrow><span>Invertible</span><b data-rank>Yes · Preserved</b></div>
            <div class="ex-chips" data-eigs></div>
          </div>
        </div>`);
        body.appendChild(root);
        const canvas = root.querySelector("canvas"), probe = root.querySelector(".ex-probe");
        const mSlider = root.querySelector("[data-morph]"), mVal = root.querySelector("[data-mval]");
        const curM = () => ({ a: 1 + (st.a - 1) * st.t, b: st.b * st.t, c: st.c * st.t, d: 1 + (st.d - 1) * st.t });
        const appM = (m, x, y) => [m.a * x + m.b * y, m.c * x + m.d * y];
        const f1 = v => (Math.abs(v) < 1e-9 ? 0 : v).toFixed(1).replace(/^-/, "−");

        function syncSide() {
          const m = curM(), [avx, avy] = appM(m, st.vx, st.vy);
          root.querySelector('[data-var="a"]').textContent = f1(st.a);
          root.querySelector('[data-var="b"]').textContent = f1(st.b);
          root.querySelector('[data-var="c"]').textContent = f1(st.c);
          root.querySelector('[data-var="d"]').textContent = f1(st.d);
          root.querySelector('[data-var="vx"]').textContent = f1(st.vx);
          root.querySelector('[data-var="vy"]').textContent = f1(st.vy);
          root.querySelector("[data-ox]").textContent = f1(avx);
          root.querySelector("[data-oy]").textContent = f1(avy);
          root.querySelector("[data-decomp]").innerHTML =
            `<b style="color:var(--easy)">Av</b> = ${f1(st.vx)}·<b style="color:var(--pri)">[${f1(m.a)},${f1(m.c)}]</b> + ${f1(st.vy)}·<b style="color:var(--shaky)">[${f1(m.b)},${f1(m.d)}]</b> = <b>[${f(avx, 2)}, ${f(avy, 2)}]</b>`;
          const det = m.a * m.d - m.b * m.c, sing = Math.abs(det) < .05, flip = det < -.05;
          root.querySelector("[data-det]").textContent = f(det, 2);
          root.querySelector("[data-detrow]").classList.toggle("warn", sing || flip);
          root.querySelector("[data-rankrow]").classList.toggle("warn", sing);
          root.querySelector("[data-rank]").textContent = sing ? "No · Rank 1 collapse" : flip ? "Yes · Flipped (det<0)" : "Yes · Preserved";
          const ev = M.eig2(st.a, st.b, st.c, st.d), ec = root.querySelector("[data-eigs]");
          ec.innerHTML = ev.length
            ? ev.map((e, i) => `<button type="button" class="ex-chip${st.hl === "eig" + i ? " on" : ""}" data-eig="${i}">λ${i + 1} = ${f(e.l, 2)}</button>`).join("")
            : `<span class="note" style="font-family:var(--mono);font-size:11.5px">No real eigenvectors (rotation)</span>`;
          ec.querySelectorAll("[data-eig]").forEach(b => {
            b.onclick = () => { const k = "eig" + b.dataset.eig; st.hl = st.hl === k ? null : k; cv.repaint(); };
          });
          root.querySelectorAll("[data-p]").forEach(b => b.classList.toggle("active", Number(b.dataset.p) === st.pre));
        }

        const cv = EX.canvas(canvas, (ctx, cw, ch) => {
          const toX = wx => ((wx + R) / (2 * R)) * cw, toY = wy => ((R - wy) / (2 * R)) * ch;
          const m = curM(), hl = st.hl;
          const cSurf = EX.css("--surf") || "#fdfbf5", cBord = EX.css("--line") || "#d5cdbd", cMut = EX.css("--mut") || "#655f54";
          const cBrand = EX.css("--pri") || "#1c4b8f", cWarn = EX.css("--shaky") || "#945d08", cSucc = EX.css("--easy") || "#1b6644", cAcc = EX.css("--acc") || "#b83324";
          ctx.fillStyle = cSurf; ctx.fillRect(0, 0, cw, ch);
          ctx.save(); ctx.strokeStyle = cBord; ctx.globalAlpha = .5; ctx.lineWidth = 1;
          for (let i = -5; i <= 5; i++) {
            ctx.beginPath(); ctx.moveTo(toX(i), 0); ctx.lineTo(toX(i), ch); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(0, toY(i)); ctx.lineTo(cw, toY(i)); ctx.stroke();
          }
          ctx.restore();
          for (let i = -5; i <= 5; i++) {
            const [vx1, vy1] = appM(m, i, -6), [vx2, vy2] = appM(m, i, 6);
            ctx.save(); ctx.strokeStyle = cBrand; ctx.globalAlpha = i === 0 ? .5 : hl === "col1" ? .45 : .18; ctx.lineWidth = i === 0 || hl === "col1" ? 1.5 : 1;
            ctx.beginPath(); ctx.moveTo(toX(vx1), toY(vy1)); ctx.lineTo(toX(vx2), toY(vy2)); ctx.stroke(); ctx.restore();
            const [hx1, hy1] = appM(m, -6, i), [hx2, hy2] = appM(m, 6, i);
            ctx.save(); ctx.strokeStyle = hl === "col2" ? cWarn : cBrand; ctx.globalAlpha = i === 0 ? .5 : hl === "col2" ? .45 : .18; ctx.lineWidth = i === 0 || hl === "col2" ? 1.5 : 1;
            ctx.beginPath(); ctx.moveTo(toX(hx1), toY(hy1)); ctx.lineTo(toX(hx2), toY(hy2)); ctx.stroke(); ctx.restore();
          }
          ctx.save(); ctx.strokeStyle = cMut; ctx.globalAlpha = .7; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(toX(0), 0); ctx.lineTo(toX(0), ch); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, toY(0)); ctx.lineTo(cw, toY(0)); ctx.stroke(); ctx.restore();

          const det = m.a * m.d - m.b * m.c, flip = det < -1e-4, sing = Math.abs(det) <= .04;
          const sq = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => appM(m, x, y));
          ctx.save(); ctx.beginPath();
          sq.forEach(([x, y], k) => k ? ctx.lineTo(toX(x), toY(y)) : ctx.moveTo(toX(x), toY(y)));
          ctx.closePath(); ctx.fillStyle = flip ? cAcc : cWarn; ctx.globalAlpha = hl === "det" ? .36 : .18; ctx.fill();
          ctx.globalAlpha = hl === "det" ? .95 : .65; ctx.strokeStyle = flip ? cAcc : cWarn; ctx.lineWidth = hl === "det" ? 2.4 : 1.5;
          if (flip) ctx.setLineDash([4, 3]); ctx.stroke();
          if (!sing) {
            ctx.setLineDash([]); ctx.globalAlpha = .9; ctx.font = "700 11px 'JetBrains Mono', monospace";
            ctx.fillStyle = flip ? cAcc : cWarn; ctx.textAlign = "center";
            ctx.fillText(`det=${f(det, 1)}`, toX((sq[0][0] + sq[2][0]) / 2), toY((sq[0][1] + sq[2][1]) / 2) + 4);
          }
          ctx.restore();

          M.eig2(st.a, st.b, st.c, st.d).forEach((e, idx) => {
            const hot = hl === "eig" + idx;
            ctx.save(); ctx.strokeStyle = cSucc; ctx.globalAlpha = hot ? .95 : .42; ctx.lineWidth = hot ? 2.5 : 1.4; ctx.setLineDash([7, 5]);
            ctx.beginPath(); ctx.moveTo(toX(-8 * e.v[0]), toY(-8 * e.v[1])); ctx.lineTo(toX(8 * e.v[0]), toY(8 * e.v[1])); ctx.stroke();
            if (hot) {
              ctx.setLineDash([]); const u = [e.v[0] * 1.4, e.v[1] * 1.4], au = appM(m, u[0], u[1]);
              EX.arrow(ctx, toX(0), toY(0), toX(u[0]), toY(u[1]), cMut, 2, true);
              EX.arrow(ctx, toX(0), toY(0), toX(au[0]), toY(au[1]), cSucc, 3.2, false);
            }
            ctx.restore();
          });

          const [avx, avy] = appM(m, st.vx, st.vy), [xix, xiy] = [st.vx * m.a, st.vx * m.c];
          EX.arrow(ctx, toX(0), toY(0), toX(st.vx), toY(st.vy), cSucc, hl === "vec" ? 2.2 : 1.5, true);
          ctx.save(); ctx.setLineDash([4, 3]); ctx.lineWidth = hl === "vec" ? 2 : 1.2;
          ctx.strokeStyle = cBrand; ctx.globalAlpha = hl === "vec" || hl === "col1" ? .85 : .35;
          ctx.beginPath(); ctx.moveTo(toX(0), toY(0)); ctx.lineTo(toX(xix), toY(xiy)); ctx.stroke();
          ctx.strokeStyle = cWarn; ctx.globalAlpha = hl === "vec" || hl === "col2" ? .85 : .35;
          ctx.beginPath(); ctx.moveTo(toX(xix), toY(xiy)); ctx.lineTo(toX(avx), toY(avy)); ctx.stroke(); ctx.restore();

          EX.arrow(ctx, toX(0), toY(0), toX(avx), toY(avy), cSucc, hl === "vec" || st.drag === "v" ? 3.6 : 2.6);
          EX.arrow(ctx, toX(0), toY(0), toX(m.a), toY(m.c), cBrand, hl === "col1" || st.drag === "i" ? 4.2 : 3);
          EX.arrow(ctx, toX(0), toY(0), toX(m.b), toY(m.d), cWarn, hl === "col2" || st.drag === "j" ? 4.2 : 3);
          EX.handle(ctx, toX(m.a), toY(m.c), cBrand, "î", st.hover === "i" || hl === "col1", st.drag === "i");
          EX.handle(ctx, toX(m.b), toY(m.d), cWarn, "ĵ", st.hover === "j" || hl === "col2", st.drag === "j");
          EX.handle(ctx, toX(st.vx), toY(st.vy), cSucc, "v", st.hover === "v" || hl === "vec", st.drag === "v");
          ctx.save(); ctx.font = "700 11px 'JetBrains Mono', monospace"; ctx.fillStyle = cSucc;
          ctx.fillText("Av", toX(avx) + 7, toY(avy) - 6); ctx.restore();
          syncSide();
        });

        root.querySelectorAll("[data-p]").forEach(b => b.onclick = () => {
          if (cancelAnim) cancelAnim();
          const idx = Number(b.dataset.p), [ta, tb, tc, td] = PRESETS[idx].m, s0 = { ...st };
          st.pre = idx;
          cancelAnim = EX.lerp(560, e => {
            st.a = s0.a + (ta - s0.a) * e; st.b = s0.b + (tb - s0.b) * e;
            st.c = s0.c + (tc - s0.c) * e; st.d = s0.d + (td - s0.d) * e;
            st.t = s0.t + (1 - s0.t) * e; mSlider.value = st.t; mVal.textContent = st.t.toFixed(2);
            cv.repaint();
          }, () => { cancelAnim = null; });
        });
        root.querySelector("[data-play]").onclick = () => {
          if (cancelAnim) cancelAnim();
          cancelAnim = EX.lerp(950, e => { st.t = e; mSlider.value = st.t; mVal.textContent = st.t.toFixed(2); cv.repaint(); }, () => { cancelAnim = null; });
        };
        mSlider.oninput = e => { if (cancelAnim) { cancelAnim(); cancelAnim = null; } st.t = +e.target.value; mVal.textContent = st.t.toFixed(2); cv.repaint(); };

        const hit = (px, py) => {
          const { cw, ch } = cv.size(), toX = wx => ((wx + R) / (2 * R)) * cw, toY = wy => ((R - wy) / (2 * R)) * ch, m = curM();
          let best = null, bd = 30;
          for (const [id, x, y] of [["i", toX(m.a), toY(m.c)], ["j", toX(m.b), toY(m.d)], ["v", toX(st.vx), toY(st.vy)]]) {
            const d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; best = id; }
          }
          return best;
        };
        canvas.onpointerdown = e => {
          const rect = canvas.getBoundingClientRect(), h = hit(e.clientX - rect.left, e.clientY - rect.top);
          if (!h) return;
          if (cancelAnim) { cancelAnim(); cancelAnim = null; }
          if (h !== "v" && st.t < 1) { st.t = 1; mSlider.value = 1; mVal.textContent = "1.00"; }
          st.drag = h; st.pre = -1; canvas.setPointerCapture(e.pointerId); cv.repaint();
        };
        canvas.onpointermove = e => {
          const rect = canvas.getBoundingClientRect(), px = e.clientX - rect.left, py = e.clientY - rect.top;
          const wx = (px / rect.width) * (2 * R) - R, wy = R - (py / rect.height) * (2 * R);
          if (st.drag) {
            const snap = v => { const n = Math.round(v * 2) / 2; return Math.abs(v - n) < .09 ? n : +v.toFixed(2); };
            const cx = Math.max(-4.2, Math.min(4.2, snap(wx))), cy = Math.max(-4.2, Math.min(4.2, snap(wy)));
            if (st.drag === "i") { st.a = cx; st.c = cy; } else if (st.drag === "j") { st.b = cx; st.d = cy; } else { st.vx = cx; st.vy = cy; }
            probe.textContent = `(${f1(cx)}, ${f1(cy)})`; probe.classList.add("show"); cv.repaint();
          }
        };
        canvas.onpointerup = canvas.onpointercancel = () => { if (!st.drag) return; st.drag = null; probe.classList.remove("show"); cv.repaint(); };
        root.querySelectorAll("[data-var]").forEach(n => {
          const k = n.dataset.var;
          EX.scrub(n, () => st[k], v => { st[k] = v; st.pre = -1; cv.repaint(); }, {
            min: -4, max: 4, onStart: () => { if (cancelAnim) { cancelAnim(); cancelAnim = null; } if (k !== "vx" && k !== "vy" && st.t < 1) { st.t = 1; mSlider.value = 1; mVal.textContent = "1.00"; } }
          });
        });
        EX.linkTapHover(root, t => { st.hl = t; cv.repaint(); });
        return () => { if (cancelAnim) cancelAnim(); cv.cleanup(); };
      }
    },
    {
      id: "taylor", book: "book-math", ch: 4, sec: "4.6",
      tag: "Calculus",
      title: "Taylor polynomials",
      lead: "Drag the amber center a along the curve, slide order n, and tap anywhere to measure exact vertical error.",
      q: "Why does gradient descent with a small step work even though it only uses the order-1 picture?",
      a: "Close to the current point the tangent line is an accurate model; the error grows with the square of the distance, so small steps keep it negligible.",
      mount(body) {
        const FNS = {
          sin: { label: "sin(x)", fn: Math.sin, xr: [-5, 5], yr: [-2.5, 2.5], amin: -3.5, amax: 3.5 },
          exp: { label: "eˣ", fn: Math.exp, xr: [-3.5, 3], yr: [-1, 12], amin: -2, amax: 2 },
          log: { label: "ln(1+x)", fn: x => x > -1 ? Math.log(1 + x) : NaN, xr: [-1.1, 3.2], yr: [-3, 2], amin: -.6, amax: 2 }
        };
        const st = { fn: "sin", n: 1, a: 0, hoverX: 1, dragA: false };
        const pad = { l: 38, r: 14, t: 14, b: 28 };
        const root = el(`<div class="ex-lab">
          <div class="ex-presets">
            ${Object.entries(FNS).map(([k, v]) => `<button type="button" class="ex-pbtn ${k === "sin" ? "active" : ""}" data-fn="${k}">${v.label}</button>`).join("")}
          </div>
          <div class="ex-canvas-wrap">
            <canvas class="ex-canvas wide"></canvas>
            <div class="ex-probe"></div>
            <div class="ex-hint">Drag <b>a</b> or tap anywhere to probe error</div>
          </div>
          <div class="ex-morph">
            <span>Order <b>n</b></span>
            <input type="range" min="0" max="9" step="1" value="1" data-nsl />
            <b data-nval>1</b>
            <span style="margin-left:6px">a = <span class="ex-scrub c2" data-a>0.00</span></span>
          </div>
          <div class="ex-box">
            <h4><span>Error Caliper</span><span data-hx>at x = 1.00</span></h4>
            <div class="ex-metric"><span>True f(x)</span><b data-fval>–</b></div>
            <div class="ex-metric"><span>Order-<span data-nord>1</span> Pₙ(x)</span><b style="color:var(--pri)" data-pval>–</b></div>
            <div class="ex-metric" data-errrow><span>|f(x) − Pₙ(x)|</span><b data-eval>–</b></div>
          </div>
          <div class="ex-box">
            <h4><span>Takeaway</span></h4>
            <div class="ex-note" data-note></div>
          </div>
        </div>`);
        body.appendChild(root);
        const canvas = root.querySelector("canvas"), probe = root.querySelector(".ex-probe");
        const nSl = root.querySelector("[data-nsl]"), nVal = root.querySelector("[data-nval]"), aScrub = root.querySelector("[data-a]");

        const syncUI = () => {
          const cfg = FNS[st.fn], x = st.hoverX, tv = cfg.fn(x), pv = M.taylor(st.fn, st.a, st.n, x), err = Math.abs(tv - pv);
          nSl.value = st.n; nVal.textContent = st.n; aScrub.textContent = f(st.a, 2);
          root.querySelector("[data-hx]").textContent = `at x = ${f(x, 2)}`;
          root.querySelector("[data-nord]").textContent = st.n;
          root.querySelector("[data-fval]").textContent = isFinite(tv) ? f(tv, 4) : "undefined";
          root.querySelector("[data-pval]").textContent = isFinite(pv) ? f(pv, 4) : "–";
          root.querySelector("[data-eval]").textContent = isFinite(err) ? sci(err) : "–";
          root.querySelector("[data-errrow]").classList.toggle("warn", isFinite(err) && err > .5);
          root.querySelector("[data-note]").textContent = st.fn === "log"
            ? "ln(1 + x) hits a wall at x = −1 (crimson dashed line). No matter how high you push order n, the Taylor series only converges inside that radius of a."
            : st.n === 0 ? "Order 0 is a flat constant f(a). Raise to order 1 to match the slope."
            : st.n === 1 ? "Order 1 is the tangent line — what gradient descent uses at every step."
            : st.n === 2 ? "Order 2 matches curvature (the Hessian) — what Newton's method uses."
            : `Order ${st.n} hugs ${cfg.label} tightly around a = ${f(st.a, 2)} before peeling off at the edges.`;
          root.querySelectorAll("[data-fn]").forEach(b => b.classList.toggle("active", b.dataset.fn === st.fn));
        };

        const cv = EX.canvas(canvas, (ctx, cw, ch) => {
          const cfg = FNS[st.fn], [x0, x1] = cfg.xr, [y0, y1] = cfg.yr;
          const X = x => pad.l + (x - x0) / (x1 - x0) * (cw - pad.l - pad.r);
          const Y = y => pad.t + (1 - (y - y0) / (y1 - y0)) * (ch - pad.t - pad.b);
          const cSurf = EX.css("--surf") || "#fdfbf5", cBord = EX.css("--line") || "#d5cdbd", cMut = EX.css("--mut") || "#655f54";
          const cBrand = EX.css("--pri") || "#1c4b8f", cWarn = EX.css("--shaky") || "#945d08", cAcc = EX.css("--acc") || "#b83324";
          ctx.fillStyle = cSurf; ctx.fillRect(0, 0, cw, ch);
          ctx.save(); ctx.strokeStyle = cBord; ctx.globalAlpha = .5;
          for (let gx = Math.ceil(x0); gx <= Math.floor(x1); gx++) { ctx.beginPath(); ctx.moveTo(X(gx), pad.t); ctx.lineTo(X(gx), ch - pad.b); ctx.stroke(); }
          for (let gy = Math.ceil(y0); gy <= Math.floor(y1); gy += (y1 - y0 > 8 ? 2 : 1)) { ctx.beginPath(); ctx.moveTo(pad.l, Y(gy)); ctx.lineTo(cw - pad.r, Y(gy)); ctx.stroke(); }
          ctx.strokeStyle = cMut; ctx.globalAlpha = .8; ctx.lineWidth = 1.2;
          if (y0 <= 0 && y1 >= 0) { ctx.beginPath(); ctx.moveTo(pad.l, Y(0)); ctx.lineTo(cw - pad.r, Y(0)); ctx.stroke(); }
          if (x0 <= 0 && x1 >= 0) { ctx.beginPath(); ctx.moveTo(X(0), pad.t); ctx.lineTo(X(0), ch - pad.b); ctx.stroke(); }
          ctx.fillStyle = cMut; ctx.font = "500 10px 'JetBrains Mono', monospace";
          for (let gx = Math.ceil(x0); gx <= Math.floor(x1); gx++) ctx.fillText(String(gx), X(gx) - 4, ch - pad.b + 14);
          ctx.restore();

          ctx.save(); ctx.beginPath(); ctx.rect(pad.l, pad.t, cw - pad.l - pad.r, ch - pad.t - pad.b); ctx.clip();
          if (st.fn === "log") {
            ctx.save(); ctx.strokeStyle = cAcc; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.moveTo(X(-1), pad.t); ctx.lineTo(X(-1), ch - pad.b); ctx.stroke();
            ctx.fillStyle = cAcc; ctx.font = "700 10.5px 'JetBrains Mono', monospace";
            ctx.fillText("wall x=−1", X(-1) + 5, pad.t + 14); ctx.restore();
          }
          const drawCurve = (fn, color, width, dash = false) => {
            ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width; if (dash) ctx.setLineDash([5, 4]);
            ctx.beginPath(); let pen = false;
            for (let i = 0; i <= 220; i++) {
              const xv = x0 + (x1 - x0) * i / 220, yv = fn(xv);
              if (isFinite(yv) && yv >= y0 - 20 && yv <= y1 + 20) { const px = X(xv), py = Y(yv); pen ? ctx.lineTo(px, py) : ctx.moveTo(px, py); pen = true; } else pen = false;
            }
            ctx.stroke(); ctx.restore();
          };
          drawCurve(cfg.fn, cMut, 2.2, true);
          drawCurve(x => M.taylor(st.fn, st.a, st.n, x), cBrand, 2.8, false);
          const hx = st.hoverX, htv = cfg.fn(hx), hpv = M.taylor(st.fn, st.a, st.n, hx);
          if (isFinite(htv) && isFinite(hpv)) {
            ctx.save(); ctx.strokeStyle = cAcc; ctx.lineWidth = 2.4;
            ctx.beginPath(); ctx.moveTo(X(hx), Y(htv)); ctx.lineTo(X(hx), Y(hpv)); ctx.stroke();
            ctx.fillStyle = cMut; ctx.beginPath(); ctx.arc(X(hx), Y(htv), 4, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = cBrand; ctx.beginPath(); ctx.arc(X(hx), Y(hpv), 4.5, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
          }
          const fa = cfg.fn(st.a);
          ctx.save(); ctx.strokeStyle = cWarn; ctx.setLineDash([4, 4]); ctx.globalAlpha = .7;
          ctx.beginPath(); ctx.moveTo(X(st.a), pad.t); ctx.lineTo(X(st.a), ch - pad.b); ctx.stroke(); ctx.restore();
          ctx.restore();
          if (isFinite(fa)) EX.handle(ctx, X(st.a), Y(fa), cWarn, `a=${f(st.a, 1)}`, false, st.dragA);
          syncUI();
        });

        root.querySelectorAll("[data-fn]").forEach(b => b.onclick = () => {
          st.fn = b.dataset.fn;
          const cfg = FNS[st.fn];
          st.a = Math.max(cfg.amin, Math.min(cfg.amax, st.a));
          st.hoverX = Math.min(cfg.xr[1] - .4, st.a + 1);
          cv.repaint();
        });
        nSl.oninput = e => { st.n = +e.target.value; cv.repaint(); };
        EX.scrub(aScrub, () => st.a, v => { const c = FNS[st.fn]; st.a = Math.max(c.amin, Math.min(c.amax, v)); cv.repaint(); }, { min: -3.5, max: 3.5, step: .02, round: 2 });

        const toW = e => {
          const rect = canvas.getBoundingClientRect(), cfg = FNS[st.fn], [x0, x1] = cfg.xr, [y0, y1] = cfg.yr;
          const px = e.clientX - rect.left, py = e.clientY - rect.top;
          const wx = x0 + (px - pad.l) / (rect.width - pad.l - pad.r) * (x1 - x0);
          const ax = pad.l + (st.a - x0) / (x1 - x0) * (rect.width - pad.l - pad.r);
          const ay = pad.t + (1 - (cfg.fn(st.a) - y0) / (y1 - y0)) * (rect.height - pad.t - pad.b);
          return { wx, distA: Math.hypot(px - ax, py - ay) };
        };
        canvas.onpointerdown = e => {
          const { wx, distA } = toW(e), cfg = FNS[st.fn];
          if (distA < 32) { st.dragA = true; canvas.setPointerCapture(e.pointerId); cv.repaint(); }
          else {
            st.hoverX = Math.max(cfg.xr[0] + .05, Math.min(cfg.xr[1] - .05, wx));
            const err = Math.abs(cfg.fn(st.hoverX) - M.taylor(st.fn, st.a, st.n, st.hoverX));
            probe.textContent = `x=${f(st.hoverX, 2)} · err=${isFinite(err) ? sci(err) : "–"}`; probe.classList.add("show");
            cv.repaint();
          }
        };
        canvas.onpointermove = e => {
          if (!st.dragA) return;
          const { wx } = toW(e), cfg = FNS[st.fn];
          st.a = Math.max(cfg.amin, Math.min(cfg.amax, +wx.toFixed(2)));
          probe.textContent = `center a = ${f(st.a, 2)}`; probe.classList.add("show"); cv.repaint();
        };
        canvas.onpointerup = canvas.onpointercancel = () => { st.dragA = false; cv.repaint(); };
        return () => cv.cleanup();
      }
    },
    {
      id: "overfit", book: "chapters", ch: 2, sec: "2.3",
      tag: "Generalization",
      title: "Underfitting, overfitting & ridge",
      lead: "Drag blue training dots (or tap empty space to add one) and watch test MSE react. Tap Train/Test MSE to draw residuals.",
      q: "Why does train error keep falling as degree rises, but test error doesn't?",
      a: "More degrees always let the curve hit the training points more closely, including their noise; that noise does not repeat in new data, so test error rises once the fit starts chasing it.",
      mount(body) {
        const r = M.rng(11), TR0 = Array.from({ length: 12 }, (_, i) => -1 + 2 * (i + .5) / 12 + (r() - .5) * .1), tru = x => Math.sin(Math.PI * x);
        const TY0 = TR0.map(x => tru(x) + M.gauss(r) * .25), r2 = M.rng(29), TE = Array.from({ length: 40 }, () => -1 + 2 * r2()), TEY = TE.map(x => tru(x) + M.gauss(r2) * .25);
        const st = { xs: TR0.slice(), ys: TY0.slice(), deg: 3, lam: -9, drag: -1, hl: null };
        const pad = { l: 36, r: 14, t: 14, b: 28 };
        const root = el(`<div class="ex-lab">
          <div class="ex-presets">
            <button type="button" class="ex-pbtn" data-pre="1,-9">Underfit (1)</button>
            <button type="button" class="ex-pbtn active" data-pre="3,-9">Sweet Spot (3)</button>
            <button type="button" class="ex-pbtn" data-pre="11,-9">Overfit (11)</button>
            <button type="button" class="ex-pbtn" data-pre="11,-2">Ridge (11, λ=10⁻²)</button>
            <button type="button" class="ex-pbtn" data-rst>Reset</button>
          </div>
          <div class="ex-canvas-wrap">
            <canvas class="ex-canvas wide"></canvas>
            <div class="ex-probe"></div>
            <div class="ex-hint">Drag blue dots · Tap empty space to add</div>
          </div>
          <div class="ex-morph">
            <span>Deg <b data-deg>3</b></span>
            <input type="range" min="0" max="11" step="1" value="3" data-dsl />
            <span>log₁₀λ <b data-lam>off</b></span>
            <input type="range" min="-9" max="1" step="0.5" value="-9" data-lsl />
          </div>
          <div class="ex-box">
            <h4><span>Live Loss</span><span>tap to show residuals</span></h4>
            <div class="ex-metric" data-hl="train"><span>Train MSE (<span data-nc>12</span> pts)</span><b style="color:var(--pri)" data-tr>–</b></div>
            <div class="ex-metric" data-hl="test" data-terow><span>Test MSE (40 unseen)</span><b data-te>–</b></div>
          </div>
          <div class="ex-box">
            <h4><span>Diagnosis</span></h4>
            <div class="ex-note" data-diag></div>
          </div>
        </div>`);
        body.appendChild(root);
        const canvas = root.querySelector("canvas"), probe = root.querySelector(".ex-probe");
        const dSl = root.querySelector("[data-dsl]"), lSl = root.querySelector("[data-lsl]");

        const cv = EX.canvas(canvas, (ctx, cw, ch) => {
          const X = x => pad.l + (x + 1) / 2 * (cw - pad.l - pad.r), Y = y => pad.t + (1 - (y + 2.2) / 4.4) * (ch - pad.t - pad.b);
          const lamVal = st.lam <= -9 ? 0 : 10 ** st.lam;
          const deg = Math.min(st.deg, Math.max(0, st.xs.length - 1));
          const fit = M.polyfit(st.xs, st.ys, deg, lamVal);
          const tr = M.mse(fit, st.xs, st.ys), te = M.mse(fit, TE, TEY);
          const cSurf = EX.css("--surf") || "#fdfbf5", cBord = EX.css("--line") || "#d5cdbd", cMut = EX.css("--mut") || "#655f54";
          const cBrand = EX.css("--pri") || "#1c4b8f", cWarn = EX.css("--shaky") || "#945d08", cAcc = EX.css("--acc") || "#b83324";
          ctx.fillStyle = cSurf; ctx.fillRect(0, 0, cw, ch);
          ctx.save(); ctx.strokeStyle = cBord; ctx.globalAlpha = .5;
          for (let gx = -1; gx <= 1; gx += .5) { ctx.beginPath(); ctx.moveTo(X(gx), pad.t); ctx.lineTo(X(gx), ch - pad.b); ctx.stroke(); }
          for (let gy = -2; gy <= 2; gy += 1) { ctx.beginPath(); ctx.moveTo(pad.l, Y(gy)); ctx.lineTo(cw - pad.r, Y(gy)); ctx.stroke(); }
          ctx.strokeStyle = cMut; ctx.globalAlpha = .8; ctx.beginPath(); ctx.moveTo(pad.l, Y(0)); ctx.lineTo(cw - pad.r, Y(0)); ctx.stroke(); ctx.restore();

          ctx.save(); ctx.beginPath(); ctx.rect(pad.l, pad.t, cw - pad.l - pad.r, ch - pad.t - pad.b); ctx.clip();
          ctx.save(); ctx.strokeStyle = cMut; ctx.lineWidth = 1.8; ctx.setLineDash([5, 4]);
          ctx.beginPath(); for (let i = 0; i <= 180; i++) { const x = -1 + 2 * i / 180; i ? ctx.lineTo(X(x), Y(tru(x))) : ctx.moveTo(X(x), Y(tru(x))); } ctx.stroke(); ctx.restore();
          ctx.save(); ctx.strokeStyle = cAcc; ctx.lineWidth = 2.8;
          ctx.beginPath(); for (let i = 0; i <= 220; i++) { const x = -1 + 2 * i / 220, y = Math.max(-6, Math.min(6, fit(x))); i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)); } ctx.stroke(); ctx.restore();
          if (st.hl === "train") {
            ctx.save(); ctx.strokeStyle = cBrand; ctx.lineWidth = 1.6; ctx.globalAlpha = .85;
            st.xs.forEach((x, i) => { ctx.beginPath(); ctx.moveTo(X(x), Y(st.ys[i])); ctx.lineTo(X(x), Y(fit(x))); ctx.stroke(); }); ctx.restore();
          } else if (st.hl === "test") {
            ctx.save(); ctx.strokeStyle = cWarn; ctx.lineWidth = 1.3; ctx.globalAlpha = .75;
            TE.forEach((x, i) => { ctx.beginPath(); ctx.moveTo(X(x), Y(TEY[i])); ctx.lineTo(X(x), Y(Math.max(-3, Math.min(3, fit(x))))); ctx.stroke(); }); ctx.restore();
          }
          ctx.save(); ctx.fillStyle = cWarn; ctx.globalAlpha = st.hl === "test" ? .95 : .52;
          TE.forEach((x, i) => { ctx.beginPath(); ctx.arc(X(x), Y(TEY[i]), 3.2, 0, Math.PI * 2); ctx.fill(); }); ctx.restore();
          st.xs.forEach((x, i) => {
            const hot = i === st.drag;
            ctx.save(); ctx.beginPath(); ctx.arc(X(x), Y(st.ys[i]), hot ? 7.5 : 5.5, 0, Math.PI * 2);
            ctx.fillStyle = hot ? cSurf : cBrand; ctx.fill();
            ctx.strokeStyle = hot ? cAcc : cSurf; ctx.lineWidth = hot ? 2.5 : 1.4; ctx.stroke(); ctx.restore();
          });
          ctx.restore();

          dSl.value = st.deg; lSl.value = st.lam;
          root.querySelector("[data-deg]").textContent = st.deg;
          root.querySelector("[data-lam]").textContent = st.lam <= -9 ? "off" : st.lam;
          root.querySelector("[data-nc]").textContent = st.xs.length;
          root.querySelector("[data-tr]").textContent = f(tr, 3);
          root.querySelector("[data-te]").textContent = f(te, 3);
          root.querySelector("[data-terow]").classList.toggle("warn", te > .4);
          root.querySelector("[data-diag]").textContent = st.deg <= 1
            ? "Underfit: too rigid to bend with sin(πx), so both train and test errors stay high."
            : st.deg >= 8 && st.lam <= -6
            ? "Overfit: drag a single blue dot slightly — the whole curve whips wildly! Raise λ to damp those swings."
            : "Balanced: try dragging one training point into an outlier, then raise degree to 11 to see variance explode without ridge.";
        });

        root.querySelectorAll("[data-pre]").forEach(b => b.onclick = () => {
          const [d, l] = b.dataset.pre.split(",").map(Number); st.deg = d; st.lam = l;
          root.querySelectorAll("[data-pre]").forEach(x => x.classList.toggle("active", x === b)); cv.repaint();
        });
        root.querySelector("[data-rst]").onclick = () => { st.xs = TR0.slice(); st.ys = TY0.slice(); cv.repaint(); };
        dSl.oninput = e => { st.deg = +e.target.value; cv.repaint(); };
        lSl.oninput = e => { st.lam = +e.target.value; cv.repaint(); };
        EX.linkTapHover(root, t => { st.hl = t; cv.repaint(); });

        const pick = e => {
          const rect = canvas.getBoundingClientRect(), px = e.clientX - rect.left, py = e.clientY - rect.top;
          const wx = -1 + (px - pad.l) / (rect.width - pad.l - pad.r) * 2;
          const wy = 2.2 - (py - pad.t) / (rect.height - pad.t - pad.b) * 4.4;
          let idx = -1, bd = 24;
          st.xs.forEach((x, i) => {
            const qx = pad.l + (x + 1) / 2 * (rect.width - pad.l - pad.r), qy = pad.t + (1 - (st.ys[i] + 2.2) / 4.4) * (rect.height - pad.t - pad.b);
            const d = Math.hypot(px - qx, py - qy); if (d < bd) { bd = d; idx = i; }
          });
          return { wx, wy, idx };
        };
        canvas.onpointerdown = e => {
          const { wx, wy, idx } = pick(e);
          if (idx >= 0) { st.drag = idx; canvas.setPointerCapture(e.pointerId); cv.repaint(); }
          else if (wx >= -1 && wx <= 1 && wy >= -2.1 && wy <= 2.1 && st.xs.length < 24) {
            st.xs.push(+wx.toFixed(3)); st.ys.push(+wy.toFixed(3)); st.drag = st.xs.length - 1; canvas.setPointerCapture(e.pointerId); cv.repaint();
          }
        };
        canvas.onpointermove = e => {
          if (st.drag < 0) return;
          const { wx, wy } = pick(e);
          st.xs[st.drag] = Math.max(-.98, Math.min(.98, wx));
          st.ys[st.drag] = Math.max(-2.1, Math.min(2.1, wy));
          probe.textContent = `(${f(st.xs[st.drag], 2)}, ${f(st.ys[st.drag], 2)})`; probe.classList.add("show"); cv.repaint();
        };
        canvas.onpointerup = canvas.onpointercancel = () => { st.drag = -1; probe.classList.remove("show"); cv.repaint(); };
        return () => cv.cleanup();
      }
    },
    {
      id: "entropy-gain", book: "chapters", ch: 3, sec: "3.3",
      tag: "Information Theory",
      title: "Entropy & Information Gain",
      lead: "Tap any transaction to move it between Left and Right buckets—watch the entropy hill H(p), chord, and Gain formula update live.",
      q: "Why does isolating a single pure bucket (even a small one like 2F, 0L) beat a 50/50 split where both sides stay mixed?",
      a: "The entropy hill H(p) is concave: dropping one endpoint all the way to H = 0 pulls the weighted-average chord sharply below the peak, giving a larger vertical drop (Information Gain).",
      mount(body) {
        const INIT = [
          { id: 1, cls: "F", side: 0 }, { id: 2, cls: "F", side: 0 }, { id: 3, cls: "F", side: 1 }, { id: 4, cls: "F", side: 1 },
          { id: 5, cls: "L", side: 1 }, { id: 6, cls: "L", side: 1 }, { id: 7, cls: "L", side: 1 }, { id: 8, cls: "L", side: 1 }
        ];
        const SPLITS = [
          { name: "Split A [3F,1L | 1F,3L]", sides: [0, 0, 0, 1, 0, 1, 1, 1] },
          { name: "Split B [2F,0L | 2F,4L]", sides: [0, 0, 1, 1, 1, 1, 1, 1] },
          { name: "Perfect [4F,0L | 0F,4L]", sides: [0, 0, 0, 0, 1, 1, 1, 1] },
          { name: "Useless [2F,2L | 2F,2L]", sides: [0, 0, 1, 1, 0, 0, 1, 1] }
        ];
        const st = { txs: INIT.map(x => ({ ...x })), hl: null };
        const pad = { l: 38, r: 16, t: 16, b: 44 };
        const root = el(`<div class="ex-lab">
          <div class="ex-presets">${SPLITS.map((s, i) => `<button type="button" class="ex-pbtn ${i === 1 ? "active" : ""}" data-sp="${i}">${s.name}</button>`).join("")}</div>
          <div class="ex-buckets">
            <div class="ex-bucket b-left">
              <div class="ex-bhead"><b style="color:var(--pri)">LEFT BUCKET</b><span data-lstat></span></div>
              <div class="ex-dots" data-ldots></div>
              <div class="ex-hrow"><span>H(Left)</span><b style="color:var(--pri)" data-lh>0.000 bit</b></div>
              <div class="ex-hbar"><span data-lbar style="background:var(--pri);width:0%"></span></div>
            </div>
            <div class="ex-bucket b-right">
              <div class="ex-bhead"><b style="color:var(--shaky)">RIGHT BUCKET</b><span data-rstat></span></div>
              <div class="ex-dots" data-rdots></div>
              <div class="ex-hrow"><span>H(Right)</span><b style="color:var(--shaky)" data-rh>0.918 bit</b></div>
              <div class="ex-hbar"><span data-rbar style="background:var(--shaky);width:92%"></span></div>
            </div>
          </div>
          <div class="ex-canvas-wrap">
            <canvas class="ex-canvas wide"></canvas>
            <div class="ex-hint">Entropy Hill H(p) · Green drop = Information Gain</div>
          </div>
          <div class="ex-gain-eq" data-eq></div>
          <div class="ex-box">
            <h4><span>Why This Split Scores Here</span></h4>
            <div class="ex-note" data-note></div>
          </div>
        </div>`);
        body.appendChild(root);
        const canvas = root.querySelector("canvas");

        const stats = () => {
          const L = st.txs.filter(x => x.side === 0), R = st.txs.filter(x => x.side === 1);
          const lF = L.filter(x => x.cls === "F").length, lL = L.length - lF;
          const rF = R.filter(x => x.cls === "F").length, rL = R.length - rF;
          const pL = L.length ? lF / L.length : .5, pR = R.length ? rF / R.length : .5;
          const hL = L.length ? M.H2(pL) : 0, hR = R.length ? M.H2(pR) : 0;
          const wChild = (L.length / 8) * hL + (R.length / 8) * hR, gain = 1 - wChild;
          return { L, R, lF, lL, rF, rL, pL, pR, hL, hR, wChild, gain };
        };

        const syncDom = () => {
          const s = stats();
          const chip = tx => `<button type="button" class="ex-tx ${tx.cls === "F" ? "fraud" : "legit"}" data-tx="${tx.id}">${tx.cls === "F" ? "● Fraud" : "■ Legit"}</button>`;
          root.querySelector("[data-ldots]").innerHTML = s.L.length ? s.L.map(chip).join("") : `<span class="note" style="font-family:var(--mono);font-size:11px">empty · tap a chip on right</span>`;
          root.querySelector("[data-rdots]").innerHTML = s.R.length ? s.R.map(chip).join("") : `<span class="note" style="font-family:var(--mono);font-size:11px">empty · tap a chip on left</span>`;
          root.querySelector("[data-lstat]").textContent = `${s.lF}F, ${s.lL}L (${s.L.length}/8)`;
          root.querySelector("[data-rstat]").textContent = `${s.rF}F, ${s.rL}L (${s.R.length}/8)`;
          root.querySelector("[data-lh]").textContent = `${f(s.hL, 3)} bit${s.L.length && s.hL === 0 ? " · PURE!" : ""}`;
          root.querySelector("[data-rh]").textContent = `${f(s.hR, 3)} bit${s.R.length && s.hR === 0 ? " · PURE!" : ""}`;
          root.querySelector("[data-lbar]").style.width = `${Math.round(s.hL * 100)}%`;
          root.querySelector("[data-rbar]").style.width = `${Math.round(s.hR * 100)}%`;
          root.querySelector("[data-note]").textContent = s.gain > .99
            ? "BAM! Perfect split: both buckets are 100% pure (H = 0), so the chord lies flat on the floor and Information Gain hits 1.000 bit!"
            : s.gain < .01
            ? "Zero gain: both buckets keep the same 50/50 mix as the parent, so the chord sits flat at the top."
            : (s.L.length && s.hL === 0) || (s.R.length && s.hR === 0)
            ? `One bucket is 100% pure (H = 0)! Pulling one end of the chord down to the floor drops weighted entropy sharply — Gain = ${f(s.gain, 3)} bits.`
            : `Both buckets stay mixed (${f(s.hL, 3)} & ${f(s.hR, 3)} bits), so the chord stays high up the hill — modest Gain of ${f(s.gain, 3)} bits.`;

          root.querySelector("[data-eq]").innerHTML =
            `<span class="ms-tok ms-c2">Gain = ${f(s.gain, 3)}</span> = <b>1.000</b> − ( ` +
            `<span class="ms-tok ms-c0">${s.L.length}/8 × ${f(s.hL, 3)}</span> + ` +
            `<span class="ms-tok ms-c1">${s.R.length}/8 × ${f(s.hR, 3)}</span> ) = 1.000 − <b>${f(s.wChild, 3)}</b>`;

          root.querySelectorAll("[data-tx]").forEach(b => b.onclick = () => {
            const tx = st.txs.find(x => x.id === +b.dataset.tx);
            if (tx) tx.side = 1 - tx.side;
            root.querySelectorAll("[data-sp]").forEach(p => p.classList.remove("active"));
            syncDom(); cv.repaint();
          });
        };

        const cv = EX.canvas(canvas, (ctx, cw, ch) => {
          const s = stats();
          const X = p => pad.l + p * (cw - pad.l - pad.r), Y = h => pad.t + (1 - h / 1.12) * (ch - pad.t - pad.b);
          const cSurf = EX.css("--surf") || "#fff", cBord = EX.css("--line") || "#dfe3ef", cMut = EX.css("--mut") || "#5b6480", cRule = EX.css("--ink") || "#0e1530";
          const cBrand = EX.css("--pri") || "#1c4b8f", cWarn = EX.css("--shaky") || "#945d08", cSucc = EX.css("--easy") || "#1b6644", cAcc = EX.css("--acc") || "#b83324";
          ctx.fillStyle = cSurf; ctx.fillRect(0, 0, cw, ch);
          ctx.save(); ctx.strokeStyle = cBord; ctx.globalAlpha = .5;
          [0, .25, .5, .75, 1].forEach(p => { ctx.beginPath(); ctx.moveTo(X(p), pad.t); ctx.lineTo(X(p), ch - pad.b); ctx.stroke(); });
          [0, .5, 1].forEach(h => { ctx.beginPath(); ctx.moveTo(pad.l, Y(h)); ctx.lineTo(cw - pad.r, Y(h)); ctx.stroke(); });
          ctx.strokeStyle = cMut; ctx.globalAlpha = .85; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(pad.l, Y(0)); ctx.lineTo(cw - pad.r, Y(0)); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(pad.l, pad.t); ctx.lineTo(pad.l, Y(0)); ctx.stroke();
          ctx.fillStyle = cMut; ctx.font = "500 10px 'JetBrains Mono', monospace";
          ctx.fillText("0% F", X(0), ch - 27);
          ctx.textAlign = "center"; ctx.fillText("50/50", X(.5), ch - 27);
          ctx.textAlign = "right"; ctx.fillText("100% F", X(1), ch - 27);
          ctx.fillText("1.0", pad.l - 5, Y(1) + 3); ctx.fillText("0.5", pad.l - 5, Y(.5) + 3); ctx.fillText("0", pad.l - 5, Y(0) + 3);
          ctx.restore();

          ctx.save(); ctx.strokeStyle = cRule; ctx.lineWidth = 2.4;
          ctx.beginPath();
          for (let i = 0; i <= 140; i++) { const p = i / 140; i ? ctx.lineTo(X(p), Y(M.H2(p))) : ctx.moveTo(X(p), Y(M.H2(p))); }
          ctx.stroke(); ctx.restore();

          if (s.L.length && s.R.length) {
            ctx.save(); ctx.strokeStyle = cMut; ctx.lineWidth = 1.8; ctx.setLineDash([5, 4]);
            ctx.beginPath(); ctx.moveTo(X(s.pL), Y(s.hL)); ctx.lineTo(X(s.pR), Y(s.hR)); ctx.stroke(); ctx.restore();
          }
          if (s.gain > .005) {
            ctx.save(); ctx.strokeStyle = cSucc; ctx.lineWidth = 4;
            ctx.beginPath(); ctx.moveTo(X(.5), Y(1)); ctx.lineTo(X(.5), Y(s.wChild)); ctx.stroke();
            ctx.fillStyle = cSucc; ctx.font = "700 11px 'JetBrains Mono', monospace"; ctx.textAlign = "left";
            ctx.fillText(`Gain=${f(s.gain, 3)}`, X(.5) + 8, Y((1 + s.wChild) / 2) + 4);
            ctx.restore();
          }
          ctx.save(); ctx.beginPath(); ctx.arc(X(.5), Y(s.wChild), 5.2, 0, Math.PI * 2);
          ctx.fillStyle = cSurf; ctx.fill(); ctx.strokeStyle = cAcc; ctx.lineWidth = 2.2; ctx.stroke(); ctx.restore();
          ctx.save(); ctx.beginPath(); ctx.arc(X(.5), Y(1), 5.5, 0, Math.PI * 2);
          ctx.fillStyle = cRule; ctx.fill(); ctx.strokeStyle = cSurf; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
          if (s.L.length) EX.handle(ctx, X(s.pL), Y(s.hL), cBrand, "L", false, false);
          if (s.R.length) EX.handle(ctx, X(s.pR), Y(s.hR), cWarn, "R", false, false);
        });

        root.querySelectorAll("[data-sp]").forEach(b => b.onclick = () => {
          const idx = +b.dataset.sp;
          SPLITS[idx].sides.forEach((sd, i) => { st.txs[i].side = sd; });
          root.querySelectorAll("[data-sp]").forEach(p => p.classList.toggle("active", p === b));
          syncDom(); cv.repaint();
        });
        syncDom();
        return () => cv.cleanup();
      }
    },
    {
      id: "kmeans", book: "chapters", ch: 3, sec: "3.5",
      tag: "Unsupervised",
      title: "k-means, one move at a time",
      lead: "Drag the 3 diamond centroids (or tap to add dots), then step or auto-run to see Voronoi territories & local minima.",
      q: "Why does k-means always stop?",
      a: "Each move lowers (or keeps) the total squared distance, and there are only finitely many ways to assign points, so it must settle.",
      mount(body) {
        const PTS = (() => { const g = M.rng(5), c = [[-2.5, 2], [2.5, 2.2], [0, -2.5]], o = []; c.forEach(([x, y]) => { for (let k = 0; k < 7; k++) o.push([x + M.gauss(g) * .8, y + M.gauss(g) * .8]); }); return o; })();
        const BAD = [[-4, -4], [-3.5, -3], [-4.2, -2]], GOOD = [[-2.2, 2.2], [2.2, 2], [0, -2]];
        const st = { pts: PTS.map(p => p.slice()), c: BAD.map(p => p.slice()), a: null, phase: "assign", step: 0, drag: -1 };
        let timer = null, cancelGlide = null;
        const R = 5;
        const root = el(`<div class="ex-lab">
          <div class="ex-presets">
            <button type="button" class="ex-act" data-step>Next Move →</button>
            <button type="button" class="ex-pbtn" data-play>▶ Auto</button>
            <button type="button" class="ex-pbtn" data-init="bad">Bad Start</button>
            <button type="button" class="ex-pbtn" data-init="good">Spread</button>
            <button type="button" class="ex-pbtn" data-init="rand">Random</button>
          </div>
          <div class="ex-canvas-wrap">
            <canvas class="ex-canvas"></canvas>
            <div class="ex-probe"></div>
            <div class="ex-hint">Drag ◆ centroids · Tap empty space to add dots</div>
          </div>
          <div class="ex-box">
            <h4><span>k-means State</span><span data-iter>Move 0</span></h4>
            <div class="ex-metric"><span>Next move</span><b data-phase>Assign points</b></div>
            <div class="ex-metric"><span>Inertia (∑ dist²)</span><b data-inert>–</b></div>
          </div>
        </div>`);
        body.appendChild(root);
        const canvas = root.querySelector("canvas"), probe = root.querySelector(".ex-probe"), playBtn = root.querySelector("[data-play]");

        const assign = () => {
          st.a = st.pts.map(p => {
            let best = 0, bd = 1e9;
            st.c.forEach((c, k) => { const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2; if (d < bd) { bd = d; best = k; } });
            return best;
          });
        };
        const stopPlay = () => { clearInterval(timer); timer = null; playBtn.textContent = "▶ Auto"; };
        const doMove = () => {
          if (cancelGlide) { cancelGlide(); cancelGlide = null; }
          if (st.phase === "assign") { assign(); st.phase = "move"; st.step++; cv.repaint(); }
          else {
            const target = st.c.map((c, k) => {
              const m = st.pts.filter((_, i) => st.a[i] === k);
              return m.length ? [m.reduce((s, p) => s + p[0], 0) / m.length, m.reduce((s, p) => s + p[1], 0) / m.length] : c.slice();
            });
            const moved = target.some((t, k) => Math.hypot(t[0] - st.c[k][0], t[1] - st.c[k][1]) > 1e-3);
            const from = st.c.map(p => p.slice());
            st.phase = "assign"; st.step++;
            if (!moved) { stopPlay(); cv.repaint(); return; }
            cancelGlide = EX.lerp(400, e => {
              st.c = from.map((f0, k) => [f0[0] + (target[k][0] - f0[0]) * e, f0[1] + (target[k][1] - f0[1]) * e]);
              cv.repaint();
            }, () => { cancelGlide = null; });
          }
        };

        const cv = EX.canvas(canvas, (ctx, cw, ch) => {
          const toX = wx => ((wx + R) / (2 * R)) * cw, toY = wy => ((R - wy) / (2 * R)) * ch;
          const cols = [EX.css("--pri") || "#1c4b8f", EX.css("--shaky") || "#945d08", EX.css("--easy") || "#1b6644"];
          const cSurf = EX.css("--surf") || "#fff", cBord = EX.css("--line") || "#dfe3ef", cMut = EX.css("--mut") || "#5b6480", cRule = EX.css("--ink") || "#0e1530";
          ctx.fillStyle = cSurf; ctx.fillRect(0, 0, cw, ch);
          const stepPx = 10;
          ctx.save(); ctx.globalAlpha = .12;
          for (let py = 0; py < ch; py += stepPx) {
            const wy = R - (py + stepPx * .5) / ch * (2 * R);
            for (let px = 0; px < cw; px += stepPx) {
              const wx = (px + stepPx * .5) / cw * (2 * R) - R;
              let best = 0, bd = 1e9;
              for (let k = 0; k < 3; k++) { const d = (wx - st.c[k][0]) ** 2 + (wy - st.c[k][1]) ** 2; if (d < bd) { bd = d; best = k; } }
              ctx.fillStyle = cols[best]; ctx.fillRect(px, py, stepPx, stepPx);
            }
          }
          ctx.restore();
          ctx.save(); ctx.strokeStyle = cBord; ctx.globalAlpha = .45;
          for (let i = -4; i <= 4; i += 2) {
            ctx.beginPath(); ctx.moveTo(toX(i), 0); ctx.lineTo(toX(i), ch); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(0, toY(i)); ctx.lineTo(cw, toY(i)); ctx.stroke();
          }
          ctx.restore();
          let inert = 0;
          if (st.a) {
            ctx.save(); ctx.lineWidth = 1.1; ctx.globalAlpha = .35;
            st.pts.forEach((p, i) => {
              const k = st.a[i]; inert += (p[0] - st.c[k][0]) ** 2 + (p[1] - st.c[k][1]) ** 2;
              ctx.strokeStyle = cols[k]; ctx.beginPath(); ctx.moveTo(toX(p[0]), toY(p[1])); ctx.lineTo(toX(st.c[k][0]), toY(st.c[k][1])); ctx.stroke();
            });
            ctx.restore();
          }
          st.pts.forEach((p, i) => {
            const k = st.a ? st.a[i] : -1;
            ctx.save(); ctx.beginPath(); ctx.arc(toX(p[0]), toY(p[1]), 5.2, 0, Math.PI * 2);
            ctx.fillStyle = k < 0 ? cMut : cols[k]; ctx.fill();
            ctx.strokeStyle = cSurf; ctx.lineWidth = 1.4; ctx.stroke(); ctx.restore();
          });
          st.c.forEach((c, k) => {
            const px = toX(c[0]), py = toY(c[1]), hot = st.drag === k, sz = hot ? 10.5 : 8.5;
            ctx.save(); ctx.translate(px, py); ctx.rotate(Math.PI / 4);
            ctx.fillStyle = cols[k]; ctx.strokeStyle = cRule; ctx.lineWidth = 2;
            ctx.fillRect(-sz, -sz, sz * 2, sz * 2); ctx.strokeRect(-sz, -sz, sz * 2, sz * 2); ctx.restore();
          });
          root.querySelector("[data-iter]").textContent = `Move ${st.step}`;
          root.querySelector("[data-phase]").textContent = st.phase === "assign" ? "Assign to nearest ◆" : "Move ◆ to mean";
          root.querySelector("[data-inert]").textContent = st.a ? f(inert, 1) : "–";
        });

        root.querySelector("[data-step]").onclick = () => { stopPlay(); doMove(); };
        playBtn.onclick = () => { if (timer) return stopPlay(); playBtn.textContent = "❚❚ Pause"; doMove(); timer = setInterval(doMove, 720); };
        root.querySelectorAll("[data-init]").forEach(b => b.onclick = () => {
          stopPlay(); if (cancelGlide) { cancelGlide(); cancelGlide = null; }
          const m = b.dataset.init;
          st.c = m === "bad" ? BAD.map(p => p.slice()) : m === "good" ? GOOD.map(p => p.slice()) : Array.from({ length: 3 }, () => [(Math.random() * 8 - 4), (Math.random() * 8 - 4)]);
          st.a = null; st.phase = "assign"; st.step = 0; cv.repaint();
        });
        const pickC = e => {
          const rect = canvas.getBoundingClientRect(), px = e.clientX - rect.left, py = e.clientY - rect.top;
          const wx = (px / rect.width) * (2 * R) - R, wy = R - (py / rect.height) * (2 * R);
          let idx = -1, bd = 28;
          st.c.forEach((c, k) => { const d = Math.hypot(px - ((c[0] + R) / (2 * R)) * rect.width, py - ((R - c[1]) / (2 * R)) * rect.height); if (d < bd) { bd = d; idx = k; } });
          return { wx, wy, idx };
        };
        canvas.onpointerdown = e => {
          stopPlay();
          const { wx, wy, idx } = pickC(e);
          if (idx >= 0) { st.drag = idx; canvas.setPointerCapture(e.pointerId); cv.repaint(); }
          else if (st.pts.length < 48) { st.pts.push([wx, wy]); if (st.a) assign(); cv.repaint(); }
        };
        canvas.onpointermove = e => {
          if (st.drag < 0) return;
          const { wx, wy } = pickC(e);
          st.c[st.drag] = [Math.max(-4.7, Math.min(4.7, wx)), Math.max(-4.7, Math.min(4.7, wy))];
          if (st.a) assign();
          probe.textContent = `◆${st.drag + 1} (${f(wx, 1)}, ${f(wy, 1)})`; probe.classList.add("show"); cv.repaint();
        };
        canvas.onpointerup = canvas.onpointercancel = () => { st.drag = -1; probe.classList.remove("show"); cv.repaint(); };
        return () => { stopPlay(); if (cancelGlide) cancelGlide(); cv.cleanup(); };
      }
    },
    {
      id: "attention-hand", book: "chapters", ch: 7, sec: "7.2",
      tag: "Transformers",
      title: "Attention by hand",
      lead: "Tap any cell in QKᵀ/√2, Softmax, or Output to trace the exact Q row, K row, and V mix that created it.",
      q: "Why are the attention weights for a row always positive and summing to 1?",
      a: "Softmax exponentiates (always positive) and divides by the row total, so each row is a set of shares of one unit of attention.",
      mount(body) {
        const X = [[1, 0], [1, 1]], WQ = [[0, 1], [1, 0]], WV = [[10, 0], [0, 10]];
        const Q = M.matmul(X, M.T(WQ)), Kk = X, V = M.matmul(X, M.T(WV));
        const S = M.matmul(Q, M.T(Kk)).map(r => r.map(v => v / Math.SQRT2)), Wt = S.map(M.softmax), O = M.matmul(Wt, V);
        let focus = { kind: "out", r: 0, c: 1 };
        const root = el(`<div class="ex-lab"><div class="ex-mats-wrap" data-stage></div><div class="ex-box" style="margin-top:10px"><h4><span>Cell Trace</span><span>tap any number above</span></h4><div class="ex-note" data-trace></div></div></div>`);
        body.appendChild(root);
        const tbl = (A, kind, d, opts = {}) => `<div class="ex-mat-card"><div class="ex-mat-lbl">${opts.label}</div><table class="ex-mini-mat">${A.map((row, r) => `<tr>${row.map((v, c) => {
          const isHot = focus.kind === kind && focus.r === r && focus.c === c;
          const isSrc = (kind === "Q" && (focus.kind === "S" || focus.kind === "W") && focus.r === r) || (kind === "W" && focus.kind === "out" && focus.r === r);
          const isSrc2 = (kind === "K" && (focus.kind === "S" || focus.kind === "W") && focus.c === r) || (kind === "V" && focus.kind === "out" && focus.c === c);
          const bg = opts.heat && !isHot ? ` style="background:color-mix(in srgb,var(--pri) ${Math.round(v * 58)}%,transparent)"` : "";
          return `<td class="${isHot ? "hot" : isSrc ? "src" : isSrc2 ? "src2" : ""}" data-k="${kind}" data-r="${r}" data-c="${c}"${bg}>${f(v, d)}</td>`;
        }).join("")}</tr>`).join("")}</table></div>`;

        const render = () => {
          root.querySelector("[data-stage]").innerHTML =
            tbl(Q, "Q", 0, { label: "Q" }) + tbl(Kk, "K", 0, { label: "K" }) +
            tbl(S, "S", 3, { label: "QKᵀ/√2" }) + tbl(Wt, "W", 3, { label: "softmax", heat: true }) +
            tbl(V, "V", 0, { label: "V" }) + tbl(O, "out", 2, { label: "Output" });
          const { kind, r, c } = focus;
          let txt = "";
          if (kind === "S") {
            const dot = Q[r][0] * Kk[c][0] + Q[r][1] * Kk[c][1];
            txt = `<b>Score[${r + 1},${c + 1}]</b> = (q<sub>${r + 1}</sub> · k<sub>${c + 1}</sub>) / √2 = (${Q[r][0]}×${Kk[c][0]} + ${Q[r][1]}×${Kk[c][1]}) / √2 = ${dot} / 1.414 = <b>${f(S[r][c], 3)}</b>`;
          } else if (kind === "W") {
            txt = `<b>Weight[${r + 1},${c + 1}]</b> = softmax([${f(S[r][0], 3)}, ${f(S[r][1], 3)}])[${c + 1}] = <b>${f(Wt[r][c], 3)}</b> — token ${r + 1} gives <b>${Math.round(Wt[r][c] * 100)}%</b> of its attention to token ${c + 1}.`;
          } else if (kind === "out") {
            txt = `<b>Output[${r + 1},${c + 1}]</b> = ${f(Wt[r][0], 3)}×V<sub>1,${c + 1}</sub>(${V[0][c]}) + ${f(Wt[r][1], 3)}×V<sub>2,${c + 1}</sub>(${V[1][c]}) = <b>${f(O[r][c], 2)}</b>`;
          } else {
            txt = `Token ${r + 1} ${kind} vector = <b>[${(kind === "Q" ? Q : kind === "K" ? Kk : V)[r].join(", ")}]</b>. Tap any cell in <b>QKᵀ/√2</b>, <b>softmax</b>, or <b>Output</b> to trace its formula.`;
          }
          root.querySelector("[data-trace]").innerHTML = txt;
          root.querySelectorAll("td[data-k]").forEach(td => {
            td.onclick = () => { focus = { kind: td.dataset.k, r: +td.dataset.r, c: +td.dataset.c }; render(); };
          });
        };
        render();
        return () => {};
      }
    },
    {
      id: "causal-mask", book: "chapters", ch: 7, sec: "7.5",
      tag: "Transformers",
      title: "The causal mask",
      lead: "Tap any token or matrix cell to trace live attention arcs. Toggle the causal mask (−∞ → 0) and adjust temperature T.",
      q: "Why set masked scores to −∞ rather than setting the weights to 0 after softmax?",
      a: "−∞ becomes exactly 0 inside softmax and the remaining weights still add to 1; zeroing after softmax would leave rows summing to less than 1.",
      mount(body) {
        const TOK = ["The", "cat", "sat", "on", "mats"];
        const RS = (() => { const g = M.rng(41); return TOK.map(() => TOK.map(() => M.gauss(g) * 1.2)); })();
        const st = { mask: true, T: 1.0, row: 1, col: null };
        const root = el(`<div class="ex-lab">
          <div class="ex-presets">
            <button type="button" class="ex-pbtn active" data-mask="1">Mask ON (−∞→0)</button>
            <button type="button" class="ex-pbtn" data-mask="0">Mask OFF (Leak)</button>
          </div>
          <div class="ex-morph" style="margin-top:0;margin-bottom:10px">
            <span>Temp <b>T</b></span>
            <input type="range" min="0.2" max="3" step="0.05" value="1" data-tsl />
            <b data-t>1.00</b>
          </div>
          <div data-arcs></div>
          <div data-heat style="margin-top:8px"></div>
          <div class="ex-box" style="margin-top:10px">
            <h4><span>Focused Query</span><span data-qtok>“cat”</span></h4>
            <div class="ex-metric"><span>Row sum</span><b data-rsum>1.000</b></div>
            <div class="ex-metric" data-peekrow><span>Future peek?</span><b data-peek>Blocked (0.000)</b></div>
            <div class="ex-note" style="margin-top:8px" data-note></div>
          </div>
        </div>`);
        body.appendChild(root);
        const tSl = root.querySelector("[data-tsl]"), tVal = root.querySelector("[data-t]");

        const render = () => {
          const W = RS.map((r, i) => M.softmax(r.map((v, j) => (st.mask && j > i ? -Infinity : v / st.T))));
          const qi = st.row;
          const xs = [64, 176, 288, 400, 512], yBase = 104;
          let svg = `<svg class="ex-attn-svg" viewBox="0 0 576 144" role="img" aria-label="Attention arcs">`;
          for (let j = 0; j < TOK.length; j++) {
            const w = W[qi][j], masked = st.mask && j > qi, hot = st.col === null || st.col === j;
            if (!masked && w > 0.005) {
              const x1 = xs[qi], x2 = xs[j], mid = (x1 + x2) / 2, h = qi === j ? 36 : Math.min(82, 26 + Math.abs(x2 - x1) * .22);
              const d = qi === j ? `M ${x1 - 12} ${yBase} C ${x1 - 36} ${yBase - 54}, ${x1 + 36} ${yBase - 54}, ${x1 + 12} ${yBase}` : `M ${x1} ${yBase} Q ${mid} ${yBase - h} ${x2} ${yBase}`;
              const col = j > qi ? "var(--acc)" : "var(--pri)";
              svg += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${(1.5 + w * 9).toFixed(1)}" opacity="${hot ? (0.3 + w * 0.7).toFixed(2) : "0.12"}" stroke-linecap="round"/>`;
              if (hot && (w > .14 || st.col === j)) {
                svg += `<text x="${mid}" y="${(yBase - h * .58).toFixed(0)}" text-anchor="middle" style="font:700 12px var(--mono);fill:${col}">${Math.round(w * 100)}%</text>`;
              }
            }
          }
          TOK.forEach((tok, idx) => {
            const isQ = idx === qi, isMask = st.mask && idx > qi;
            svg += `<g data-tok="${idx}" style="cursor:pointer">
              <rect x="${xs[idx] - 42}" y="${yBase + 6}" width="84" height="28" rx="2" fill="${isQ ? "var(--pri)" : "var(--bg)"}" stroke="${isQ ? "var(--rule)" : isMask ? "var(--line)" : "var(--rule)"}" stroke-width="${isQ ? "1.8" : "1.2"}" opacity="${isMask ? "0.45" : "1"}"/>
              <text x="${xs[idx]}" y="${yBase + 25}" text-anchor="middle" style="font:700 13px var(--mono);fill:${isQ ? "var(--onpri)" : "var(--ink)"}">${tok}</text>
            </g>`;
          });
          svg += `</svg>`;
          root.querySelector("[data-arcs]").innerHTML = svg;

          const head = `<tr><th>Q\\K</th>${TOK.map(t => `<th>${t}</th>`).join("")}</tr>`;
          const rows = W.map((r, i) => `<tr class="${i !== qi ? "dim" : ""}"><th data-hr="${i}">${TOK[i]}</th>${r.map((v, j) => {
            const masked = st.mask && j > i, hot = i === qi && st.col === j;
            const bg = masked ? "" : ` style="background:color-mix(in srgb,${j > i ? "var(--acc)" : "var(--pri)"} ${Math.round(v * 72)}%,transparent)"`;
            return `<td class="${masked ? "masked" : ""}${hot ? " hot" : ""}" data-cell="${i},${j}"${bg}>${masked ? "−∞" : f(v, 2)}</td>`;
          }).join("")}</tr>`).join("");
          root.querySelector("[data-heat]").innerHTML = `<table class="ex-attn-heat">${head}${rows}</table>`;

          const futureMass = W[qi].reduce((s, v, j) => s + (j > qi ? v : 0), 0);
          tVal.textContent = f(st.T, 2);
          root.querySelector("[data-qtok]").textContent = `“${TOK[qi]}”`;
          root.querySelector("[data-rsum]").textContent = f(W[qi].reduce((a, b) => a + b, 0), 3);
          root.querySelector("[data-peek]").textContent = st.mask ? "Blocked (0.000)" : futureMass > 0 ? `${Math.round(futureMass * 100)}% leaked!` : "Last token";
          root.querySelector("[data-peekrow]").classList.toggle("warn", !st.mask && futureMass > 0);
          root.querySelector("[data-note]").textContent = st.mask
            ? `Every future score above the diagonal becomes −∞ before softmax → exact 0, so “${TOK[qi]}” spreads 100% of its weight across past tokens only.`
            : `Mask OFF: crimson arcs show “${TOK[qi]}” peeking directly at future words (${Math.round(futureMass * 100)}% leaked) — training would cheat!`;
          root.querySelectorAll("[data-mask]").forEach(b => b.classList.toggle("active", (b.dataset.mask === "1") === st.mask));

          root.querySelectorAll("[data-tok]").forEach(g => g.onclick = () => { st.row = +g.dataset.tok; st.col = null; render(); });
          root.querySelectorAll("[data-hr]").forEach(th => th.onclick = () => { st.row = +th.dataset.hr; st.col = null; render(); });
          root.querySelectorAll("[data-cell]").forEach(td => td.onclick = () => {
            const [r, c] = td.dataset.cell.split(",").map(Number);
            st.col = (st.row === r && st.col === c) ? null : c;
            st.row = r;
            render();
          });
        };

        root.querySelectorAll("[data-mask]").forEach(b => b.onclick = () => { st.mask = b.dataset.mask === "1"; render(); });
        tSl.oninput = e => { st.T = +e.target.value; render(); };
        render();
        return () => {};
      }
    }
  ];

  function mountLab(container, id) {
    const lab = LABS.find(l => l.id === id);
    if (!lab) return () => {};
    container.innerHTML = "";
    const cleanup = lab.mount(container) || (() => {});
    if (lab.q && lab.a) {
      const qa = el(`<details class="sci" style="margin-top:12px;border-top:1px solid var(--line)"><summary>Check yourself: ${esc(lab.q)}</summary><p style="margin:6px 0 10px;font-size:15px">${esc(lab.a)}</p></details>`);
      container.appendChild(qa);
    }
    return cleanup;
  }

  window.MobileLabs = {
    SYMBOLS,
    detectSymbols,
    MathView: { render: renderMathView },
    CALC_SPECS,
    renderCalculator,
    LABS,
    mountLab
  };
})();
