/**
 * Pure duration formatting helpers shared across client and server.
 */

export function formatDuration(totalSeconds: number, options?: { showSeconds?: boolean }): string {
	const safe = Math.max(0, Math.floor(totalSeconds));
	if (safe === 0) return '0m';

	const hours = Math.floor(safe / 3600);
	const minutes = Math.floor((safe % 3600) / 60);
	const seconds = safe % 60;

	const showSeconds = options?.showSeconds ?? hours === 0;
	const parts: string[] = [];

	if (hours > 0) parts.push(`${hours}h`);
	if (minutes > 0) parts.push(`${minutes}m`);
	if (showSeconds && seconds > 0) parts.push(`${seconds}s`);

	return parts.length > 0 ? parts.join(' ') : '<1m';
}

export function formatMinutes(totalMinutes: number): string {
	const safe = Math.max(0, Math.round(totalMinutes));
	if (safe === 0) return '0m';
	const hours = Math.floor(safe / 60);
	const minutes = safe % 60;
	if (hours > 0 && minutes > 0) return `${hours}h ${minutes}m`;
	if (hours > 0) return `${hours}h`;
	return `${minutes}m`;
}

/**
 * Formats seconds as HH:MM:SS without wrapping at 24 hours.
 */
export function formatClock(totalSeconds: number): string {
	const safe = Math.max(0, Math.floor(totalSeconds));
	const hours = Math.floor(safe / 3600);
	const minutes = Math.floor((safe % 3600) / 60);
	const seconds = safe % 60;
	return [
		String(hours).padStart(2, '0'),
		String(minutes).padStart(2, '0'),
		String(seconds).padStart(2, '0')
	].join(':');
}

/**
 * Formats seconds as MM:SS (for Pomodoro / routine timers).
 */
export function formatMinSec(totalSeconds: number): string {
	const safe = Math.max(0, Math.floor(totalSeconds));
	const minutes = Math.floor(safe / 60);
	const seconds = safe % 60;
	return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Formats a signed calibration delta in seconds as human-readable text (e.g. "+3m 05s", "-45s", "0s").
 */
export function formatDeltaSeconds(deltaSeconds: number): string {
	const rounded = Math.round(deltaSeconds);
	if (rounded === 0) return '0s';
	const sign = rounded > 0 ? '+' : '-';
	const abs = Math.abs(rounded);
	const hours = Math.floor(abs / 3600);
	const minutes = Math.floor((abs % 3600) / 60);
	const seconds = abs % 60;

	if (hours > 0) {
		return `${sign}${hours}h ${String(minutes).padStart(2, '0')}m`;
	}
	if (minutes > 0) {
		return `${sign}${minutes}m ${String(seconds).padStart(2, '0')}s`;
	}
	return `${sign}${seconds}s`;
}
