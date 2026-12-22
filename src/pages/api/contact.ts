import type { APIRoute } from 'astro';
import { isConfigured, submitContact, OUTCOME_MESSAGES } from '../../lib/contact';

export const prerender = false;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

/** Lets the form tell visitors up front when sending is unavailable. */
export const GET: APIRoute = () => json({ available: isConfigured() });

export const POST: APIRoute = async ({ request }) => {
  const length = Number(request.headers.get('content-length') ?? 0);
  if (length > 20_000) return json({ status: 'rejected', message: 'Your message is too long.' }, 413);

  let body: Record<string, unknown>;
  try {
    const type = request.headers.get('content-type') ?? '';
    body = type.includes('application/json')
      ? await request.json()
      : Object.fromEntries((await request.formData()).entries());
  } catch {
    return json({ status: 'rejected', message: OUTCOME_MESSAGES.rejected }, 400);
  }

  const result = await submitContact(body);
  switch (result.status) {
    case 'sent':
      return json({ status: 'sent' });
    case 'invalid':
      return json({ status: 'invalid', message: OUTCOME_MESSAGES.invalid, errors: result.errors }, 422);
    case 'rejected':
      return json({ status: 'rejected', message: OUTCOME_MESSAGES.rejected }, 400);
    case 'unavailable':
      return json({ status: 'unavailable', message: OUTCOME_MESSAGES.unavailable }, 503);
    default:
      return json({ status: 'failed', message: OUTCOME_MESSAGES.failed }, 502);
  }
};
