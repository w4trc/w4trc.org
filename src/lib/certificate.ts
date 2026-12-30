// Draws the 80th anniversary contact certificate on a canvas, and wraps the
// finished picture in a one-page PDF. Everything runs in the visitor's browser.
//
// The design is a two-color QSL card the way a 1947 print shop might have set
// it. Positions are in points on a landscape letter page.

export interface Contact {
  call: string;
  name?: string;
  /** YYYY-MM-DD */
  date: string;
  band?: string;
  mode?: string;
}

export const PAGE = { width: 792, height: 612 };

const NAVY = "#1d2259";
const RED = "#c4242b";
const CREAM = "#fff4d6";
const INK = "#1b1b1b";

const FONTS = {
  deco: "limelight-regular",
  slab: "rokkitt-medium",
  slabBold: "rokkitt-bold",
  script: "yellowtail-regular",
};
type Font = keyof typeof FONTS;
const family = (font: Font) => `Certificate ${font}`;

let fonts: Promise<unknown> | undefined;
export const loadFonts = () =>
  (fonts ??= Promise.all(
    (Object.keys(FONTS) as Font[]).map(async (font) => {
      const face = new FontFace(
        family(font),
        `url(/fonts/certificate/${FONTS[font]}.ttf)`,
      );
      document.fonts.add(await face.load());
    }),
  ).catch((err) => {
    fonts = undefined; // let the next try load them again
    throw err;
  }));

/** "w4abc / p" -> "W4ABC/P", or undefined if it can't be a callsign. */
export function parseCallsign(value: string): string | undefined {
  const call = value.toUpperCase().replace(/\s+/g, "").replace(/Ø/g, "0");
  // Prefixes and suffixes such as VE3/W4ABC/P are fine, but one part has to
  // look like a callsign: a prefix, a number, and at least one letter.
  if (call.length > 14 || !/^[A-Z0-9]+(\/[A-Z0-9]+)*$/.test(call))
    return undefined;
  return call
    .split("/")
    .some((part) =>
      /^([A-Z]{1,2}|[A-Z]?\d[A-Z]{1,2})\d+[A-Z0-9]*[A-Z]$/.test(part),
    )
    ? call
    : undefined;
}

export const longDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    timeZone: "UTC",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

