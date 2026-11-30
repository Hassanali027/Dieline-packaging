import { BLEED_MM } from '@/lib/dieline';
import type { DielineResult, Pt } from '@/types/design';

/** Default normalized [0..1] 4-corner quad (TL, TR, BR, BL) for a newly uploaded box photo. */
export function defaultMockupQuad(): [Pt, Pt, Pt, Pt] {
    return [
        { x: 0.2, y: 0.22 },
        { x: 0.8, y: 0.22 },
        { x: 0.82, y: 0.8 },
        { x: 0.18, y: 0.8 },
    ];
}

/**
 * Solves an 8×8 linear system Ax = b via Gaussian elimination with partial pivoting
 * to find the 3×3 projective homography H mapping `src` quad → `dst` quad.
 */
export function computeHomography(src: [Pt, Pt, Pt, Pt], dst: [Pt, Pt, Pt, Pt]): number[] {
    const A: number[][] = [];
    const b: number[] = [];

    for (let i = 0; i < 4; i++) {
        const { x, y } = src[i];
        const { x: u, y: v } = dst[i];
        A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
        b.push(u);
        A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
        b.push(v);
    }

    const n = 8;
    for (let col = 0; col < n; col++) {
        let maxRow = col;
        let maxVal = Math.abs(A[col][col]);
        for (let row = col + 1; row < n; row++) {
            const val = Math.abs(A[row][col]);
            if (val > maxVal) {
                maxVal = val;
                maxRow = row;
            }
        }
        if (maxRow !== col) {
            [A[col], A[maxRow]] = [A[maxRow], A[col]];
            [b[col], b[maxRow]] = [b[maxRow], b[col]];
        }
        const pivot = A[col][col];
        if (Math.abs(pivot) < 1e-12) {
            // Degenerate quad: return identity homography.
            return [1, 0, 0, 0, 1, 0, 0, 0, 1];
        }
        for (let j = col; j < n; j++) A[col][j] /= pivot;
        b[col] /= pivot;

        for (let row = 0; row < n; row++) {
            if (row === col) continue;
            const factor = A[row][col];
            if (factor === 0) continue;
            for (let j = col; j < n; j++) A[row][j] -= factor * A[col][j];
            b[row] -= factor * b[col];
        }
    }

    return [b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7], 1];
}

/** Applies a 3×3 row-major homography matrix `H` to a 2D point `p`. */
export function applyHomography(H: number[], p: Pt): Pt {
    const w = H[6] * p.x + H[7] * p.y + H[8];
    const denom = Math.abs(w) < 1e-12 ? 1e-12 : w;
    return {
        x: (H[0] * p.x + H[1] * p.y + H[2]) / denom,
        y: (H[3] * p.x + H[4] * p.y + H[5]) / denom,
    };
}

/**
 * Draws a single textured triangle (`s0, s1, s2` in source canvas px → `d0, d1, d2` in destination canvas px)
 * using an affine 2D transform + triangle clip path.
 */
function drawTexturedTriangle(
    ctx: CanvasRenderingContext2D,
    src: HTMLCanvasElement,
    s0: Pt,
    s1: Pt,
    s2: Pt,
    d0: Pt,
    d1: Pt,
    d2: Pt,
) {
    const denom = s0.x * (s1.y - s2.y) + s1.x * (s2.y - s0.y) + s2.x * (s0.y - s1.y);
    if (Math.abs(denom) < 1e-6) return;

    const m11 = (d0.x * (s1.y - s2.y) + d1.x * (s2.y - s0.y) + d2.x * (s0.y - s1.y)) / denom;
    const m12 = (d0.x * (s2.x - s1.x) + d1.x * (s0.x - s2.x) + d2.x * (s1.x - s0.x)) / denom;
    const m13 = (d0.x * (s1.x * s2.y - s2.x * s1.y) + d1.x * (s2.x * s0.y - s0.x * s2.y) + d2.x * (s0.x * s1.y - s1.x * s0.y)) / denom;

    const m21 = (d0.y * (s1.y - s2.y) + d1.y * (s2.y - s0.y) + d2.y * (s0.y - s1.y)) / denom;
    const m22 = (d0.y * (s2.x - s1.x) + d1.y * (s0.x - s2.x) + d2.y * (s1.x - s0.x)) / denom;
    const m23 = (d0.y * (s1.x * s2.y - s2.x * s1.y) + d1.y * (s2.x * s0.y - s0.x * s2.y) + d2.y * (s0.x * s1.y - s1.x * s0.y)) / denom;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(d0.x, d0.y);
    ctx.lineTo(d1.x, d1.y);
    ctx.lineTo(d2.x, d2.y);
    ctx.closePath();
    ctx.clip();

    // Slightly expand stroke/clip overlap by 0.5px to prevent hairline seams between grid triangles.
    ctx.transform(m11, m21, m12, m22, m13, m23);
    ctx.drawImage(src, 0, 0);
    ctx.restore();
}

