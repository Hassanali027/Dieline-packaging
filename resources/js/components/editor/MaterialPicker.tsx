import { fromMm, round } from '@/lib/dieline';
import { MATERIAL_COLORS, materialColor, materialGroups, useMaterialsVersion, type MaterialOption } from '@/lib/three/materials';
import { cn } from '@/lib/utils';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { ChevronDown, ChevronRight, ChevronUp, Info, Palette } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

function Swatch({ item, customColor }: { item?: MaterialOption | null; customColor?: string }) {
    if (!item && customColor) {
        return <span className="size-5 shrink-0 rounded-full border border-slate-200" style={{ backgroundColor: customColor }} />;
    }
    if (!item) return null;
    if (item.value === 'transparent') {
        return (
            <span className="size-5 shrink-0 rounded-full border border-slate-200 bg-[repeating-conic-gradient(#e2e8f0_0%_25%,#fff_0%_50%)] bg-[length:8px_8px]" />
        );
    }
    if (item.image_url) {
        return <img src={item.image_url} alt="" className="size-5 shrink-0 rounded-full border border-slate-200 object-cover" />;
    }
    return <span className="size-5 shrink-0 rounded-full border border-slate-200" style={{ backgroundColor: item.outside }} />;
}

/**
 * Cascading "Choose material" selector matching the CAD stock picker: categories on the left,
 * stock/flute variants on the right, powered by Filament's Library -> Materials.
 */
