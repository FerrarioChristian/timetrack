export type HotkeySpec = string | readonly string[];

interface NavigatorWithUAData extends Navigator {
	userAgentData?: {
		platform?: string;
	};
}

/**
 * SSR-safe detection for Apple platforms (macOS / iOS) to display ⌘ vs Ctrl.
 */
export function isMacPlatform(): boolean {
	if (typeof navigator === 'undefined') return false;
	const nav = navigator as NavigatorWithUAData;
	const platform = nav.userAgentData?.platform ?? navigator.platform ?? navigator.userAgent ?? '';
	return /mac|iphone|ipad|ipod/i.test(platform);
}

function formatSingleToken(token: string, isMac: boolean): string {
	switch (token) {
		case 'Mod':
			return isMac ? '⌘' : 'Ctrl';
		case 'Ctrl':
		case 'Control':
			return isMac ? '⌃' : 'Ctrl';
		case 'Alt':
		case 'Option':
			return isMac ? '⌥' : 'Alt';
		case 'Shift':
			return '⇧';
		case 'Space':
			return 'Space';
		case 'Enter':
			return '↵';
		case 'Escape':
			return 'Esc';
		case 'Backspace':
			return '⌫';
		case 'Delete':
			return 'Del';
		case 'ArrowDown':
			return '↓';
		case 'ArrowUp':
			return '↑';
		case 'ArrowLeft':
			return '←';
		case 'ArrowRight':
			return '→';
		default:
			return token;
	}
}

function splitChordStep(step: string): string[] {
	if (step === '+') return ['+'];
	return step.split('+').filter(Boolean);
}

/**
 * Converts a hotkey string or chord sequence into displayable keycap tokens.
 *
 * Examples:
 * - `'Mod+K'` -> `[['⌘', 'K']]` (macOS) / `[['Ctrl', 'K']]` (Win/Linux)
 * - `['G', 'T']` -> `[['G'], ['T']]`
 * - `'Shift+J'` -> `[['⇧', 'J']]`
 */
export function formatHotkeyTokens(hotkey: HotkeySpec, isMac: boolean): string[][] {
	const steps = Array.isArray(hotkey) ? hotkey : [hotkey];
	return steps.map((step) => splitChordStep(step).map((part) => formatSingleToken(part, isMac)));
}

const COMPACT_SYMBOL_MODIFIERS = new Set(['⌘', '⇧', '⌥', '⌃']);

/**
 * Formats a hotkey for compact inline display inside menus and tooltips.
 *
 * Examples:
 * - `'Mod+K'` -> `'⌘K'` (macOS) / `'Ctrl K'` (Win/Linux)
 * - `['G', 'T']` -> `'G T'`
 * - `'Shift+P'` -> `'⇧P'`
 */
export function formatHotkeyInline(hotkey: HotkeySpec, isMac: boolean): string {
	const tokenSteps = formatHotkeyTokens(hotkey, isMac);
	return tokenSteps
		.map((tokens) => {
			let out = '';
			for (let i = 0; i < tokens.length; i++) {
				const token = tokens[i];
				if (i === 0) {
					out = token;
				} else if (COMPACT_SYMBOL_MODIFIERS.has(tokens[i - 1])) {
					out += token;
				} else {
					out += ` ${token}`;
				}
			}
			return out;
		})
		.join(' ');
}

/**
 * Canonical string key for deduplicating and grouping hotkey specs.
 */
export function normalizeHotkeyKey(hotkey: HotkeySpec): string {
	if (Array.isArray(hotkey)) {
		return hotkey.map((step) => step.trim()).join('>');
	}
	return (hotkey as string).trim();
}
