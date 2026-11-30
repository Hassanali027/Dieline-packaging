import { describe, expect, it } from 'vitest';
import type { DielineResult } from '../../types/design';
import { parseDxfDieline } from '../dieline/upload';
import { dielineToDxf } from './dxf';

describe('dielineToDxf', () => {
    it('writes millimetre DXF with distinct cut and fold layers', () => {
        const result = {
            panels: [],
            cutPath: 'M0,0L100,0L100,50Z',
            creasePaths: ['M50,0L50,50'],
            bleedPath: '',
            safePath: '',
            overallSize: { width: 100, height: 50 },
        } satisfies DielineResult;
        const dxf = dielineToDxf(result);
        expect(dxf).toContain('$INSUNITS\n70\n4');
        expect(dxf).toContain('LAYER\n2\nCUT');
        expect(dxf).toContain('LAYER\n2\nFOLD');
        expect(dxf.match(/\nLINE\n/g)).toHaveLength(4);
        expect(dxf).toContain('21\n50.0000');
        expect(dxf.endsWith('0\nEOF\n')).toBe(true);
        const roundTrip = parseDxfDieline(dxf, 'round-trip.dxf');
        expect(roundTrip.lines.filter((line) => line.tag === 'cut')).toHaveLength(3);
        expect(roundTrip.lines.filter((line) => line.tag === 'fold')).toHaveLength(1);
        expect(roundTrip.unit).toBe('mm');
    });
});