export default function MaterialPicker({ params }: { params: BoxParams | null }) {
    const material = useEditorStore((s) => s.design.material);
    const setMaterial = useEditorStore((s) => s.setMaterial);
    const updateParams = useEditorStore((s) => s.updateParams);
    useMaterialsVersion();

    const groups = materialGroups(params?.construction);
    const allItems = groups.flatMap((g) => g.items);

    // Map legacy 'white'/'kraft' defaults smoothly to the seeded paperboard stock when active.
    const activeItem = (() => {
        const exact = allItems.find((i) => i.value === material);
        if (exact) return exact;
        if (material === 'white') return allItems.find((i) => i.value === 'white-400g') ?? null;
        if (material === 'kraft') return allItems.find((i) => i.value === 'kraft-250g') ?? null;
        return null;
    })();

    const activeLabel =
        activeItem?.label ?? (material.startsWith('#') ? `Custom (${material.toUpperCase()})` : (MATERIAL_COLORS[material]?.label ?? material));
    const activeOutside = activeItem?.outside ?? materialColor(material, 'outside');
    const isCustomHex = material.startsWith('#');

    const [open, setOpen] = useState(false);
    const [infoOpen, setInfoOpen] = useState(false);
    const [hoveredGroup, setHoveredGroup] = useState<string>('');
    const [pos, setPos] = useState<{ left: number; top: number; width: number; maxH: number } | null>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    const openMenu = () => {
        const defaultGroup = activeItem?.group || groups[0]?.group || '';
        setHoveredGroup(defaultGroup);
        setOpen(true);
    };

    useLayoutEffect(() => {
        if (!open || !triggerRef.current) return;
        const updatePos = () => {
            const r = triggerRef.current?.getBoundingClientRect();
            if (!r) return;
            const spaceBelow = window.innerHeight - r.bottom - 12;
            const spaceAbove = r.top - 12;
            const openBelow = spaceBelow >= 110 || spaceBelow >= spaceAbove;
            const maxH = Math.min(300, Math.max(110, openBelow ? spaceBelow : spaceAbove));
            const top = openBelow ? r.bottom + 6 : Math.max(8, r.top - maxH - 6);
            setPos({ left: r.left, top, width: r.width, maxH });
        };
        updatePos();
        window.addEventListener('resize', updatePos);
        window.addEventListener('scroll', updatePos, true);
        return () => {
            window.removeEventListener('resize', updatePos);
            window.removeEventListener('scroll', updatePos, true);
        };
    }, [open]);

    useEffect(() => {
        if (!open) return;
        const onPointerDown = (e: PointerEvent) => {
            const t = e.target as Node;
            if (!menuRef.current?.contains(t) && !triggerRef.current?.contains(t)) setOpen(false);
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false);
        };
        window.addEventListener('pointerdown', onPointerDown, true);
        window.addEventListener('keydown', onKeyDown);
        return () => {
            window.removeEventListener('pointerdown', onPointerDown, true);
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [open]);

    const currentGroup = groups.find((g) => g.group === hoveredGroup) ?? groups[0];

    const pickItem = (item: MaterialOption) => {
        setMaterial(item.value);
        if (item.thicknessMm && params) {
            const converted = round(fromMm(item.thicknessMm, params.unit), params.unit === 'in' ? 3 : 2);
            if (converted !== params.thickness) {
                updateParams({ thickness: converted });
            }
        }
        setOpen(false);
    };

    return (
        <section>
            <div className="mb-2.5 flex items-center gap-1.5">
                <h3 className="text-sm font-semibold text-slate-900">Choose material</h3>
                <button
                    type="button"
                    aria-label="Material info"
                    title="Select board or paper stock. Fixed-weight options also update board thickness automatically."
                    onClick={() => setInfoOpen((v) => !v)}
                    className="text-slate-400 transition hover:text-slate-600"
                >
                    <Info className="size-4" />
                </button>
            </div>
            {infoOpen && (
                <p className="mb-2.5 rounded-xl bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-600">
                    Choose a board or paper stock from the library. Selecting a weight or flute updates the box thickness automatically; admins can
                    manage materials under Library → Materials.
                </p>
            )}

            <button
                ref={triggerRef}
                type="button"
                aria-haspopup="listbox"
                aria-expanded={open}
                onClick={() => (open ? setOpen(false) : openMenu())}
                className={cn(
                    'flex w-full items-center gap-2.5 rounded-xl border bg-white px-3 py-2.5 text-left text-sm text-slate-900 transition',
                    open ? 'border-blue-500 ring-2 ring-blue-100' : 'border-slate-200 hover:border-slate-300',
                )}
            >
                <Swatch item={activeItem} customColor={activeOutside} />
                <span className="min-w-0 flex-1 truncate font-medium">{activeLabel}</span>
                {open ? <ChevronUp className="size-4 shrink-0 text-slate-500" /> : <ChevronDown className="size-4 shrink-0 text-slate-500" />}
            </button>

            {(activeItem?.customizable || isCustomHex) && (
                <label className="mt-2.5 flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-700 transition hover:border-slate-300">
                    <span className="flex items-center gap-2 font-medium">
                        <Palette className="size-3.5 text-slate-500" />
                        Custom board colour
                    </span>
                    <span className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-slate-500 uppercase">{isCustomHex ? material : activeOutside}</span>
                        <span
                            className="relative size-5 overflow-hidden rounded-full border border-slate-300"
                            style={{ backgroundColor: activeOutside }}
                        >
                            <input
                                type="color"
                                aria-label="Custom board colour"
                                value={isCustomHex ? material : activeOutside}
                                onChange={(e) => setMaterial(e.target.value)}
                                className="absolute inset-0 cursor-pointer opacity-0"
                            />
                        </span>
                    </span>
                </label>
            )}

            {open &&
                pos &&
                createPortal(
                    <div
                        ref={menuRef}
                        role="dialog"
                        aria-label="Material categories"
                        style={{ left: pos.left, top: pos.top }}
                        className="fixed z-[110] flex items-start gap-2"
                    >
                        <div
                            role="listbox"
                            aria-label="Material groups"
                            style={{ width: Math.max(220, pos.width), maxHeight: pos.maxH }}
                            className="overflow-y-auto rounded-2xl border border-slate-200/80 bg-white py-1.5 shadow-2xl shadow-slate-900/15"
                        >
                            {groups.map((g) => {
                                const selected = currentGroup?.group === g.group;
                                return (
                                    <button
                                        key={g.group}
                                        type="button"
                                        onMouseEnter={() => setHoveredGroup(g.group)}
                                        onClick={() => setHoveredGroup(g.group)}
                                        className={cn(
                                            'flex w-full items-center justify-between px-4 py-2.5 text-left text-sm transition',
                                            selected ? 'bg-slate-100 font-medium text-slate-900' : 'text-slate-600 hover:bg-slate-50',
                                        )}
                                    >
                                        <span>{g.group}</span>
                                        <ChevronRight className="size-3.5 text-slate-400" />
                                    </button>
                                );
                            })}
                        </div>

                        {currentGroup && (
                            <div
                                role="listbox"
                                aria-label={`${currentGroup.group} options`}
                                style={{ maxHeight: pos.maxH }}
                                className="max-w-[330px] min-w-[260px] overflow-y-auto rounded-2xl border border-slate-200/80 bg-white py-1.5 shadow-2xl shadow-slate-900/15"
                            >
                                {currentGroup.items.map((item) => {
                                    const isActive = activeItem?.value === item.value;
                                    return (
                                        <button
                                            key={item.value}
                                            type="button"
                                            role="option"
                                            aria-selected={isActive}
                                            onClick={() => pickItem(item)}
                                            className={cn(
                                                'flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm transition',
                                                isActive ? 'bg-slate-100 font-medium text-slate-900' : 'text-slate-700 hover:bg-slate-50',
                                            )}
                                        >
                                            <Swatch item={item} />
                                            <span className="truncate">{item.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>,
                    document.body,
                )}
        </section>
    );
}
