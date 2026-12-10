<script lang="ts">
	import { enhance } from '$app/forms';
	import { setMode, resetMode, userPrefersMode } from 'mode-watcher';
	import { toast } from 'svelte-sonner';
	import Sun from '@lucide/svelte/icons/sun';
	import Moon from '@lucide/svelte/icons/moon';
	import Monitor from '@lucide/svelte/icons/monitor';
	import Keyboard from '@lucide/svelte/icons/keyboard';
	import KeyRound from '@lucide/svelte/icons/key-round';
	import Copy from '@lucide/svelte/icons/copy';
	import Check from '@lucide/svelte/icons/check';
	import LogOut from '@lucide/svelte/icons/log-out';
	import ShieldCheck from '@lucide/svelte/icons/shield-check';
	import User from '@lucide/svelte/icons/user';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import ShortcutHint from '#lib/components/shared/ShortcutHint.svelte';
	import { commandRegistry } from '#lib/stores/commands.svelte.js';
	import * as m from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let activeTab = $state('general');
	let tokenName = $state('');
	let selectedScopes = $state<string[]>(['read']);
	let expiresInDays = $state('0');
	let copiedToken = $state(false);
	let copiedConfig = $state(false);

	const SCOPE_DESCRIPTIONS: Record<string, { label: string; desc: string }> = {
		read: {
			label: 'read',
			desc: 'Read today agenda, tomorrow plan, backlog, activities, and MCP resources.'
		},
		timer: {
			label: 'timer',
			desc: 'Start and stop live timers for activities, plan items, and routines.'
		},
		plan: {
			label: 'plan',
			desc: 'Create tomorrow plan items and reschedule existing blocks or todos.'
		}
	};

	const createdToken = $derived(
		form && 'createdToken' in form && form.createdToken ? form.createdToken : null
	);

	$effect(() => {
		if (form && 'action' in form) {
			activeTab = 'tokens';
			if ('error' in form && form.error) {
				toast.error(form.error);
			} else if (form.action === 'createToken' && createdToken) {
				toast.success(`Token "${createdToken.name}" created`);
				tokenName = '';
			} else if (form.action === 'revokeToken') {
				toast.success('Token revoked');
			}
		}
	});

	function toggleScope(scope: string) {
		if (selectedScopes.includes(scope)) {
			selectedScopes = selectedScopes.filter((s) => s !== scope);
		} else {
			selectedScopes = [...selectedScopes, scope];
		}
	}

	async function copyText(text: string, which: 'token' | 'config') {
		try {
			await navigator.clipboard.writeText(text);
			if (which === 'token') {
				copiedToken = true;
				setTimeout(() => (copiedToken = false), 2000);
			} else {
				copiedConfig = true;
				setTimeout(() => (copiedConfig = false), 2000);
			}
			toast.success('Copied to clipboard');
		} catch {
			toast.error('Failed to copy');
		}
	}

	function formatDate(iso: string | null): string {
		if (!iso) return 'Never';
		return new Date(iso).toLocaleDateString(undefined, {
			year: 'numeric',
			month: 'short',
			day: 'numeric'
		});
	}

	const mcpConfigSnippet = $derived(
		createdToken
			? JSON.stringify(
					{
						mcpServers: {
							timetrack: {
								command: 'bun',
								args: ['/path/to/timetrack/mcp/server.ts'],
								env: {
									TIMETRACK_TOKEN: createdToken.token
								}
							}
						}
					},
					null,
					2
				)
			: ''
	);
</script>

<svelte:head>
	<title>{m.nav_settings()} · Diem</title>
</svelte:head>

