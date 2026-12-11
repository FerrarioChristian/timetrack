<script lang="ts">
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import TimePicker from '#lib/components/shared/TimePicker.svelte';
	import { focusInputAfterOpen, submitFormOnModEnter } from '#lib/shortcuts/dialog.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		open: boolean;
		title: string;
		description?: string;
		label?: string;
		placeholder?: string;
		submitLabel?: string;
		value: string;
		onSubmit: () => void | Promise<void>;
		onClose: () => void;
	}

	let {
		open,
		title,
		description,
		label,
		placeholder,
		submitLabel,
		value = $bindable(''),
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
				<Label>{label ?? m.picker_time_label()}</Label>
				<TimePicker
					bind:inputRef
					bind:value
					placeholder={placeholder ?? m.picker_time_placeholder()}
					class="w-full"
				/>
			</div>
			<Dialog.Footer>
				<Button type="button" variant="ghost" onclick={onClose}>{m.common_cancel()}</Button>
				<Button type="submit">{submitLabel ?? m.picker_save_time()}</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
