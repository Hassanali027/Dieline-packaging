import { BoxGeometry, BufferAttribute, BufferGeometry, Group, Mesh, MeshBasicMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { convexHull2D, DEFAULT_UV_SHEET_MM, extractUvLayoutFromObject, extractUvPolygonFromGeometry, uvLayoutToDielineResult } from './glbUv';

describe('glbUv', () => {
    it('computes a 2D convex hull without interior points', () => {
        const hull = convexHull2D([
            { x: 0, y: 0 },
            { x: 1, y: 0 },
            { x: 0.5, y: 0.5 }, // interior point
            { x: 1, y: 1 },
            { x: 0, y: 1 },
        ]);
        expect(hull).toHaveLength(4);
    });

    it('extracts UV polygons from a Three.js BoxGeometry', () => {
        const geom = new BoxGeometry(10, 10, 10);
        const poly = extractUvPolygonFromGeometry(geom);
        expect(poly.length).toBeGreaterThanOrEqual(3);
        for (const p of poly) {
            expect(p.x).toBeGreaterThanOrEqual(0);
            expect(p.x).toBeLessThanOrEqual(1);
            expect(p.y).toBeGreaterThanOrEqual(0);
            expect(p.y).toBeLessThanOrEqual(1);
        }
        geom.dispose();
    });

    it('extracts UvFace entries from meshes with UVs and skips meshes without UVs', () => {
        const group = new Group();
        const box = new Mesh(new BoxGeometry(10, 10, 10), new MeshBasicMaterial());
        box.name = 'LidMesh';
        group.add(box);

        const noUvGeom = new BufferGeometry();
        noUvGeom.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), 3));
        const noUvMesh = new Mesh(noUvGeom, new MeshBasicMaterial());
        noUvMesh.name = 'NoUvMesh';
        group.add(noUvMesh);

        const faces = extractUvLayoutFromObject(group);
        expect(faces).toHaveLength(1);
        expect(faces[0].id).toBe('uv-face-1');
        expect(faces[0].name).toBe('LidMesh');
        expect(faces[0].uvPolygon.length).toBeGreaterThanOrEqual(3);

        box.geometry.dispose();
        noUvGeom.dispose();
    });

    it('converts UvFace[] to a valid 2D DielineResult', () => {
        const result = uvLayoutToDielineResult(
            [
                {
                    id: 'uv-face-1',
                    name: 'Front',
                    uvPolygon: [
                        { x: 0.1, y: 0.1 },
                        { x: 0.9, y: 0.1 },
                        { x: 0.9, y: 0.9 },
                        { x: 0.1, y: 0.9 },
                    ],
                },
            ],
            200,
        );
        expect(result.overallSize).toEqual({ width: 200, height: 200 });
        expect(result.panels).toHaveLength(1);
        expect(result.panels[0].polygon[0]).toEqual({ x: 20, y: 20 });
        expect(result.panels[0].polygon[2]).toEqual({ x: 180, y: 180 });
        expect(result.cutPath).toContain('M20.00,20.00');
    });

    it('provides a fallback UV panel when uvLayout is empty', () => {
        const result = uvLayoutToDielineResult([]);
        expect(result.overallSize).toEqual({ width: DEFAULT_UV_SHEET_MM, height: DEFAULT_UV_SHEET_MM });
        expect(result.panels).toHaveLength(1);
        expect(result.panels[0].name).toBe('Full UV Sheet');
    });
});
