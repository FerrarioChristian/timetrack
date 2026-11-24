import { redirect } from '@sveltejs/kit';
import { sequence } from '@sveltejs/kit/hooks';
import type { Handle } from '@sveltejs/kit/hooks';
import { getTextDirection } from '#lib/paraglide/runtime.js';
import { paraglideMiddleware } from '#lib/paraglide/server.js';
import {
	deleteSessionCookie,
	SESSION_COOKIE_NAME,
	setSessionCookie,
	validateSessionToken
} from '#lib/server/auth/session.js';

const PUBLIC_PATHS = new Set(['/login', '/register']);

const handleParaglide: Handle = ({ event, resolve }) =>
	paraglideMiddleware(event.request, ({ request, locale }) => {
		return resolve(
			{ ...event, request },
			{
				transformPageChunk: ({ html }) =>
					html
						.replace('%paraglide.lang%', locale)
						.replace('%paraglide.dir%', getTextDirection(locale))
			}
		);
	});

const handleAuth: Handle = async ({ event, resolve }) => {
	const token = event.cookies.get(SESSION_COOKIE_NAME);

	if (token) {
		const { session, user } = await validateSessionToken(token);
		if (session && user) {
			if (session.renewed) {
				setSessionCookie(event.cookies, token, session.expiresAt);
			}
			event.locals.user = user;
			event.locals.sessionId = session.id;
		} else {
			deleteSessionCookie(event.cookies);
			event.locals.user = null;
			event.locals.sessionId = null;
		}
	} else {
		event.locals.user = null;
		event.locals.sessionId = null;
	}

	const pathname = event.url.pathname;
	const isPublic = PUBLIC_PATHS.has(pathname);

	if (!event.locals.user && !isPublic) {
		if (pathname.startsWith('/api/')) {
			return new Response(JSON.stringify({ error: 'Unauthorized' }), {
				status: 401,
				headers: { 'content-type': 'application/json' }
			});
		}
		throw redirect(303, '/login');
	}

	if (event.locals.user && isPublic) {
		throw redirect(303, '/');
	}

	return resolve(event);
};

export const handle: Handle = sequence(handleParaglide, handleAuth);
