import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isOnboardingDismissed, ONBOARDING_STEPS, ONBOARDING_STORAGE_KEY, setOnboardingDismissed } from './OnboardingTour';
import { clearDraft, DRAFT_KEY, draftHasWork, readDraft, type Draft } from './SaveControls';

describe('Sprint 4 onboarding & autosave helpers', () => {
    let store: Map<string, string>;

    beforeEach(() => {
        store = new Map();
        const storage = {
            getItem: (k: string) => store.get(k) ?? null,
            setItem: (k: string, v: string) => {
                store.set(k, v);
            },
            removeItem: (k: string) => {
                store.delete(k);
            },
            clear: () => {
                store.clear();
            },
        };
        vi.stubGlobal('window', {});
        vi.stubGlobal('localStorage', storage);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('persists onboarding dismissal state in localStorage', () => {
        expect(ONBOARDING_STEPS.length).toBeGreaterThanOrEqual(4);
        expect(isOnboardingDismissed()).toBe(false);

        setOnboardingDismissed(true);
        expect(localStorage.getItem(ONBOARDING_STORAGE_KEY)).toBe('1');
        expect(isOnboardingDismissed()).toBe(true);

        setOnboardingDismissed(false);
        expect(isOnboardingDismissed()).toBe(false);
    });

    it('detects, reads, and clears local draft backups', () => {
        const emptyDraft: Draft = {
            designId: null,
            name: 'Mailer Box design',
            savedAt: '2026-11-30T10:00:00.000Z',
            design: {
                source: {
                    kind: 'parametric',
                    params: { style: 'mailer', length: 220, width: 160, depth: 70, thickness: 1.5, unit: 'mm', construction: 'corrugated' },
                },
                outside: [],
                inside: [],
                faceColors: {},
                material: 'white',
            },
        };
        expect(draftHasWork(emptyDraft)).toBe(false);

        const workDraft: Draft = {
            ...emptyDraft,
            design: {
                ...emptyDraft.design,
                faceColors: { front: '#7c3aed' },
            },
        };
        expect(draftHasWork(workDraft)).toBe(true);

        localStorage.setItem(DRAFT_KEY, JSON.stringify(workDraft));
        expect(readDraft()?.design.faceColors.front).toBe('#7c3aed');

        clearDraft();
        expect(readDraft()).toBeNull();
    });
});
