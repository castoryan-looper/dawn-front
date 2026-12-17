import { loft, panel } from "./silhouette.js";
const graphite = 0x343b3f,
  aluminium = 0xbabebc,
  bronze = 0xd09c54;
const pair = [-1, 1];
// Each entry specifies its own planform. Length, span and sweep are art units,
// not scale drawings. A separate nose, wing root and tail survive downsampling.
const jets = {
  // nose, aft, semi-span, inner leading edge, tip leading edge, tip chord,
  // trailing root, shoulders, engines, fin style, wing style, livery.
  "歼-20": [
    2.87,
    2.12,
    1.64,
    0.64,
    -0.94,
    0.43,
    -1.59,
    0.46,
    2,
    "splayed",
    "dragon",
    0x63747a,
  ],
  "歼-35": [
    2.3,
    1.76,
    1.66,
    0.81,
    -0.32,
    0.59,
    -1.05,
    0.435,
    2,
    "splayed",
    "fold",
    0x9cb1ba,
  ],
  "F-22": [
    2.37,
    1.96,
    1.91,
    1.03,
    -0.38,
    0.41,
    -1.46,
    0.55,
    2,
    "raptor",
    "diamond",
    0x74818b,
  ],
  "F-16": [
    2.12,
    1.81,
    1.37,
    0.58,
    -0.35,
    0.38,
    -0.86,
    0.257,
    1,
    "tall",
    "falcon",
    0xb1b7ae,
  ],
};
function frame(b, y, spec, team) {
  const [
    nose,
    aft,
    span,
    root,
    tip,
    chord,
    trailing,
    width,
    engines,
    fin,
    style,
    paint,
  ] = spec;
  const B = b.box,
    single = engines === 1,
    isF = style === "falcon",
    isR = style === "diamond",
    isJ = style === "dragon",
    deck = style === "fold";
  const delta = [
    "dragon",
    "mirage",
    "euro",
    "rafale",
    "gripen",
    "vigour",
  ].includes(style);
  const canard = delta && style !== "mirage";
  const throat = single ? 0 : width * 0.59;
  const plane = (pts, c = paint, h = 0.01, d = 0.068, t = 1) =>
    panel(b, pts, y + h, d, c, t);
  const body = (p, c, t = 1, z = 0, n = 10) =>
    loft(
      b,
      p.map(([x, h, w, r]) => [x, h + y, w, r]),
      c,
      t,
      z,
      n,
    );
  const cabin = nose * (isJ ? 0.43 : 0.38);
  body(
    [
      [-aft + 0.13, 0, width * 0.65, 0.093],
      [-aft * 0.61, 0.025, width, 0.196],
      [0.2, 0.012, width, 0.225],
      [cabin, 0.019, width * (isF ? 0.78 : 0.6), 0.183],
      [nose * 0.72, 0.016, 0.174, 0.114],
      [nose, 0.008, 0.008, 0.009],
    ],
    paint,
    0,
    0,
    isF ? 12 : 8,
  );
  body(
    [
      [nose * 0.74, 0.017, 0.164, 0.112],
      [nose + 0.03, 0.009, 0.006, 0.006],
    ],
    isF ? 0x515b61 : 0x858e90,
    0,
  );
  body(
    [
      [cabin - 0.71, 0.139, 0.096, 0.082],
      [cabin - 0.25, 0.177, 0.188, 0.216],
      [cabin + 0.068, 0.19, 0.166, 0.172],
      [cabin + 0.433, 0.111, 0.052, 0.046],
    ],
    isR || isF ? bronze : 0x254854,
    0,
    0,
    12,
  );
  B(cabin - 0.12, y + 0.355, 0, 0.18, 0.026, 0.097, isR ? 0xffdc88 : 0x81a5b1);
  if (isF) {
    body(
      [
        [-0.5, -0.111, 0.195, 0.134],
        [0.55, -0.187, 0.237, 0.167],
        [0.69, -0.169, 0.201, 0.142],
      ],
      paint,
    );
    body(
      [
        [0.68, -0.173, 0.192, 0.131],
        [0.708, -0.17, 0.191, 0.126],
      ],
      graphite,
      2,
    );
  }
  for (const s of pair) {
    const wing = (pts, ...args) =>
      plane(
        pts.map(([x, z]) => [x, z * s]),
        ...args,
      );
    const inner = width * 0.49;
    const outline = [
      [root, inner],
      [tip, span],
      [tip - chord, span],
    ];
    if (isR) outline.push([-1.16, 1.13], [trailing, 0.78], [-1.28, 0.66]);
    else if (isJ) outline.push([trailing, 0.73], [-1.47, 0.53]);
    else if (deck) outline.push([-0.96, 1.1], [trailing, 0.76]);
    else outline.push([trailing, Math.min(0.73, span * 0.52)]);
    outline.push([trailing + 0.08, inner]);
    wing(outline, paint, 0, 0.083);
    const edgeX = tip + (root - tip) * 0.12,
      edgeS = span - (span - inner) * 0.12;
    wing(
      [
        [root, inner],
        [tip, span],
        [tip - 0.077, span],
        [root - 0.066, inner],
      ],
      isR ? 0xb5bcb6 : aluminium,
      0.017,
      0.018,
      0,
    );
    wing(
      [
        [edgeX, edgeS],
        [tip, span],
        [tip - chord, span],
        [tip - chord - 0.035, edgeS],
      ],
      team,
      0.026,
      0.021,
      0,
    );
    wing(
      [
        [tip - chord + 0.016, span - 0.19],
        [trailing + 0.042, 0.54],
        [trailing + 0.15, 0.57],
        [tip - chord + 0.136, span - 0.19],
      ],
      0x586467,
      0.019,
      0.016,
    );
    if (deck) {
      wing(
        [
          [0.057, 1.19],
          [-0.95, 1.19],
          [-0.95, 1.22],
          [0.026, 1.22],
        ],
        graphite,
        0.038,
        0.022,
      );
      wing(
        [
          [0.27, 0.68],
          [-0.64, 1.37],
          [-0.74, 1.37],
          [-0.2, 0.67],
        ],
        0x889aa3,
        0.031,
        0.03,
      );
    }
    if (canard) {
      const x = isJ ? 1.56 : 1.19;
      wing(
        [
          [x, width * 0.37],
          [x - 0.72, isJ ? 1.04 : 0.81],
          [x - 0.934, isJ ? 0.99 : 0.8],
          [x - 0.75, width * 0.43],
        ],
        isJ ? 0x43565f : paint,
        0.115,
        0.085,
      );
    } else {
      const end = isR ? 1.44 : isF ? 0.92 : 1.08;
      wing(
        [
          [-aft * 0.38, inner],
          [-aft + 0.07, end],
          [-aft - 0.204, end - 0.055],
          [-aft + 0.041, width * 0.65],
        ],
        isR ? 0x59666f : paint,
        0.028,
        0.07,
      );
      if (isR)
        wing(
          [
            [-aft * 0.54, 0.56],
            [-aft + 0.096, end],
            [-aft + 0.029, end],
            [-aft * 0.58, 0.56],
          ],
          aluminium,
          0.045,
          0.024,
        );
    }
    if (!isF) {
      const reach = width * (isR ? 1.43 : 1.28);
      wing(
        [
          [root + 0.24, 0.12],
          [root - 0.038, reach],
          [-aft * 0.55, reach * 0.94],
          [-aft + 0.24, width * 0.9],
          [-aft + 0.14, 0.07],
        ],
        paint,
        0.121,
        0.24,
      );
      B(
        root + 0.017,
        y - 0.068,
        0.48 * s * reach + 0.14 * s,
        0.067,
        0.283,
        reach * 0.63,
        graphite,
        2,
        0,
        -s * 0.36,
      );
      wing(
        [
          [root + 0.12, 0.36 * reach],
          [root, reach],
          [-0.09, reach * 0.91],
          [-0.52, 0.35 * reach],
        ],
        isR ? 0x536370 : 0x64747c,
        0.143,
        0.025,
      );
    }
    if (single && s === -1 && fin === "tall") continue;
    const z = s * throat,
      radius = single ? 0.218 : width * 0.41;
    if (isR) {
      wing(
        [
          [-0.62, 0.11],
          [-1.53, 0.08],
          [-2.175, 0.19],
          [-2.016, 0.54],
          [-1.22, 0.58],
        ],
        graphite,
        0.135,
        0.222,
      );
      B(-1.99, y + 0.066, z, 0.098, 0.107, 0.33, 0xe38b42);
      for (let i = 0; i < 5; i++)
        B(
          -1.855,
          y + 0.144,
          z + (i - 2) * 0.07,
          0.338,
          0.029,
          0.022,
          aluminium,
        );
    } else if (!single || s === 1) {
      body(
        [
          [-aft - 0.058, 0, radius * 0.8, radius * 0.72],
          [-aft + 0.244, 0.027, radius, radius],
          [-0.34, 0.032, radius, 0.155],
        ],
        0x576267,
        1,
        z,
      );
      body(
        [
          [-aft - 0.091, 0, radius * 0.8, radius * 0.72],
          [-aft + 0.122, 0, radius * 0.98, radius * 0.85],
        ],
        graphite,
        2,
        z,
        14,
      );
      body(
        [
          [-aft - 0.095, 0, radius * 0.58, radius * 0.51],
          [-aft - 0.089, 0, radius * 0.58, radius * 0.51],
        ],
        0xe2914e,
        0,
        z,
      );
    }
    if (fin !== "tall" || s === 1) {
      const fx = -aft * 0.71,
        fz = fin === "tall" ? 0 : s * width * 0.98,
        h = fin === "tall" ? 0.875 : isR ? 0.749 : 0.649,
        tilt =
          fin === "tall"
            ? 0
            : s *
              (fin === "splayed" ? 0.353 : fin === "raptor" ? 0.278 : 0.062);
      b.slope(
        fx,
        y + h * 0.5 + 0.093,
        fz,
        1.07,
        h,
        0.096,
        isR ? 0.49 : 0.364,
        0.048,
        paint,
        1,
        -0.285,
        tilt,
      );
      B(fx - 0.278, y + h + 0.08, fz + tilt, 0.372, 0.078, 0.074, team);
      B(
        fx - 0.105,
        y + h * 0.65,
        fz + tilt * 0.61,
        0.14,
        0.136,
        0.092,
        graphite,
        2,
      );
    }
  }
  for (const s of pair) {
    if (isF || style === "gripen" || style === "light") {
      body(
        [
          [tip - 0.492, -0.02, 0.04, 0.043],
          [tip + 0.41, -0.023, 0.049, 0.052],
          [tip + 0.697, -0.023, 0.002, 0.002],
        ],
        aluminium,
        0,
        s * span,
        6,
      );
      B(tip - 0.34, y, s * span, 0.227, 0.113, 0.148, team);
    }
    if (style === "heavy" || style === "eagle" || isF) {
      body(
        [
          [-0.95, -0.17, 0.022, 0.022],
          [-0.57, -0.16, 0.109, 0.102],
          [0.14, -0.16, 0.084, 0.088],
          [0.33, -0.16, 0.012, 0.012],
        ],
        0x747e80,
        0,
        s * 0.692,
        8,
      );
    }
  }
  B(-aft * 0.4, y + 0.228, 0, 0.28, 0.037, 0.14, team);
}
// Additional squadrons: separate silhouettes, including regional variants.
const fleet = {
  ru: [
    [
      2.29,
      1.99,
      1.93,
      0.72,
      -0.64,
      0.41,
      -1.19,
      0.5,
      2,
      "upright",
      "heavy",
      0x668f98,
    ],
    [
      2.48,
      1.91,
      1.81,
      0.89,
      -0.72,
      0.36,
      -1.14,
      0.49,
      2,
      "splayed",
      "felon",
      0x72909f,
    ],
  ],
  kp: [
    [
      1.87,
      1.67,
      1.57,
      0.38,
      -0.72,
      0.51,
      -1.1,
      0.31,
      1,
      "tall",
      "light",
      0x959d8a,
    ],
    [
      2.26,
      1.81,
      1.53,
      0.66,
      -0.88,
      0.38,
      -1.42,
      0.31,
      1,
      "tall",
      "mirage",
      0x94978c,
    ],
  ],
  af: [
    [
      2,
      1.71,
      1.76,
      0.68,
      -0.38,
      0.34,
      -1.1,
      0.32,
      1,
      "tall",
      "light",
      0xac9f79,
    ],
    [
      2.22,
      1.85,
      1.53,
      0.77,
      -0.53,
      0.32,
      -1.29,
      0.34,
      1,
      "tall",
      "gripen",
      0x897f65,
    ],
  ],
  eu: [
    [
      2.08,
      1.89,
      1.62,
      0.66,
      -0.41,
      0.45,
      -1.36,
      0.38,
      2,
      "upright",
      "heavy",
      0x778787,
    ],
    [
      2.31,
      1.86,
      1.72,
      0.67,
      -0.63,
      0.48,
      -1.51,
      0.43,
      2,
      "splayed",
      "euro",
      0x7b8d91,
    ],
  ],
  in: [
    [
      1.87,
      1.65,
      1.43,
      0.57,
      -0.79,
      0.46,
      -1.25,
      0.32,
      1,
      "tall",
      "mirage",
      0x9fa2a2,
    ],
    [
      2.21,
      1.75,
      1.62,
      0.82,
      -0.61,
      0.51,
      -1.18,
      0.43,
      2,
      "splayed",
      "light",
      0x727b85,
    ],
  ],
  saUnion: [
    [
      1.94,
      1.73,
      1.55,
      0.53,
      -0.39,
      0.36,
      -1.05,
      0.33,
      1,
      "tall",
      "light",
      0x849182,
    ],
    [
      2.11,
      1.67,
      1.68,
      0.73,
      -0.54,
      0.48,
      -1.21,
      0.34,
      1,
      "tall",
      "gripen",
      0x718581,
    ],
  ],
  gb: [
    [
      1.84,
      1.79,
      1.21,
      0.5,
      -0.59,
      0.33,
      -0.78,
      0.41,
      1,
      "tall",
      "jump",
      0x687371,
    ],
    [
      2.27,
      1.87,
      1.58,
      0.61,
      -0.81,
      0.44,
      -1.34,
      0.388,
      2,
      "tall",
      "euro",
      0x818e90,
    ],
  ],
  fr: [
    [
      2.09,
      1.69,
      1.54,
      0.61,
      -1.03,
      0.3,
      -1.34,
      0.35,
      1,
      "tall",
      "mirage",
      0x92a1ab,
    ],
    [
      2.08,
      1.78,
      1.49,
      0.62,
      -0.69,
      0.42,
      -1.18,
      0.394,
      2,
      "tall",
      "rafale",
      0x828e96,
    ],
  ],
  de: [
    [
      2.24,
      1.78,
      1.75,
      0.49,
      -0.56,
      0.52,
      -1.1,
      0.4,
      2,
      "tall",
      "heavy",
      0x656d5c,
    ],
    [
      2.25,
      1.86,
      1.59,
      0.63,
      -0.84,
      0.42,
      -1.37,
      0.39,
      2,
      "tall",
      "euro",
      0x8c979c,
    ],
  ],
  il: [
    [
      2.12,
      1.82,
      1.37,
      0.56,
      -0.35,
      0.37,
      -0.86,
      0.29,
      1,
      "tall",
      "falcon",
      0xc6aa83,
    ],
    [
      2.13,
      1.69,
      1.36,
      0.69,
      -0.33,
      0.49,
      -0.94,
      0.42,
      1,
      "splayed",
      "light",
      0x65717b,
    ],
  ],
  ir: [
    [
      2.03,
      1.71,
      1.43,
      0.53,
      -0.37,
      0.36,
      -0.82,
      0.31,
      2,
      "upright",
      "light",
      0x998c6f,
    ],
    [
      2.34,
      1.97,
      2.03,
      0.57,
      -0.32,
      0.5,
      -1.05,
      0.52,
      2,
      "upright",
      "heavy",
      0xaba083,
    ],
  ],
  sa: [
    [
      2.34,
      1.91,
      1.67,
      0.74,
      -0.52,
      0.53,
      -1.15,
      0.475,
      2,
      "upright",
      "eagle",
      0x879194,
    ],
    [
      2.23,
      1.84,
      1.58,
      0.62,
      -0.86,
      0.42,
      -1.39,
      0.405,
      2,
      "tall",
      "euro",
      0x939c97,
    ],
  ],
  ae: [
    [
      2.11,
      1.81,
      1.36,
      0.61,
      -0.36,
      0.39,
      -0.85,
      0.281,
      1,
      "tall",
      "falcon",
      0x9d9e93,
    ],
    [
      2.12,
      1.72,
      1.57,
      0.64,
      -0.99,
      0.32,
      -1.38,
      0.36,
      1,
      "tall",
      "mirage",
      0x92a5b4,
    ],
  ],
  br: [
    [
      1.83,
      1.55,
      1.36,
      0.49,
      -0.35,
      0.47,
      -0.83,
      0.276,
      1,
      "tall",
      "light",
      0x637362,
    ],
    [
      2.04,
      1.72,
      1.49,
      0.68,
      -0.65,
      0.47,
      -1.27,
      0.337,
      1,
      "tall",
      "gripen",
      0x737f87,
    ],
  ],
  ar: [
    [
      1.71,
      1.57,
      1.31,
      0.54,
      -0.68,
      0.32,
      -0.89,
      0.267,
      1,
      "tall",
      "light",
      0x697e8a,
    ],
    [
      2.09,
      1.82,
      1.389,
      0.57,
      -0.34,
      0.37,
      -0.89,
      0.255,
      1,
      "tall",
      "falcon",
      0x8b999e,
    ],
  ],
  jp: [
    [
      2.16,
      1.83,
      1.51,
      0.67,
      -0.34,
      0.435,
      -0.91,
      0.3,
      1,
      "tall",
      "falcon",
      0x426588,
    ],
    [
      2.38,
      1.96,
      1.76,
      0.77,
      -0.55,
      0.465,
      -1.16,
      0.497,
      2,
      "upright",
      "eagle",
      0x919eaa,
    ],
  ],
  kr: [
    [
      1.92,
      1.65,
      1.32,
      0.5,
      -0.39,
      0.42,
      -0.8,
      0.27,
      1,
      "tall",
      "light",
      0x7a8b94,
    ],
    [
      2.26,
      1.88,
      1.57,
      0.77,
      -0.49,
      0.46,
      -1.11,
      0.43,
      2,
      "splayed",
      "boramae",
      0x717f87,
    ],
  ],
  tr: [
    [
      1.85,
      1.59,
      1.35,
      0.55,
      -0.45,
      0.405,
      -0.91,
      0.26,
      1,
      "tall",
      "light",
      0x83939f,
    ],
    [
      2.41,
      1.935,
      1.65,
      0.85,
      -0.41,
      0.45,
      -1.15,
      0.46,
      2,
      "splayed",
      "kaan",
      0x565e66,
    ],
  ],
  pk: [
    [
      2,
      1.72,
      1.39,
      0.55,
      -0.39,
      0.36,
      -0.922,
      0.31,
      1,
      "tall",
      "light",
      0x949f9e,
    ],
    [
      2.07,
      1.72,
      1.52,
      0.61,
      -0.81,
      0.387,
      -1.28,
      0.327,
      1,
      "tall",
      "vigour",
      0x738490,
    ],
  ],
  au: [
    [
      2.13,
      1.76,
      1.52,
      0.53,
      -0.32,
      0.51,
      -0.95,
      0.425,
      2,
      "splayed",
      "light",
      0x849099,
    ],
    [
      2.14,
      1.72,
      1.42,
      0.72,
      -0.39,
      0.462,
      -0.94,
      0.41,
      1,
      "splayed",
      "light",
      0x65717e,
    ],
  ],
  eg: [
    [
      2.36,
      1.84,
      1.81,
      0.72,
      -0.56,
      0.58,
      -1.22,
      0.473,
      2,
      "upright",
      "heavy",
      0xa39e85,
    ],
    [
      2.092,
      1.81,
      1.53,
      0.64,
      -0.7,
      0.41,
      -1.19,
      0.403,
      2,
      "tall",
      "rafale",
      0x879297,
    ],
  ],
  za: [
    [
      1.91,
      1.685,
      1.47,
      0.6,
      -0.84,
      0.43,
      -1.33,
      0.29,
      1,
      "tall",
      "mirage",
      0x9a9071,
    ],
    [
      1.96,
      1.67,
      1.46,
      0.62,
      -0.68,
      0.44,
      -1.23,
      0.326,
      1,
      "tall",
      "gripen",
      0x788589,
    ],
  ],
};
export function identity(n) {
  return n.code || { 4: "af", 5: "eu", 7: "saUnion" }[n.style];
}
export function fighter(b, n, k, team, y = 2.6) {
  const name = k === 34 ? n.strike : n.fighter;
  frame(b, y, jets[name] || fleet[identity(n)][k - 34], team);
}
