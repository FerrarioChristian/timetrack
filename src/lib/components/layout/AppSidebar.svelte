<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { toggleMode } from 'mode-watcher';
	import Clock from '@lucide/svelte/icons/clock';
	import LayoutDashboard from '@lucide/svelte/icons/layout-dashboard';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import Repeat from '@lucide/svelte/icons/repeat';
	import Target from '@lucide/svelte/icons/target';
	import Tags from '@lucide/svelte/icons/tags';
	import Sun from '@lucide/svelte/icons/sun';
	import Moon from '@lucide/svelte/icons/moon';
	import LogOut from '@lucide/svelte/icons/log-out';
	import * as Sidebar from '#lib/components/ui/sidebar/index.js';
	import { useSidebar } from '#lib/components/ui/sidebar/context.svelte.js';
	import * as m from '#lib/paraglide/messages.js';
	import type { SessionUser } from '#lib/server/auth/session.js';

	interface Props {
		user: SessionUser;
		dueRoutinesCount: number;
	}

	let { user, dueRoutinesCount }: Props = $props();
	const sidebar = useSidebar();

	afterNavigate(() => {
		sidebar.setOpenMobile(false);
	});

	let pathname = $derived(page.url.pathname);

	function isActive(href: string): boolean {
		if (href === '/') return pathname === '/';
		return pathname === href || pathname.startsWith(`${href}/`);
	}

	const overviewItems = $derived([
		{ title: m.nav_dashboard(), href: '/', icon: LayoutDashboard },
		{ title: m.nav_calendar(), href: '/calendar', icon: CalendarDays }
	]);

	const workspaceItems = $derived([
		{ title: m.nav_activities(), href: '/activities', icon: ListChecks },
		{
			title: m.nav_routines(),
			href: '/routines',
			icon: Repeat,
			badge: dueRoutinesCount > 0 ? dueRoutinesCount : undefined
		},
		{ title: m.nav_goals(), href: '/goals', icon: Target },
		{ title: m.nav_categories(), href: '/categories', icon: Tags }
	]);

	const activeButtonClass =
		'data-[active=true]:bg-primary data-[active=true]:text-primary-foreground data-[active=true]:hover:bg-primary/90 data-[active=true]:hover:text-primary-foreground';
</script>

<Sidebar.Root collapsible="icon" variant="sidebar">
	<Sidebar.Header>
		<Sidebar.Menu>
			<Sidebar.MenuItem>
				<Sidebar.MenuButton size="lg" tooltipContent={m.app_name()}>
					{#snippet child({ props })}
						<a href="/" {...props}>
							<div
								class="flex aspect-square size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground"
							>
								<Clock class="size-4" />
							</div>
							<div class="grid flex-1 text-left text-sm leading-tight">
								<span class="truncate font-semibold tracking-tight">{m.app_name()}</span>
								<span class="truncate text-xs text-muted-foreground">{m.app_subtitle()}</span>
							</div>
						</a>
					{/snippet}
				</Sidebar.MenuButton>
			</Sidebar.MenuItem>
		</Sidebar.Menu>
	</Sidebar.Header>

	<Sidebar.Content>
		<Sidebar.Group>
			<Sidebar.GroupLabel>{m.nav_group_overview()}</Sidebar.GroupLabel>
			<Sidebar.GroupContent>
				<Sidebar.Menu>
					{#each overviewItems as item (item.href)}
						{@const Icon = item.icon}
						<Sidebar.MenuItem>
							<Sidebar.MenuButton
								isActive={isActive(item.href)}
								tooltipContent={item.title}
								class={activeButtonClass}
							>
								{#snippet child({ props })}
									<a href={item.href} {...props}>
										<Icon />
										<span>{item.title}</span>
									</a>
								{/snippet}
							</Sidebar.MenuButton>
						</Sidebar.MenuItem>
					{/each}
				</Sidebar.Menu>
			</Sidebar.GroupContent>
		</Sidebar.Group>

		<Sidebar.Group>
			<Sidebar.GroupLabel>{m.nav_group_workspace()}</Sidebar.GroupLabel>
			<Sidebar.GroupContent>
				<Sidebar.Menu>
					{#each workspaceItems as item (item.href)}
						{@const Icon = item.icon}
						<Sidebar.MenuItem>
							<Sidebar.MenuButton
								isActive={isActive(item.href)}
								tooltipContent={item.title}
								class={activeButtonClass}
							>
								{#snippet child({ props })}
									<a href={item.href} {...props}>
										<Icon />
										<span>{item.title}</span>
									</a>
								{/snippet}
							</Sidebar.MenuButton>
							{#if item.badge}
								<Sidebar.MenuBadge
									class={isActive(item.href)
										? 'text-primary-foreground/90'
										: 'bg-muted text-muted-foreground'}
								>
									{item.badge}
								</Sidebar.MenuBadge>
							{/if}
						</Sidebar.MenuItem>
					{/each}
				</Sidebar.Menu>
			</Sidebar.GroupContent>
		</Sidebar.Group>
	</Sidebar.Content>

	<Sidebar.Separator class="mx-0" />

	<Sidebar.Footer>
		<Sidebar.Menu>
			<Sidebar.MenuItem>
				<Sidebar.MenuButton onclick={toggleMode} tooltipContent={m.common_theme_toggle()}>
					<span class="relative inline-flex size-4 shrink-0 items-center justify-center">
						<Sun class="size-4 scale-100 rotate-0 transition-all dark:scale-0 dark:-rotate-90" />
						<Moon
							class="absolute size-4 scale-0 rotate-90 transition-all dark:scale-100 dark:rotate-0"
						/>
					</span>
					<span>{m.common_theme_toggle()}</span>
				</Sidebar.MenuButton>
			</Sidebar.MenuItem>

			<Sidebar.MenuItem>
				<form method="POST" action="/logout" class="w-full">
					<Sidebar.MenuButton
						tooltipContent={`${m.nav_logout()} (${user.username})`}
						class="text-muted-foreground hover:text-foreground"
					>
						{#snippet child({ props })}
							<button type="submit" {...props}>
								<LogOut />
								<span class="flex-1 truncate">{m.nav_logout()}</span>
								<span class="truncate font-mono text-[11px] opacity-65">@{user.username}</span>
							</button>
						{/snippet}
					</Sidebar.MenuButton>
				</form>
			</Sidebar.MenuItem>
		</Sidebar.Menu>
	</Sidebar.Footer>

	<Sidebar.Rail />
</Sidebar.Root>
