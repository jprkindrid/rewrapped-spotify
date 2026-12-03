// Draws the 9:16 share card onto a canvas. Plain canvas 2D, no DOM-to-image
// library: the card is a fixed 1080×1920 picture, so exact pixel layout is
// simpler and more reliable than screenshotting a styled element.
//
// Always dark, whatever the site theme: it's meant to be posted, and a dark
// card with bright accents reads well in any feed.

export const STORY_W = 1080;
export const STORY_H = 1920;

export interface StoryCardData {
    /** "2024", "All time", a date range... */
    scope: string;
    /** Name of the #1 artist; drawn on the record's label. */
    topArtist: string;
    topArtists: string[];
    topTracks: string[];
    minutes: number;
    /** Longest run of consecutive days, or null if unknown. */
    streakDays: number | null;
}

// Mirrors --font-sans in index.css. Canvas can't read Tailwind's theme, and
// system fonts need no loading before drawing.
const FONT =
    'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif';

const C = {
    bg: "#0b0d0b",
    vinyl: "#131613",
    ink: "#f2f4ef",
    ink2: "#a3aaa3",
    accent: "#1ed760",
    pink: "#e24d8b",
    blue: "#338ced",
    yellow: "#f2a600",
};

const PAD = 90;
const COL2 = 570;

const nf = new Intl.NumberFormat();

/** Fetches an image as a bitmap the canvas can draw without being tainted.
 *  Goes through fetch() rather than an <img> so the browser can't hand back
 *  a copy it cached without CORS headers (from the page's own <img> tags),
 *  which would make toBlob() throw. Resolves to null on any failure; the
 *  card then draws a placeholder instead. */
export async function loadBitmap(url: string): Promise<ImageBitmap | null> {
    try {
        const res = await fetch(url, { mode: "cors", cache: "no-store" });
        if (!res.ok) return null;
        return await createImageBitmap(await res.blob());
    } catch {
        return null;
    }
}

export function drawStoryCard(
    canvas: HTMLCanvasElement,
    data: StoryCardData,
    artistImage: ImageBitmap | null
) {
    canvas.width = STORY_W;
    canvas.height = STORY_H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rand = seeded(data.topArtist + data.scope);

    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, STORY_W, STORY_H);
    halftone(ctx, 0, 0, C.accent, 900);
    halftone(ctx, STORY_W, 0, C.pink, 720);
    // Softer, smaller fields at the bottom: just a hint of colour behind
    // the stats.
    halftone(ctx, 0, STORY_H, C.yellow, 560, 0.45);
    halftone(ctx, STORY_W, STORY_H, C.blue, 560, 0.45);

    // Header
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = C.ink;
    ctx.font = `700 48px ${FONT}`;
    ctx.textAlign = "left";
    outlined(ctx, "ReWrapped", PAD, 130);
    ctx.fillStyle = C.accent;
    ctx.textAlign = "right";
    outlined(ctx, fit(ctx, data.scope, 480), STORY_W - PAD, 130);

    record(ctx, 540, 590, 380, 180, data.topArtist, artistImage, rand);

    // Top Artist
    ctx.textAlign = "left";
    ctx.fillStyle = C.ink2;
    ctx.font = `600 40px ${FONT}`;
    ctx.fillText("Top Artist", PAD, 1080);
    ctx.fillStyle = C.ink;
    fitFont(ctx, data.topArtist, 800, 88, 56, STORY_W - PAD * 2);
    ctx.fillText(fit(ctx, data.topArtist, STORY_W - PAD * 2), PAD, 1185);

    // Two ranked columns
    list(ctx, "Top Artists", data.topArtists, PAD, 1290);
    list(ctx, "Top Songs", data.topTracks, COL2, 1290);

    // Stats
    stat(ctx, "Minutes listened", nf.format(data.minutes), PAD, 1755);
    if (data.streakDays !== null) {
        stat(
            ctx,
            "Longest streak",
            `${nf.format(data.streakDays)} ${data.streakDays === 1 ? "day" : "days"}`,
            COL2,
            1755
        );
    }
}

/** A field of dots that grow toward one corner and fade out by `reach`.
 *  `strength` (0–1) scales how bright and big the dots get. */
