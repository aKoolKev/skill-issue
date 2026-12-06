import { createToaster } from '@skeletonlabs/skeleton-svelte';

// Popup messages, drawn by the Toast.Group in src/routes/+layout.svelte. Top
// right, so they never cover the phone's bottom nav or Back to top.
export const toaster = createToaster({ placement: 'top-end', duration: 6000 });
