import { invalidateAll } from '$app/navigation';
import { toast } from 'svelte-sonner';

/**
 * Displays a shadcn Sonner toast with a 1-click Undo action button.
 */
export function toastWithUndo(
	message: string,
	onUndo: () => Promise<boolean | void>,
	opts?: { description?: string; undoSuccessMessage?: string }
) {
	toast(message, {
		description: opts?.description,
		action: {
			label: 'Undo',
			onClick: async () => {
				try {
					const ok = await onUndo();
					if (ok !== false) {
						await invalidateAll();
						if (opts?.undoSuccessMessage) {
							toast(opts.undoSuccessMessage);
						}
					} else {
						toast.error('Could not undo action');
					}
				} catch {
					toast.error('Could not undo action');
				}
			}
		}
	});
}

export async function postJson(url: string, body?: unknown): Promise<boolean> {
	const res = await fetch(url, {
		method: 'POST',
		...(body !== undefined
			? {
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify(body)
				}
			: {})
	});
	return res.ok;
}