export function drawCertificate(
  ctx: CanvasRenderingContext2D,
  contact: Contact,
  seal: CanvasImageSource,
) {
  ctx.setTransform(
    ctx.canvas.width / PAGE.width,
    0,
    0,
    ctx.canvas.height / PAGE.height,
    0,
    0,
  );
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, PAGE.width, PAGE.height);

  const fill = (path: string, color: string) => {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(path));
  };
  const stroke = (path: string, color: string, width: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(new Path2D(path));
  };
  const rect = (x: number, y: number, w: number, h: number) =>
    `M${x} ${y}h${w}v${h}h${-w}z`;
  const disc = (x: number, y: number, r: number) =>
    `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
  // One centered line, shrunk if it is wider than max
  const text = (
    font: Font,
    line: string,
    size: number,
    x: number,
    y: number,
    color: string,
    max: number,
  ) => {
    ctx.font = `${size}px "${family(font)}"`;
    const width = ctx.measureText(line).width;
    if (width > max) ctx.font = `${(size * max) / width}px "${family(font)}"`;
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.fillText(line, x, y);
  };

  // Frame with stepped corners, with a navy panel on the left
  const [L, T, R, B] = [36, 36, 756, 576];
  const s = 12;
  const frame = `M${L + 2 * s} ${T}H${R - 2 * s}V${T + s}H${R - s}V${T + 2 * s}H${R}V${B - 2 * s}H${R - s}V${B - s}H${R - 2 * s}V${B}H${L + 2 * s}V${B - s}H${L + s}V${B - 2 * s}H${L}V${T + 2 * s}H${L + s}V${T + s}H${L + 2 * s}z`;
  const panel = 252;
  const band = 512;
  ctx.save();
  ctx.clip(new Path2D(frame));
  fill(rect(L, T, panel - L, B - T), NAVY);
  fill(rect(panel, band, R - panel, B - band), RED);
  ctx.restore();
  stroke(frame, NAVY, 5);

  // Carbon microphone on springs, with lightning (from the 1947 QSL card
  // design, which is drawn 252 points wide with the microphone at 47, 60)
  const cx = (L + panel) / 2;
  ctx.save();
  ctx.translate(cx, 172);
  ctx.scale(2.65, 2.65);
  ctx.translate(-47, -60);
  fill(
    "M20 28L31 38L27 40L36 49L30 47L34 44zM74 28L63 38L67 40L58 49L64 47L60 44zM16 92L28 83L25 80L35 73L32 79L29 77zM78 92L66 83L69 80L59 73L62 79L65 77z",
    CREAM,
  );
  fill(rect(45, 80, 4, 28), CREAM);
  fill(rect(40, 85, 14, 4), RED);
  fill(`M28 118c0 -9 8 -11 19 -11s19 2 19 11z${rect(26, 118, 42, 4)}`, CREAM);
  fill(disc(47, 60, 20), NAVY);
  stroke(disc(47, 60, 20), CREAM, 3.4);
  ctx.lineJoin = "miter";
  for (const angle of [45, 135, 225, 315]) {
    ctx.save();
    ctx.translate(47, 60);
    ctx.rotate((angle * Math.PI) / 180);
    stroke("M10 0L12 1.5L13.5 -1.5L15 1.5L16.5 -1.5L18.5 0", CREAM, 0.9);
    ctx.restore();
  }
  fill(disc(47, 60, 11), CREAM);
  fill(disc(47, 60, 9), RED);
  for (const d of [-6, -3, 0, 3, 6]) {
    const half = Math.sqrt(64 - d * d);
    stroke(`M${47 - half} ${60 + d}h${2 * half}`, CREAM, 1);
  }
  ctx.restore();

  text("deco", "80", 128, cx, 455, CREAM, panel - L - 40);
  text("deco", "YEARS", 34, cx, 495, CREAM, panel - L - 40);
  text("slabBold", "1947 \u2013 2027", 22, cx, 530, CREAM, panel - L - 60);

  // Right side
  const left = panel + 24;
  const right = R - 28;
  const mid = (left + right) / 2;
  const max = right - left;
  const rules = (y: number, thickFirst: boolean) =>
    fill(
      rect(left, y, max, thickFirst ? 2.6 : 1.2) +
        rect(left, y + (thickFirst ? 5.4 : 4), max, thickFirst ? 1.2 : 2.6),
      NAVY,
    );

  text("slabBold", "Kingsport, Tennessee, U.S.A.", 24, mid, 80, NAVY, max);
  rules(92, true);
  text("script", "80th Anniversary Certificate", 45, mid, 148, NAVY, max);
  text("slab", "This certifies that", 20, mid, 183, INK, max);

  // The callsign fills its space: full width, or as tall as it is allowed
  const top = contact.name ? 200 : 212;
  const tall = contact.name ? 80 : 92;
  const CAP = 0.72; // height of Limelight's capitals
  const size = tall / CAP;
  ctx.font = `${size}px "${family("deco")}"`;
  const shrink = Math.min(1, max / ctx.measureText(contact.call).width);
  text(
    "deco",
    contact.call,
    size,
    mid,
    top + tall / 2 + (tall * shrink) / 2,
    RED,
    max,
  );
  let y = top + tall;
  if (contact.name) {
    y += 40;
    text("script", contact.name, 36, mid, y, NAVY, max);
  }
  y = contact.name ? 356 : 346;
  text(
    "slab",
    "made contact with W4TRC during the 80th anniversary",
    20,
    mid,
    y,
    INK,
    max,
  );
  text(
    "slab",
    "of the Kingsport Amateur Radio Club.",
    20,
    mid,
    y + 23,
    INK,
    max,
  );

  // Contact details in boxes, the way a QSL card shows them
  const boxes = [
    { label: "Date", value: longDate(contact.date), share: 1.7 },
    { label: "Band", value: contact.band, share: 1.2 },
    { label: "Mode", value: contact.mode, share: 1.1 },
  ].filter((box) => box.value);
  const total = boxes.reduce((sum, box) => sum + box.share, 0);
  const width = (max * total) / 4;
  const row = 406;
  let x = mid - width / 2;
  fill(rect(x, row, width, 22), NAVY);
  let lines = rect(x, row, width, 62);
  for (const box of boxes) {
    const w = (width * box.share) / total;
    text("slabBold", box.label, 16, x + w / 2, row + 16.5, "#fff", w - 12);
    text("slabBold", box.value!, 22, x + w / 2, row + 49, INK, w - 14);
    x += w;
    if (box !== boxes.at(-1)) lines += `M${x} ${row}v62`;
  }
  stroke(lines, NAVY, 1.6);

  // Red band, with the club seal
  const d = 88;
  const sx = left + d / 2 - 6;
  const sy = band + 8;
  fill(disc(sx, sy, d / 2 + 3), "#fff");
  ctx.drawImage(seal, sx - d / 2, sy - d / 2, d, d);
  const bandLeft = sx + d / 2 + 10;
  const bandMid = (bandLeft + right) / 2;
  text(
    "slabBold",
    "Kingsport Amateur Radio Club, since 1947",
    21,
    bandMid,
    540,
    "#fff",
    right - bandLeft,
  );
  text("slabBold", "w4trc.org", 18, bandMid, 562, "#fff", right - bandLeft);
}

/** A one-page landscape letter PDF that is just the JPEG. */
export async function jpegToPdf(
  jpeg: Blob,
  pixels: { width: number; height: number },
  title: string,
): Promise<Blob> {
  const parts: BlobPart[] = [];
  const offsets: number[] = [];
  let length = 0;
  const add = (part: string | Blob) => {
    parts.push(part);
    length += typeof part === "string" ? part.length : part.size; // strings are plain ASCII
  };
  const object = (body: string, stream?: string | Blob) => {
    offsets.push(length);
    add(`${offsets.length} 0 obj\n${body}\n`);
    if (stream) {
      add("stream\n");
      add(stream);
      add("\nendstream\n");
    }
    add("endobj\n");
  };

  const page = `q ${PAGE.width} 0 0 ${PAGE.height} 0 0 cm /Im0 Do Q`;
  add("%PDF-1.4\n");
  object("<< /Type /Catalog /Pages 2 0 R >>");
  object("<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  object(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE.width} ${PAGE.height}] /Contents 4 0 R /Resources << /XObject << /Im0 5 0 R >> >> >>`,
  );
  object(`<< /Length ${page.length} >>`, page);
  object(
    `<< /Type /XObject /Subtype /Image /Width ${pixels.width} /Height ${pixels.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.size} >>`,
    jpeg,
  );
  object(`<< /Title (${title.replace(/[^\w /-]/g, "")}) >>`);

  const xref = length;
  const count = offsets.length + 1;
  add(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (const offset of offsets)
    add(`${String(offset).padStart(10, "0")} 00000 n \n`);
  add(
    `trailer\n<< /Size ${count} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`,
  );
  return new Blob(parts, { type: "application/pdf" });
}
