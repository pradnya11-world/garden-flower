/**
 * Flower sprites, rendered as inline SVG data-URLs so the garden needs no
 * external image assets. Each sprite is a 100×100 bloom, transparent-backed,
 * drawn petal-by-petal and rasterized into an HTMLImageElement for canvas use.
 */

const ROUND =
  "M50 53 C41.5 45 38 27 44 14.5 C46.8 8.6 53.2 8.6 56 14.5 C62 27 58.5 45 50 53 Z";
const POINTED = "M50 55 C44.5 43 43.5 23 50 7 C56.5 23 55.5 43 50 55 Z";
const NOTCHED =
  "M50 53 C42 45 39.5 28 45.5 15.5 L50 23 L54.5 15.5 C60.5 28 58 45 50 53 Z";
const JAGGED =
  "M50 55 L44.5 36 L47.5 38 L42.5 21 L47.5 27.5 L50 9 L52.5 27.5 L57.5 21 L52.5 38 L55.5 36 Z";

function ring(
  count: number,
  d: string,
  fill: string,
  stroke?: string,
  offset = 0
): string {
  let out = "";
  for (let i = 0; i < count; i++) {
    const a = offset + (360 / count) * i;
    out += `<path d="${d}" fill="${fill}"${
      stroke ? ` stroke="${stroke}" stroke-width="1"` : ""
    } transform="rotate(${a.toFixed(2)} 50 50)"/>`;
  }
  return out;
}

function ellipseRing(
  count: number,
  cy: number,
  rx: number,
  ry: number,
  fill: string,
  stroke?: string,
  offset = 0
): string {
  let out = "";
  for (let i = 0; i < count; i++) {
    const a = offset + (360 / count) * i;
    out += `<ellipse cx="50" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"${
      stroke ? ` stroke="${stroke}" stroke-width="1"` : ""
    } transform="rotate(${a.toFixed(2)} 50 50)"/>`;
  }
  return out;
}

function dots(
  n: number,
  radius: number,
  r: number,
  fill: string,
  offset = 0
): string {
  let out = "";
  for (let i = 0; i < n; i++) {
    const a = ((Math.PI * 2) / n) * i + offset;
    const x = (50 + Math.cos(a) * radius).toFixed(2);
    const y = (50 + Math.sin(a) * radius).toFixed(2);
    out += `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
  }
  return out;
}

function svg(body: string, defs = ""): string {
  const raw = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${defs}${body}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(raw)}`;
}

const daisy = svg(
  ring(12, ROUND, "#f4efe1", "rgba(96,80,42,0.22)") +
    `<circle cx="50" cy="50" r="10.5" fill="url(#dd)"/>` +
    dots(8, 6.4, 1.1, "#a56a14"),
  `<defs><radialGradient id="dd"><stop offset="0" stop-color="#f8c955"/><stop offset="1" stop-color="#d78f1e"/></radialGradient></defs>`
);

const cosmos = svg(
  ring(8, NOTCHED, "url(#cp)", "rgba(150,42,86,0.28)") +
    `<circle cx="50" cy="50" r="7.5" fill="#ffd469"/>` +
    dots(6, 4.4, 1, "#c07f16"),
  `<defs><radialGradient id="cp" cx="0.5" cy="0.62" r="0.75"><stop offset="0" stop-color="#f9c3d7"/><stop offset="1" stop-color="#e46f9d"/></radialGradient></defs>`
);

const sunflower = svg(
  ring(16, POINTED, "#dd821c", undefined, 11.25) +
    ring(16, POINTED, "#f5b23e", "rgba(122,70,10,0.25)") +
    `<circle cx="50" cy="50" r="14" fill="url(#sd)"/>` +
    `<circle cx="50" cy="50" r="14" fill="none" stroke="#f0a63a" stroke-width="1.4"/>` +
    dots(12, 8.8, 1.3, "#38250f") +
    dots(7, 4.2, 1.2, "#38250f"),
  `<defs><radialGradient id="sd"><stop offset="0" stop-color="#7d5426"/><stop offset="1" stop-color="#4e3216"/></radialGradient></defs>`
);

const poppy = svg(
  ring(4, ROUND, "#a92c20", undefined, 45) +
    ring(4, ROUND, "url(#pp)", "rgba(84,12,10,0.3)") +
    `<circle cx="50" cy="50" r="7" fill="#2d2721"/>` +
    dots(10, 9.6, 1.2, "#f0cf6f"),
  `<defs><radialGradient id="pp" cx="0.5" cy="0.6" r="0.8"><stop offset="0" stop-color="#ef6a45"/><stop offset="1" stop-color="#c33a28"/></radialGradient></defs>`
);

const lavender = svg(
  ellipseRing(8, 29, 8.5, 15, "#8471c8", "rgba(52,36,112,0.3)", 22.5) +
    ellipseRing(8, 33, 7.2, 12, "#a595e0") +
    `<circle cx="50" cy="50" r="8" fill="#7d6ac2"/>` +
    dots(6, 4.4, 1.2, "#efeaff") +
    dots(8, 19.5, 1.3, "rgba(255,255,255,0.85)", 0.4)
);

const cornflower = svg(
  ring(12, JAGGED, "#48659f", undefined, 15) +
    ring(12, JAGGED, "#6f8ed8", "rgba(26,42,98,0.32)") +
    `<circle cx="50" cy="50" r="7" fill="#2f4287"/>` +
    dots(6, 3.6, 1, "#dfe6ff")
);

const chamomile = svg(
  ring(9, ROUND, "#f8f5ea", "rgba(112,102,52,0.2)") +
    `<circle cx="50" cy="50" r="8.5" fill="url(#cd)"/>` +
    dots(6, 5, 0.9, "#8f8a3a"),
  `<defs><radialGradient id="cd"><stop offset="0" stop-color="#e9e286"/><stop offset="1" stop-color="#b3aa45"/></radialGradient></defs>`
);

/** Data-URL sprites, also reused by the ambient start-screen garden. */
export const FLOWER_SPRITES: string[] = [
  daisy,
  cosmos,
  sunflower,
  poppy,
  lavender,
  cornflower,
  chamomile,
];

export async function loadFlowerSprites(): Promise<HTMLImageElement[]> {
  const images = await Promise.all(
    FLOWER_SPRITES.map(
      (src) =>
        new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => reject(new Error("A flower sprite failed to load."));
          img.src = src;
        })
    )
  );
  if (images.length === 0) {
    throw new Error("No flower sprites found.");
  }
  return images;
}
