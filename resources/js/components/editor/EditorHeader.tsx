import { cn } from '@/lib/utils';
import { useEditorStore } from '@/store/useEditorStore';
import { Box, ChevronRight, Eye, HelpCircle, PanelRight, Redo2, Undo2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { useStore } from 'zustand';
import { OnboardingCoachmark, type useOnboardingTour } from './OnboardingTour';
import SaveControls from './SaveControls';
import ShareDialog from './ShareDialog';

type Props = {
    productName: string;
    defaultName: string;
    autosave: boolean;
    cloudAutosave?: boolean;
    readOnly: boolean;
    onEditCopy: () => void;
    onRestartTour?: () => void;
    inspectorOpen?: boolean;
    onToggleInspector?: () => void;
    tour?: ReturnType<typeof useOnboardingTour>;
    /** Extra actions before Share (e.g. Get quote). */
    actions?: ReactNode;
};

function HeaderIcon({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
    return (
        <button
            type="button"
            title={label}
            aria-label={label}
            onClick={onClick}
            disabled={disabled}
            className="flex size-9 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-violet-500/60 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-30"
        >
            {children}
        </button>
    );
}

/** Top app bar: brand, the design being edited, history and the save / share actions. */
export default function EditorHeader({
    productName,
    defaultName,
    autosave,
    cloudAutosave = false,
    readOnly,
    onEditCopy,
    onRestartTour,
    inspectorOpen,
    onToggleInspector,
    tour,
    actions,
}: Props) {
    const canUndo = useStore(useEditorStore.temporal, (s) => s.pastStates.length > 0);
    const canRedo = useStore(useEditorStore.temporal, (s) => s.futureStates.length > 0);
    const { undo, redo } = useEditorStore.temporal.getState();

    const headerActions = (
        <div className="flex items-center gap-1.5 sm:gap-2">
            <div className={cn('hidden items-center rounded-xl border border-slate-200 p-0.5 sm:flex')}>
                <HeaderIcon label="Undo (Ctrl+Z)" onClick={() => undo()} disabled={!canUndo}>
                    <Undo2 className="size-4" />
                </HeaderIcon>
                <HeaderIcon label="Redo (Ctrl+Y)" onClick={() => redo()} disabled={!canRedo}>
                    <Redo2 className="size-4" />
                </HeaderIcon>
            </div>
            {actions}
            <ShareDialog />
            {onRestartTour && (
                <HeaderIcon label="Quick editor tour" onClick={onRestartTour}>
                    <HelpCircle className="size-4" />
                </HeaderIcon>
            )}
            {onToggleInspector && (
                <button
                    type="button"
                    onClick={onToggleInspector}
                    aria-expanded={inspectorOpen}
                    aria-label="Toggle 3D preview & export panel"
                    className={cn(
                        'flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition focus-visible:ring-2 focus-visible:ring-violet-500/60 focus-visible:outline-none xl:hidden',
                        inspectorOpen
                            ? 'border-violet-500 bg-violet-50 text-violet-700'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                    )}
                >
                    <PanelRight className="size-4" />
                    <span className="hidden md:inline">3D & Export</span>
                </button>
            )}
        </div>
    );

    return (
        <header className="relative z-30 flex h-16 shrink-0 items-center gap-2 border-b border-slate-200/80 bg-white px-2.5 sm:gap-4 sm:px-4">
            <div className="flex shrink-0 items-center gap-2.5 sm:gap-3 sm:pr-2">
                <div className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 via-violet-600 to-indigo-700 text-white shadow-md shadow-violet-500/30">
                    <Box className="size-5" strokeWidth={2.2} />
                </div>
                <div className="hidden leading-tight lg:block">
                    <div className="text-sm font-bold tracking-tight text-slate-900">Dieline Studio</div>
                    <div className="flex items-center gap-1 text-[11px] text-slate-500">
                        Editor <ChevronRight className="size-3" /> <span className="font-medium text-slate-700">{productName}</span>
                    </div>
                </div>
            </div>
            <div className="hidden h-8 w-px bg-slate-200 lg:block" />

            {readOnly ? (
                <div className="flex flex-1 items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-sm text-slate-700">
                        <span className="flex size-7 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                            <Eye className="size-4" />
                        </span>
                        <span className="font-semibold">Shared design</span>
                        <span className="hidden text-slate-400 sm:inline">· view only</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onEditCopy}
                            className="flex h-9 items-center rounded-xl bg-gradient-to-b from-violet-500 to-violet-700 px-3.5 text-sm font-semibold text-white shadow-md shadow-violet-500/30 transition hover:to-violet-600 focus-visible:ring-2 focus-visible:ring-violet-500/60 focus-visible:outline-none sm:px-4"
                        >
                            Edit a copy
                        </button>
                        {onToggleInspector && (
                            <button
                                type="button"
                                onClick={onToggleInspector}
                                aria-expanded={inspectorOpen}
                                aria-label="Toggle 3D preview & export panel"
                                className={cn(
                                    'flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition xl:hidden',
                                    inspectorOpen
                                        ? 'border-violet-500 bg-violet-50 text-violet-700'
                                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                                )}
                            >
                                <PanelRight className="size-4" />
                                <span className="hidden md:inline">3D & Export</span>
                            </button>
                        )}
                    </div>
                </div>
            ) : (
                <SaveControls defaultName={defaultName} autosave={autosave} cloudAutosave={cloudAutosave}>
                    {tour ? (
                        <OnboardingCoachmark stepId="save-export" tour={tour}>
                            {headerActions}
                        </OnboardingCoachmark>
                    ) : (
                        headerActions
                    )}
                </SaveControls>
            )}
        </header>
    );
}
