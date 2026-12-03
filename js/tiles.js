(function (root) {
  "use strict";
  const MJ = root.HKMahjong;

  const NUM = { 1: "一", 2: "二", 3: "三", 4: "四", 5: "五", 6: "六", 7: "七", 8: "八", 9: "九" };

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function shell(inner, opts) {
    const selected = opts && opts.selected;
    const dim = opts && opts.dim;
    const last = opts && opts.last;
    return `<svg class="tile-svg${selected ? " is-selected" : ""}${dim ? " is-dim" : ""}${last ? " is-last" : ""}" viewBox="0 0 60 84" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="tileFace" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fffaf0"/>
          <stop offset="100%" stop-color="#efe4c8"/>
        </linearGradient>
        <linearGradient id="tileEdge" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#d9cda8"/>
          <stop offset="100%" stop-color="#8a7348"/>
        </linearGradient>
      </defs>
      <rect x="1.2" y="1.2" width="57.6" height="81.6" rx="7" fill="#c4a35a"/>
      <rect x="2.4" y="2.2" width="55.2" height="78.8" rx="6" fill="url(#tileEdge)"/>
      <rect x="4" y="3.4" width="52" height="75.2" rx="5" fill="url(#tileFace)" stroke="#6b542e" stroke-width="0.6"/>
      ${inner}
    </svg>`;
  }

  function backSVG() {
    return `<svg class="tile-svg tile-back" viewBox="0 0 60 84" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="1.2" y="1.2" width="57.6" height="81.6" rx="7" fill="#5a3a1c"/>
      <rect x="3.2" y="3.2" width="53.6" height="77.6" rx="5.5" fill="#1e4a32"/>
      <rect x="6" y="6" width="48" height="72" rx="3.5" fill="none" stroke="#c9a45a" stroke-width="1.4"/>
      <rect x="9" y="9" width="42" height="66" rx="2" fill="none" stroke="#8f6b2a" stroke-width="0.7"/>
      <path d="M18 22h24M18 42h24M18 62h24M22 18v48M38 18v48" stroke="#2f6a4a" stroke-width="1.2" opacity="0.85"/>
    </svg>`;
  }

  function textChar(ch, x, y, size, color, weight) {
    return `<text x="${x}" y="${y}" text-anchor="middle" font-family="Noto Serif TC, Source Han Serif TC, Songti TC, PMingLiU, serif" font-size="${size}" font-weight="${weight || 700}" fill="${color}" dominant-baseline="middle">${esc(ch)}</text>`;
  }

  function dots(positions, colors) {
    return positions
      .map((p, i) => {
        const col = colors[i] || colors[0];
        return `<g transform="translate(${p[0]},${p[1]})">
          <circle r="5.1" fill="${col}" />
          <circle r="3.1" fill="#f7f3e4" opacity="0.35"/>
          <circle r="1.5" fill="#f7f3e4"/>
        </g>`;
      })
      .join("");
  }

  function pinFace(n) {
    const C_B = "#1c4d8c";
    const C_R = "#c12020";
    const cx = 30;
    const layout = {
      1: { p: [[30, 44]], c: [C_R] },
      2: { p: [[30, 24], [30, 64]], c: [C_B, C_B] },
      3: { p: [[30, 22], [30, 44], [30, 66]], c: [C_B, C_R, C_B] },
      4: { p: [[18, 26], [42, 26], [18, 62], [42, 62]], c: [C_B, C_B, C_B, C_B] },
      5: { p: [[18, 26], [42, 26], [30, 44], [18, 62], [42, 62]], c: [C_B, C_B, C_R, C_B, C_B] },
      6: { p: [[18, 22], [42, 22], [18, 44], [42, 44], [18, 66], [42, 66]], c: [C_B, C_B, C_B, C_B, C_B, C_B] },
      7: {
        p: [[18, 20], [42, 20], [30, 32], [18, 46], [42, 46], [18, 66], [42, 66]],
        c: [C_B, C_B, C_R, C_B, C_B, C_B, C_B],
      },
      8: {
        p: [[18, 18], [42, 18], [18, 34], [42, 34], [18, 54], [42, 54], [18, 70], [42, 70]],
        c: [C_B, C_B, C_B, C_B, C_B, C_B, C_B, C_B],
      },
      9: {
        p: [[16, 18], [30, 18], [44, 18], [16, 44], [30, 44], [44, 44], [16, 70], [30, 70], [44, 70]],
        c: [C_B, C_B, C_B, C_R, C_R, C_R, C_B, C_B, C_B],
      },
    };
    const L = layout[n];
    return dots(L.p, L.c);
  }

  function bambooStick(x, y, color, rot) {
    return `<g transform="translate(${x},${y}) rotate(${rot || 0})">
      <rect x="-2.2" y="-11" width="4.4" height="22" rx="1.6" fill="${color}"/>
      <rect x="-2.2" y="-2.2" width="4.4" height="1.6" fill="#e8f3d8" opacity="0.5"/>
      <circle r="1.1" fill="#f3fbe8"/>
    </g>`;
  }

  function souFace(n) {
    const G = "#1f7a32";
    const R = "#c12020";
    if (n === 1) {
      return `${bambooStick(30, 46, G, 0)}
        <ellipse cx="30" cy="22" rx="8" ry="6" fill="#2e8f40"/>
        <ellipse cx="30" cy="22" rx="4" ry="3" fill="#d7efc4"/>
        <path d="M30 28v8" stroke="#1b5c28" stroke-width="1.4"/>`;
    }
    if (n === 2) return bambooStick(30, 28, G, 0) + bambooStick(30, 58, G, 0);
    if (n === 3) return bambooStick(30, 22, G, 0) + bambooStick(30, 44, R, 0) + bambooStick(30, 66, G, 0);
    if (n === 4)
      return bambooStick(20, 28, G, -8) + bambooStick(40, 28, G, 8) + bambooStick(20, 60, G, -8) + bambooStick(40, 60, G, 8);
    if (n === 5)
      return (
        bambooStick(18, 26, G, -8) +
        bambooStick(42, 26, G, 8) +
        bambooStick(30, 44, R, 0) +
        bambooStick(18, 64, G, -8) +
        bambooStick(42, 64, G, 8)
      );
    if (n === 6)
      return [20, 40, 20, 40, 20, 40]
        .map((x, i) => bambooStick(i % 2 ? 40 : 20, 22 + Math.floor(i / 2) * 22, G, 0))
        .join("");
    if (n === 7)
      return (
        bambooStick(18, 20, G) +
        bambooStick(30, 20, R) +
        bambooStick(42, 20, G) +
        bambooStick(18, 44, G) +
        bambooStick(42, 44, G) +
        bambooStick(18, 68, G) +
        bambooStick(42, 68, G)
      );
    if (n === 8)
      return [0, 1, 2, 3]
        .flatMap((row) => [bambooStick(20, 16 + row * 17, G), bambooStick(40, 16 + row * 17, G)])
        .join("");
    return [16, 30, 44]
      .flatMap((x) => [0, 1, 2].map((row) => bambooStick(x, 20 + row * 22, row === 1 ? R : G)))
      .join("");
  }

  function manFace(n) {
    const top = n === 5 ? "#c12020" : "#1a1a1a";
    return textChar(NUM[n], 30, 28, 22, top, 800) + textChar("萬", 30, 62, 22, "#b01818", 800);
  }

  function honorFace(c) {
    if (c === "dr") return textChar("中", 30, 46, 36, "#c12020", 800);
    if (c === "dg") return textChar("發", 30, 46, 36, "#1a7a32", 800);
    if (c === "dw") {
      return `<rect x="14" y="18" width="32" height="48" rx="2" fill="none" stroke="#1c4d8c" stroke-width="3"/>
        <rect x="18" y="22" width="24" height="40" rx="1" fill="none" stroke="#1c4d8c" stroke-width="1.2"/>`;
    }
    const map = { we: "東", ws: "南", ww: "西", wn: "北" };
    return textChar(map[c], 30, 46, 36, "#1a1a1a", 800);
  }

  function flowerFace(c) {
    const names = MJ.FLOWER_NAMES;
    const isSeason = ["f1", "f2", "f3", "f4"].includes(c);
    const color = isSeason ? "#1c4d8c" : "#1a7a32";
    const motif = isSeason
      ? `<circle cx="30" cy="18" r="4" fill="#e0c45a"/><circle cx="30" cy="18" r="1.6" fill="#8a4b12"/>`
      : `<g transform="translate(30,18)">
          <circle r="5" fill="#d4487a" opacity="0.9"/>
          <circle r="2" fill="#f3e27a"/>
        </g>`;
    return motif + textChar(names[c], 30, 50, 30, color, 800);
  }

  function faceInner(id) {
    const c = MJ.canon(id);
    if (MJ.isFlower(c)) return flowerFace(c);
    if (c[0] === "m") return manFace(Number(c[1]));
    if (c[0] === "p") return pinFace(Number(c[1]));
    if (c[0] === "s") return souFace(Number(c[1]));
    return honorFace(c);
  }

  function faceSVG(id, opts) {
    return shell(faceInner(id), opts || {});
  }

  function tileButton(id, opts) {
    const o = opts || {};
    const name = MJ.tileName(id);
    const selected = o.selected ? " aria-pressed=\"true\"" : " aria-pressed=\"false\"";
    const extra = o.className ? " " + o.className : "";
    return `<button type="button" class="tile${extra}" data-tile="${esc(id)}" title="${esc(name)}" aria-label="${esc(name)}"${selected}>${faceSVG(id, o)}</button>`;
  }

  root.HKTiles = { faceSVG, backSVG, tileButton, faceInner };
})(typeof self !== "undefined" ? self : this);
