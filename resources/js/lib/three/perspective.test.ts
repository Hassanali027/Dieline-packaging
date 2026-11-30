import type { Pt } from '@/types/design';
import { describe, expect, it } from 'vitest';
import { applyHomography, computeHomography, defaultMockupQuad, photoMockupToDielineResult } from './perspective';

describe('perspective', () => {
    it('maps all four source corners accurately to a projective trapezoid destination quad', () => {
        const src: [Pt, Pt, Pt, Pt] = [
            { x: 0, y: 0 },
            { x: 400, y: 0 },
            { x: 400, y: 300 },
            { x: 0, y: 300 },
        ];
        const dst: [Pt, Pt, Pt, Pt] = [
            { x: 120, y: 80 },
            { x: 520, y: 110 },
            { x: 560, y: 420 },
            { x: 90, y: 390 },
        ];

        const H = computeHomography(src, dst);
        for (let i = 0; i < 4; i++) {
            const mapped = applyHomography(H, src[i]);
            expect(mapped.x).toBeCloseTo(dst[i].x, 4);
            expect(mapped.y).toBeCloseTo(dst[i].y, 4);
        }
    });

    it('returns a valid normalized default quad', () => {
        const quad = defaultMockupQuad();
        expect(quad).toHaveLength(4);
        for (const p of quad) {
            expect(p.x).toBeGreaterThan(0);
            expect(p.x).toBeLessThan(1);
            expect(p.y).toBeGreaterThan(0);
            expect(p.y).toBeLessThan(1);
        }
    });

    it('builds a printable front-face DielineResult for photo mockups', () => {
        const result = photoMockupToDielineResult(220, 160);
        expect(result.overallSize).toEqual({ width: 220, height: 160 });
        expect(result.panels).toHaveLength(1);
        expect(result.panels[0].id).toBe('mockup-front');
    });
});
