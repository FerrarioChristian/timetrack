<script lang="ts">
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { focusInputAfterOpen, submitFormOnModEnter } from '#lib/shortcuts/dialog.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		open: boolean;
		title: string;
		description?: string;
		label?: string;
		submitLabel?: string;
		inputId?: string;
		min?: number;
		max?: number;
		value: number;
		onSubmit: () => void | Promise<void>;
		onClose: () => void;
	}

	let {
		open,
		title,
		description,
		label,
		submitLabel,
		inputId = 'duration-prompt-input',
		min = 1,
		max = 720,
		value = $bindable(30),
		onSubmit,
		onClose
	}: Props = $props();

	let inputRef = $state<HTMLInputElement | null>(null);
	let formEl = $state<HTMLFormElement | undefined>(undefined);
</script>

<Dialog.Root
	{open}
	onOpenChange={(isOpen) => {
		if (!isOpen) onClose();
	}}
>
	<Dialog.Content
		onOpenAutoFocus={(e) => {
			e.preventDefault();
			focusInputAfterOpen(() => inputRef, true);
		}}
		onkeydown={(e) => submitFormOnModEnter(e, formEl)}
		class="sm:max-w-md"
	>
		<Dialog.Header>
			<Dialog.Title>{title}</Dialog.Title>
			{#if description}
				<Dialog.Description>{description}</Dialog.Description>
			{/if}
		</Dialog.Header>
		<form
			bind:this={formEl}
			onsubmit={(e) => {
				e.preventDefault();
				void onSubmit();
			}}
			class="space-y-4"
		>
			<div class="space-y-2 py-1">
				<Label for={inputId}>{label ?? m.picker_duration_label()}</Label>
				<Input bind:ref={inputRef} id={inputId} type="number" {min} {max} bind:value />
			</div>
			<Dialog.Footer>
				<Button type="button" variant="ghost" onclick={onClose}>{m.common_cancel()}</Button>
				<Button type="submit">{submitLabel ?? m.picker_save_duration()}</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