<div class="mx-auto max-w-4xl space-y-6">
	<div>
		<h1 class="text-2xl font-semibold tracking-tight">{m.nav_settings()}</h1>
		<p class="mt-1 text-sm text-muted-foreground">
			Manage appearance, keyboard shortcuts, MCP Personal Access Tokens, and your account.
		</p>
	</div>

	<Tabs.Root bind:value={activeTab} class="space-y-6">
		<Tabs.List>
			<Tabs.Trigger value="general">General</Tabs.Trigger>
			<Tabs.Trigger value="tokens">API &amp; MCP Tokens</Tabs.Trigger>
			<Tabs.Trigger value="account">Account</Tabs.Trigger>
		</Tabs.List>

		<!-- GENERAL TAB -->
		<Tabs.Content value="general" class="space-y-4">
			<Card.Root>
				<Card.Header>
					<Card.Title>Appearance</Card.Title>
					<Card.Description>Choose how Diem looks on your device.</Card.Description>
				</Card.Header>
				<Card.Content>
					<div class="flex flex-wrap gap-2">
						<Button
							variant={userPrefersMode.current === 'light' ? 'default' : 'outline'}
							onclick={() => setMode('light')}
						>
							<Sun class="mr-2 size-4" />
							Light
						</Button>
						<Button
							variant={userPrefersMode.current === 'dark' ? 'default' : 'outline'}
							onclick={() => setMode('dark')}
						>
							<Moon class="mr-2 size-4" />
							Dark
						</Button>
						<Button
							variant={userPrefersMode.current === 'system' ? 'default' : 'outline'}
							onclick={() => resetMode()}
						>
							<Monitor class="mr-2 size-4" />
							System
						</Button>
					</div>
				</Card.Content>
			</Card.Root>

			<Card.Root>
				<Card.Header>
					<Card.Title>Keyboard Shortcuts</Card.Title>
					<Card.Description>
						Navigate pages, start timers, and open the command palette without leaving the keyboard.
					</Card.Description>
				</Card.Header>
				<Card.Content>
					<Button variant="outline" onclick={() => commandRegistry.openCheatsheet()}>
						<Keyboard class="mr-2 size-4" />
						<span>{m.shortcut_general_cheatsheet()}</span>
						<ShortcutHint id="general.cheatsheet" variant="menu" class="ml-2" />
					</Button>
				</Card.Content>
			</Card.Root>
		</Tabs.Content>

		<!-- API & MCP TOKENS TAB -->
		<Tabs.Content value="tokens" class="space-y-4">
			{#if createdToken}
				<Alert.Root class="border-primary/40 bg-primary/5">
					<ShieldCheck class="size-4" />
					<Alert.Title>Copy your new token now — it won’t be shown again</Alert.Title>
					<Alert.Description class="mt-2 space-y-3">
						<div class="flex items-center gap-2">
							<code
								class="flex-1 overflow-x-auto rounded border bg-background px-3 py-2 font-mono text-xs"
							>
								{createdToken.token}
							</code>
							<Button
								size="sm"
								variant="outline"
								onclick={() => copyText(createdToken.token, 'token')}
							>
								{#if copiedToken}
									<Check class="mr-1.5 size-3.5" />
									Copied
								{:else}
									<Copy class="mr-1.5 size-3.5" />
									Copy
								{/if}
							</Button>
						</div>

						<div class="space-y-1.5">
							<div class="flex items-center justify-between">
								<span class="text-xs font-medium text-muted-foreground">
									MCP host config snippet (`mcp_config.json`)
								</span>
								<Button
									size="sm"
									variant="ghost"
									class="h-7 text-xs"
									onclick={() => copyText(mcpConfigSnippet, 'config')}
								>
									{#if copiedConfig}
										<Check class="mr-1 size-3" />
										Copied
									{:else}
										<Copy class="mr-1 size-3" />
										Copy JSON
									{/if}
								</Button>
							</div>
							<pre
								class="overflow-x-auto rounded border bg-background p-3 font-mono text-xs">{mcpConfigSnippet}</pre>
						</div>
					</Alert.Description>
				</Alert.Root>
			{/if}

			<Card.Root>
				<Card.Header>
					<Card.Title class="flex items-center gap-2">
						<KeyRound class="size-4" />
						Create Personal Access Token
					</Card.Title>
					<Card.Description>
						Generate scoped tokens for MCP clients (Antigravity, Claude Desktop, Cursor) tied to
						<span class="font-mono">@{data.user.username}</span>.
					</Card.Description>
				</Card.Header>
				<Card.Content>
					<form method="POST" action="?/createToken" use:enhance class="space-y-4">
						<div class="grid gap-4 sm:grid-cols-2">
							<div class="space-y-1.5">
								<Label for="token-name">Token name</Label>
								<Input
									id="token-name"
									name="name"
									bind:value={tokenName}
									placeholder="e.g. Antigravity MCP"
									required
									maxlength={80}
								/>
							</div>

							<div class="space-y-1.5">
								<Label for="token-expiry">Expiration</Label>
								<select
									id="token-expiry"
									name="expiresInDays"
									bind:value={expiresInDays}
									class="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs ring-offset-background focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
								>
									<option value="0">No expiration</option>
									<option value="30">30 days</option>
									<option value="90">90 days</option>
									<option value="365">1 year</option>
								</select>
							</div>
						</div>

						<div class="space-y-2">
							<Label>Scopes</Label>
							<div class="grid gap-2 sm:grid-cols-3">
								{#each Object.entries(SCOPE_DESCRIPTIONS) as [scope, info] (scope)}
									{@const checked = selectedScopes.includes(scope)}
									<label
										class="flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 transition-colors hover:bg-accent/50"
									>
										<input
											type="checkbox"
											name="scopes"
											value={scope}
											{checked}
											onchange={() => toggleScope(scope)}
											class="mt-0.5 size-4 rounded accent-primary"
										/>
										<div class="space-y-0.5">
											<div class="font-mono text-xs font-semibold">{info.label}</div>
											<p class="text-xs leading-snug text-muted-foreground">{info.desc}</p>
										</div>
									</label>
								{/each}
							</div>
						</div>

						<div class="flex justify-end">
							<Button type="submit" disabled={selectedScopes.length === 0 || !tokenName.trim()}>
								Generate token
							</Button>
						</div>
					</form>
				</Card.Content>
			</Card.Root>

			<Card.Root>
				<Card.Header>
					<Card.Title>Your Tokens</Card.Title>
					<Card.Description>
						Only token prefixes are stored visibly; raw secrets are hashed with SHA-256.
					</Card.Description>
				</Card.Header>
				<Card.Content>
					{#if data.tokens.length === 0}
						<p class="py-4 text-center text-sm text-muted-foreground">
							No Personal Access Tokens yet.
						</p>
					{:else}
						<div class="divide-y">
							{#each data.tokens as tok (tok.id)}
								{@const isRevoked = tok.revokedAt !== null}
								{@const isExpired =
									tok.expiresAt !== null && new Date(tok.expiresAt).getTime() <= Date.now()}
								<div class="flex flex-wrap items-center justify-between gap-3 py-3">
									<div class="min-w-0 space-y-1">
										<div class="flex flex-wrap items-center gap-2">
											<span class="text-sm font-medium">{tok.name}</span>
											<code class="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
												{tok.tokenPrefix}…
											</code>
											{#if isRevoked}
												<Badge variant="destructive">Revoked</Badge>
											{:else if isExpired}
												<Badge variant="secondary">Expired</Badge>
											{:else}
												<Badge variant="outline">Active</Badge>
											{/if}
										</div>
										<div class="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
											<span>Scopes:</span>
											{#each tok.scopes as s (s)}
												<Badge variant="secondary" class="font-mono text-[11px]">{s}</Badge>
											{/each}
											<span>· Created {formatDate(tok.createdAt)}</span>
											<span>· Last used {formatDate(tok.lastUsedAt)}</span>
											{#if tok.expiresAt}
												<span>· Expires {formatDate(tok.expiresAt)}</span>
											{/if}
										</div>
									</div>

									{#if !isRevoked}
										<form method="POST" action="?/revokeToken" use:enhance>
											<input type="hidden" name="tokenId" value={tok.id} />
											<Button type="submit" size="sm" variant="destructive">Revoke</Button>
										</form>
									{/if}
								</div>
							{/each}
						</div>
					{/if}
				</Card.Content>
			</Card.Root>
		</Tabs.Content>

		<!-- ACCOUNT TAB -->
		<Tabs.Content value="account" class="space-y-4">
			<Card.Root>
				<Card.Header>
					<Card.Title class="flex items-center gap-2">
						<User class="size-4" />
						Account
					</Card.Title>
					<Card.Description>Signed-in profile details and session control.</Card.Description>
				</Card.Header>
				<Card.Content class="space-y-4">
					<div class="grid gap-3 text-sm sm:grid-cols-2">
						<div>
							<div class="text-xs text-muted-foreground">Username</div>
							<div class="font-mono font-medium">@{data.user.username}</div>
						</div>
						<div>
							<div class="text-xs text-muted-foreground">Timezone</div>
							<div class="font-mono font-medium">{data.user.timezone}</div>
						</div>
					</div>

					<Separator />

					<form method="POST" action="/logout">
						<Button type="submit" variant="destructive">
							<LogOut class="mr-2 size-4" />
							{m.nav_logout()}
						</Button>
					</form>
				</Card.Content>
			</Card.Root>
		</Tabs.Content>
	</Tabs.Root>
</div>
