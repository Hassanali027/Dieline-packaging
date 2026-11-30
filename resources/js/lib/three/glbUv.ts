import { BLEED_MM } from '@/lib/dieline';
import type { DielineResult, Panel, Pt, UvFace } from '@/types/design';
import type { BufferAttribute, BufferGeometry, Mesh, Object3D } from 'three';

/** Default 2D UV layout sheet size in mm when mapping 0..1 UVs onto the 2D canvas. */
export const DEFAULT_UV_SHEET_MM = 200;

/**
 * Computes the convex hull of 2D points (Andrew's monotone chain) so a mesh's UV island
 * renders as a clean non-self-intersecting polygon in the 2D editor.
 */
export function convexHull2D(points: Pt[]): Pt[] {
    if (points.length <= 3) return points;
    const sorted = [...points].sort((a, b) => (a.x !== b.x ? a.x - b.x : a.y - b.y));
    const cross = (o: Pt, a: Pt, b: Pt) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

    const lower: Pt[] = [];
    for (const p of sorted) {
        while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
            lower.pop();
        }
        lower.push(p);
    }
    const upper: Pt[] = [];
    for (let i = sorted.length - 1; i >= 0; i--) {
        const p = sorted[i];
        while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
            upper.pop();
        }
        upper.push(p);
    }
    lower.pop();
    upper.pop();
    return [...lower, ...upper];
}

/**
 * Extracts normalized [0..1] UV polygon faces from a geometry's `uv` (`TEXCOORD_0`) attribute.
 * Falls back to bounding rectangle if the hull has fewer than 3 distinct points.
 */
export function extractUvPolygonFromGeometry(geometry: BufferGeometry): Pt[] {
    const uv = geometry.getAttribute('uv') as BufferAttribute | undefined;
    if (!uv || uv.count === 0) return [];

    let minU = Infinity;
    let minV = Infinity;
    let maxU = -Infinity;
    let maxV = -Infinity;
    const pts: Pt[] = [];

    // Sample up to 2000 vertices to keep convex hull O(N log N) fast even on dense meshes.
    const step = Math.max(1, Math.floor(uv.count / 2000));
    for (let i = 0; i < uv.count; i += step) {
        const u = Math.min(1, Math.max(0, uv.getX(i)));
        const v = Math.min(1, Math.max(0, uv.getY(i)));
        if (!Number.isFinite(u) || !Number.isFinite(v)) continue;
        if (u < minU) minU = u;
        if (v < minV) minV = v;
        if (u > maxU) maxU = u;
        if (v > maxV) maxV = v;
        pts.push({ x: u, y: v });
    }

    if (!Number.isFinite(minU)) return [];

    const hull = convexHull2D(pts);
    if (hull.length >= 3) {
        return hull;
    }

    const pad = 0.01;
    const x0 = Math.max(0, minU - pad);
    const y0 = Math.max(0, minV - pad);
    const x1 = Math.min(1, maxU + pad);
    const y1 = Math.min(1, maxV + pad);
    return [
        { x: x0, y: y0 },
        { x: x1, y: y0 },
        { x: x1, y: y1 },
        { x: x0, y: y1 },
    ];
}

/**
 * Traverses a loaded Three.js Object3D (e.g. from GLTFLoader) and extracts a UvFace
 * entry for every mesh that carries UV coordinates.
 */
export function extractUvLayoutFromObject(root: Object3D): UvFace[] {
    const faces: UvFace[] = [];
    let index = 0;

    root.traverse((obj) => {
        const mesh = obj as Mesh;
        if (!mesh.isMesh || !mesh.geometry) return;
        const uvPolygon = extractUvPolygonFromGeometry(mesh.geometry);
        if (uvPolygon.length < 3) return;
        index += 1;
        const rawName = (mesh.name || '').trim();
        faces.push({
            id: `uv-face-${index}`,
            name: rawName || `Mesh ${index}`,
            uvPolygon,
        });
    });

    return faces;
}

function polygonToSvgPath(poly: Pt[]): string {
    if (!poly.length) return '';
    return `M${poly.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join('L')}Z`;
}

function rectPath(x: number, y: number, w: number, h: number): string {
    return `M${x},${y}L${x + w},${y}L${x + w},${y + h}L${x},${y + h}Z`;
}

/**
 * Converts extracted 0..1 `UvFace[]` into a 2D `DielineResult` so the 2D Fabric canvas
 * displays the UV layout panels and maps them 1:1 back onto the GLB texture (`flipY = false`).
 */
export function uvLayoutToDielineResult(uvLayout: UvFace[], sheetSizeMm = DEFAULT_UV_SHEET_MM): DielineResult {
    const size = Math.max(40, sheetSizeMm);
    const faces =
        uvLayout.length > 0
            ? uvLayout
            : [
                  {
                      id: 'uv-face-1',
                      name: 'Full UV Sheet',
                      uvPolygon: [
                          { x: 0.05, y: 0.05 },
                          { x: 0.95, y: 0.05 },
                          { x: 0.95, y: 0.95 },
                          { x: 0.05, y: 0.95 },
                      ],
                  },
              ];

    const panels: Panel[] = faces.map((face) => ({
        id: face.id,
        name: face.name,
        polygon: face.uvPolygon.map((pt) => ({
            x: Math.round(pt.x * size * 100) / 100,
            y: Math.round(pt.y * size * 100) / 100,
        })),
        foldAngle: 0,
        side: 'outside',
    }));

    const cutPath = panels.map((p) => polygonToSvgPath(p.polygon)).join(' ');

    return {
        panels,
        cutPath,
        creasePaths: [],
        bleedPath: rectPath(-BLEED_MM, -BLEED_MM, size + BLEED_MM * 2, size + BLEED_MM * 2),
        safePath: rectPath(3, 3, size - 6, size - 6),
        overallSize: { width: size, height: size },
    };
}
