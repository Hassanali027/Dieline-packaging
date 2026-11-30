import type { DielineResult } from '../../types/design';
import { svgPathToPolylines } from '../dieline/svgPath';

function value(code: number, data: string | number): string {
    return `${code}\n${data}\n`;
}

/** Export cut and fold geometry as millimetre R12 DXF LINE entities on named layers. */
export function dielineToDxf(result: DielineResult): string {
    const entities: string[] = [];
    const addPath = (path: string, layer: 'CUT' | 'FOLD') => {
        for (const polyline of svgPathToPolylines(path)) {
            const count = polyline.closed ? polyline.pts.length : polyline.pts.length - 1;
            for (let i = 0; i < count; i++) {
                const a = polyline.pts[i];
                const b = polyline.pts[(i + 1) % polyline.pts.length];
                if (Math.hypot(b.x - a.x, b.y - a.y) < 1e-6) continue;
                entities.push(
                    value(0, 'LINE') +
                        value(8, layer) +
                        value(10, a.x.toFixed(4)) +
                        value(20, (result.overallSize.height - a.y).toFixed(4)) +
                        value(30, '0') +
                        value(11, b.x.toFixed(4)) +
                        value(21, (result.overallSize.height - b.y).toFixed(4)) +
                        value(31, '0'),
                );
            }
        }
    };
    addPath(result.cutPath, 'CUT');
    result.creasePaths.forEach((path) => addPath(path, 'FOLD'));

    return [
        value(0, 'SECTION') +
            value(2, 'HEADER') +
            value(9, '$ACADVER') +
            value(1, 'AC1009') +
            value(9, '$INSUNITS') +
            value(70, '4') +
            value(0, 'ENDSEC'),
        value(0, 'SECTION') +
            value(2, 'TABLES') +
            value(0, 'TABLE') +
            value(2, 'LAYER') +
            value(70, '2') +
            value(0, 'LAYER') +
            value(2, 'CUT') +
            value(70, '0') +
            value(62, '1') +
            value(6, 'CONTINUOUS') +
            value(0, 'LAYER') +
            value(2, 'FOLD') +
            value(70, '0') +
            value(62, '4') +
            value(6, 'CONTINUOUS') +
            value(0, 'ENDTAB') +
            value(0, 'ENDSEC'),
        value(0, 'SECTION') + value(2, 'ENTITIES') + entities.join('') + value(0, 'ENDSEC'),
        value(0, 'EOF'),
    ].join('');
}