export type MockupRenderOptions = {
    /** Number of grid subdivisions per axis for projective accuracy (default 14). */
    subdivisions?: number;
    blendMode?: GlobalCompositeOperation;
    opacity?: number;
};

/**
 * Composites the uploaded box photo and warps the 2D design canvas into the 4-corner `quad`
 * (normalized 0..1 coordinates of the output canvas).
 */
export function renderPerspectiveMockup(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    photo: HTMLImageElement,
    designCanvas: HTMLCanvasElement | null | undefined,
    quad: [Pt, Pt, Pt, Pt],
    opts: MockupRenderOptions = {},
): void {
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(photo, 0, 0, width, height);

    if (!designCanvas || designCanvas.width === 0 || designCanvas.height === 0) return;

    const dstQuad: [Pt, Pt, Pt, Pt] = [
        { x: quad[0].x * width, y: quad[0].y * height },
        { x: quad[1].x * width, y: quad[1].y * height },
        { x: quad[2].x * width, y: quad[2].y * height },
        { x: quad[3].x * width, y: quad[3].y * height },
    ];
    const sw = designCanvas.width;
    const sh = designCanvas.height;
    const srcQuad: [Pt, Pt, Pt, Pt] = [
        { x: 0, y: 0 },
        { x: sw, y: 0 },
        { x: sw, y: sh },
        { x: 0, y: sh },
    ];

    const H = computeHomography(srcQuad, dstQuad);
    const grid = Math.max(4, opts.subdivisions ?? 14);

    ctx.save();
    ctx.globalCompositeOperation = opts.blendMode ?? 'multiply';
    ctx.globalAlpha = opts.opacity ?? 0.92;

    for (let iy = 0; iy < grid; iy++) {
        const v0 = (iy / grid) * sh;
        const v1 = ((iy + 1) / grid) * sh;
        for (let ix = 0; ix < grid; ix++) {
            const u0 = (ix / grid) * sw;
            const u1 = ((ix + 1) / grid) * sw;

            const s00 = { x: u0, y: v0 };
            const s10 = { x: u1, y: v0 };
            const s11 = { x: u1, y: v1 };
            const s01 = { x: u0, y: v1 };

            const d00 = applyHomography(H, s00);
            const d10 = applyHomography(H, s10);
            const d11 = applyHomography(H, s11);
            const d01 = applyHomography(H, s01);

            drawTexturedTriangle(ctx, designCanvas, s00, s10, s11, d00, d10, d11);
            drawTexturedTriangle(ctx, designCanvas, s00, s11, s01, d00, d11, d01);
        }
    }

    ctx.restore();
}

function rectPath(x: number, y: number, w: number, h: number): string {
    return `M${x},${y}L${x + w},${y}L${x + w},${y + h}L${x},${y + h}Z`;
}

/**
 * Provides a flat printable front-face sheet for the 2D Fabric editor when the user
 * is designing on a photo mockup (`source.kind === 'photo-mockup'`).
 */
export function photoMockupToDielineResult(width = 200, height = 150): DielineResult {
    return {
        panels: [
            {
                id: 'mockup-front',
                name: 'Mockup Face',
                polygon: [
                    { x: 0, y: 0 },
                    { x: width, y: 0 },
                    { x: width, y: height },
                    { x: 0, y: height },
                ],
                foldAngle: 0,
                side: 'outside',
            },
        ],
        cutPath: rectPath(0, 0, width, height),
        creasePaths: [],
        bleedPath: rectPath(-BLEED_MM, -BLEED_MM, width + BLEED_MM * 2, height + BLEED_MM * 2),
        safePath: rectPath(3, 3, width - 6, height - 6),
        overallSize: { width, height },
    };
}
