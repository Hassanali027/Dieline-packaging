import { pollCustomBoxReady, uploadCustomBox } from '@/lib/api';
import { defaultMockupQuad } from '@/lib/three/perspective';
import { useEditorStore } from '@/store/useEditorStore';

/**
 * Uploads a `.glb` 3D model to `/api/custom-boxes`, waits for `ValidateGlbModel`
 * (UV map + glTF validation), and switches the editor source to `uploaded-model`.
 */
export async function uploadAndActivateGlb(file: File): Promise<void> {
    const { data } = await uploadCustomBox(file);
    const ready = data.status === 'pending' ? await pollCustomBoxReady(data.id) : data;
    if (ready.status !== 'ready' && ready.status !== 'approved') {
        throw new Error(ready.error || '3D model validation failed (UV map required).');
    }
    if (!ready.file_url) throw new Error('Uploaded model URL is missing.');
    const store = useEditorStore.getState();
    store.setLineTaggingMode(false);
    store.setSource({ kind: 'uploaded-model', glbUrl: ready.file_url, uvLayout: [] });
}

/**
 * Uploads a box photo (`.jpg`/`.png`) to `/api/custom-boxes` and switches the
 * editor source to `photo-mockup` with a default 4-corner perspective quad.
 */
export async function uploadAndActivatePhotoMockup(file: File): Promise<void> {
    const { data } = await uploadCustomBox(file);
    if (!data.file_url) throw new Error('Uploaded photo URL is missing.');
    const store = useEditorStore.getState();
    store.setLineTaggingMode(false);
    store.setSource({ kind: 'photo-mockup', photoUrl: data.file_url, quad: defaultMockupQuad() });
}