function halftone(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    color: string,
    reach: number,
    strength = 1
) {
    const step = 44;
    ctx.fillStyle = color;
    for (let y = step / 2; y < STORY_H; y += step) {
        for (let x = step / 2; x < STORY_W; x += step) {
            const t = 1 - Math.hypot(x - cx, y - cy) / reach;
            if (t <= 0) continue;
            ctx.globalAlpha = (0.12 + 0.33 * t) * strength;
            ctx.beginPath();
            ctx.arc(x, y, 1.5 + 9 * t * t * strength, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    ctx.globalAlpha = 1;
}

/** A vinyl record with the artist's picture as its centre label. */
function record(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    labelR: number,
    name: string,
    image: ImageBitmap | null,
    rand: () => number
) {
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 60;
    ctx.shadowOffsetY = 24;
    ctx.fillStyle = C.vinyl;
    circle(ctx, x, y, r);
    ctx.fill();
    ctx.restore();

    // Grooves: a few rings of uneven brightness, like tracks on a side.
    ctx.lineWidth = 3;
    for (let gr = labelR + 30; gr < r - 14; gr += 20) {
        ctx.strokeStyle = `rgba(30, 215, 96, ${0.1 + rand() * 0.2})`;
        circle(ctx, x, y, gr);
        ctx.stroke();
    }
    ctx.strokeStyle = C.accent;
    ctx.lineWidth = 6;
    circle(ctx, x, y, r - 3);
    ctx.stroke();

    // Light catching the vinyl from two sides.
    if ("createConicGradient" in ctx) {
        const sheen = ctx.createConicGradient(-Math.PI / 4, x, y);
        const hi = "rgba(255,255,255,0.10)";
        const lo = "rgba(255,255,255,0)";
        sheen.addColorStop(0, hi);
        sheen.addColorStop(0.12, lo);
        sheen.addColorStop(0.38, lo);
        sheen.addColorStop(0.5, hi);
        sheen.addColorStop(0.62, lo);
        sheen.addColorStop(0.88, lo);
        sheen.addColorStop(1, hi);
        ctx.fillStyle = sheen;
        circle(ctx, x, y, r - 6);
        ctx.fill();
    }

    // Label
    ctx.save();
    circle(ctx, x, y, labelR);
    ctx.clip();
    if (image) {
        const side = Math.min(image.width, image.height);
        ctx.drawImage(
            image,
            (image.width - side) / 2,
            (image.height - side) / 2,
            side,
            side,
            x - labelR,
            y - labelR,
            labelR * 2,
            labelR * 2
        );
    } else {
        ctx.fillStyle = C.accent;
        ctx.fillRect(x - labelR, y - labelR, labelR * 2, labelR * 2);
        ctx.fillStyle = C.bg;
        ctx.font = `800 150px ${FONT}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(initial(name), x, y + 6);
        ctx.textBaseline = "alphabetic";
    }
    ctx.restore();
    ctx.strokeStyle = C.bg;
    ctx.lineWidth = 8;
    circle(ctx, x, y, labelR);
    ctx.stroke();

    // Spindle hole
    ctx.fillStyle = C.bg;
    circle(ctx, x, y, 12);
    ctx.fill();
}

function list(
    ctx: CanvasRenderingContext2D,
    title: string,
    items: string[],
    x: number,
    y: number
) {
    const width = COL2 - PAD - 40;
    ctx.textAlign = "left";
    ctx.fillStyle = C.ink2;
    ctx.font = `600 40px ${FONT}`;
    ctx.fillText(title, x, y);
    items.slice(0, 5).forEach((item, i) => {
        const rowY = y + 86 + i * 72;
        ctx.fillStyle = C.accent;
        ctx.font = `800 48px ${FONT}`;
        ctx.fillText(String(i + 1), x, rowY);
        ctx.fillStyle = C.ink;
        ctx.font = `600 48px ${FONT}`;
        ctx.fillText(fit(ctx, item, width - 56), x + 56, rowY);
    });
}

function stat(
    ctx: CanvasRenderingContext2D,
    label: string,
    value: string,
    x: number,
    y: number
) {
    ctx.textAlign = "left";
    ctx.fillStyle = C.ink2;
    ctx.font = `600 40px ${FONT}`;
    ctx.fillText(label, x, y);
    ctx.fillStyle = C.ink;
    fitFont(ctx, value, 800, 72, 48, COL2 - PAD - 40);
    ctx.fillText(value, x, y + 86);
}

/** Text with a thick background-coloured outline, so it stays readable over
 *  the halftone dots. Uses the current font, fill and alignment. */
function outlined(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number
) {
    ctx.save();
    ctx.strokeStyle = C.bg;
    ctx.lineWidth = 14;
    ctx.lineJoin = "round";
    ctx.strokeText(text, x, y);
    ctx.restore();
    ctx.fillText(text, x, y);
}

function circle(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number
) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
}

/** Shrinks the font from `max` toward `min` until the text fits. */
function fitFont(
    ctx: CanvasRenderingContext2D,
    text: string,
    weight: number,
    max: number,
    min: number,
    width: number
) {
    let size = max;
    ctx.font = `${weight} ${size}px ${FONT}`;
    while (size > min && ctx.measureText(text).width > width) {
        size -= 4;
        ctx.font = `${weight} ${size}px ${FONT}`;
    }
}

/** Truncates with an ellipsis to fit the current font in `width`. */
function fit(ctx: CanvasRenderingContext2D, text: string, width: number) {
    if (ctx.measureText(text).width <= width) return text;
    const chars = Array.from(text); // don't split emoji or surrogate pairs
    while (chars.length > 1) {
        chars.pop();
        const s = chars.join("").trimEnd() + "…";
        if (ctx.measureText(s).width <= width) return s;
    }
    return "…";
}

function initial(name: string) {
    return (Array.from(name.trim())[0] ?? "?").toUpperCase();
}

/** Small deterministic PRNG (mulberry32), so the same data always draws
 *  the same grooves. */
function seeded(key: string) {
    let h = 1779033703;
    for (let i = 0; i < key.length; i++) {
        h = Math.imul(h ^ key.charCodeAt(i), 3432918353);
        h = (h << 13) | (h >>> 19);
    }
    return () => {
        h = (h + 0x6d2b79f5) | 0;
        let t = Math.imul(h ^ (h >>> 15), 1 | h);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
