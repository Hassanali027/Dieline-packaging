import { cn } from '@/lib/utils';
import { useEditorStore, type EditorTab } from '@/store/useEditorStore';
import { Lightbulb, Package, QrCode, Shapes, SlidersHorizontal, Type, Upload, X, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { OnboardingCoachmark, type useOnboardingTour } from './OnboardingTour';

const TABS: { id: EditorTab; label: string; title: string; hint: string; icon: LucideIcon; comingIn?: string }[] = [
    { id: 'box', label: 'Box', title: 'Box setup', hint: 'Style and custom dieline', icon: Package },
    { id: 'basics', label: 'Basics', title: 'Basics', hint: 'Size, thickness and board material', icon: SlidersHorizontal },
    { id: 'uploads', label: 'Uploads', title: 'Uploads', hint: 'Your logos and artwork', icon: Upload },
    { id: 'elements', label: 'Elements', title: 'Elements', hint: 'Shapes to build with', icon: Shapes },
    { id: 'text', label: 'Text', title: 'Text', hint: 'Headings, combos, quick text', icon: Type },
    {
        id: 'inspirations',
        label: 'Ideas',
        title: 'Ideas',
        hint: 'Ready-made looks',
        icon: Lightbulb,
        comingIn: 'Ready-made design ideas arrive after the MVP.',
    },
    {
        id: 'qr',
        label: 'QR',
        title: 'QR & barcodes',
        hint: 'Scannable codes',
        icon: QrCode,
    },
];

/**
 * Dark tool rail plus the panel of the active tool.
 * On desktop (xl+), the panel sits inline; on tablet/narrow screens, it acts as a collapsible
 * slide-over drawer so the 2D canvas keeps maximum workspace.
 */
export default function EditorSidebar({
    panels,
    tour,
}: {
    panels: Partial<Record<EditorTab, ReactNode>>;
    tour?: ReturnType<typeof useOnboardingTour>;
}) {
    const activeTab = useEditorStore((s) => s.activeTab);
    const setActiveTab = useEditorStore((s) => s.setActiveTab);
    const [mobileOpen, setMobileOpen] = useState(false);
    const tab = TABS.find((t) => t.id === activeTab) ?? TABS[0];
    const panel = panels[tab.id];

    const onSelectTab = (id: EditorTab) => {
        if (id === activeTab) {
            setMobileOpen((open) => !open);
        } else {
            setActiveTab(id);
            setMobileOpen(true);
        }
    };

    const navContent = (
        <nav
            className="relative z-30 flex h-full w-[68px] shrink-0 flex-col items-center gap-1.5 overflow-y-auto bg-slate-950 py-3 [scrollbar-width:none] sm:w-[76px] sm:py-4"
            aria-label="Editor tools"
        >
            {TABS.map(({ id, label, icon: Icon }) => {
                const active = activeTab === id;
                return (
                    <button
                        key={id}
                        type="button"
                        onClick={() => onSelectTab(id)}
                        aria-pressed={active}
                        className={cn(
                            'group relative flex w-[56px] flex-col items-center gap-1 rounded-2xl py-2.5 text-[10.5px] font-medium transition focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:outline-none sm:w-[60px]',
                            active ? 'text-white' : 'text-slate-400 hover:text-white',
                        )}
                    >
                        {active && <span className="absolute top-1/2 -left-1.5 h-7 w-1 -translate-y-1/2 rounded-r-full bg-violet-400 sm:-left-2" />}
                        <span
                            className={cn(
                                'flex size-10 items-center justify-center rounded-xl transition',
                                active
                                    ? 'bg-gradient-to-br from-violet-500 to-indigo-600 shadow-lg shadow-violet-900/50'
                                    : 'bg-white/[0.04] group-hover:bg-white/10',
                            )}
                        >
                            <Icon className="size-[19px]" strokeWidth={active ? 2.2 : 1.8} />
                        </span>
                        {label}
                    </button>
                );
            })}
        </nav>
    );

    return (
        <aside className="relative flex h-full shrink-0">
            {tour ? (
                <OnboardingCoachmark stepId="tools" tour={tour} className="flex h-full">
                    {navContent}
                </OnboardingCoachmark>
            ) : (
                navContent
            )}

            {mobileOpen && (
                <div
                    aria-hidden
                    onClick={() => setMobileOpen(false)}
                    className="fixed inset-0 top-16 z-20 bg-slate-950/25 backdrop-blur-[1px] xl:hidden"
                />
            )}

            <div
                className={cn(
                    'fixed inset-y-0 top-16 left-[68px] z-30 flex w-[288px] flex-col border-r border-slate-200/80 bg-white shadow-2xl transition-transform duration-200 ease-out sm:left-[76px] sm:w-[300px] xl:static xl:z-auto xl:translate-x-0 xl:shadow-none',
                    mobileOpen ? 'translate-x-0' : '-translate-x-[120%] xl:translate-x-0',
                )}
            >
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 px-5 pt-4 pb-3.5 sm:pt-5 sm:pb-4">
                    <div>
                        <h2 className="text-[15px] font-bold tracking-tight text-slate-900">{tab.title}</h2>
                        <p className="mt-0.5 text-xs text-slate-500">{tab.hint}</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setMobileOpen(false)}
                        aria-label="Close tools drawer"
                        className="flex size-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:ring-2 focus-visible:ring-violet-500/60 focus-visible:outline-none xl:hidden"
                    >
                        <X className="size-4" />
                    </button>
                </div>
                <div className="flex-1 overflow-y-auto px-5 py-4 [scrollbar-width:thin]">
                    {panel ?? (
                        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-5 py-8 text-center">
                            <span className="flex size-11 items-center justify-center rounded-2xl bg-white text-violet-500 shadow-sm">
                                <tab.icon className="size-5" />
                            </span>
                            <p className="text-xs leading-relaxed text-slate-500">{tab.comingIn}</p>
                        </div>
                    )}
                </div>
            </div>
        </aside>
    );
}
