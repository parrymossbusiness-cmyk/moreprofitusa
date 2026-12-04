// Gate for the AI Recommended Scorecard guide (/scorecard/guide/ and every page under it).
// A visitor gets in only with the access cookie, which the opt-in form on /scorecard/ sets
// after the Google script confirms the name, email and city were saved.
// Optional private preview for Parry: set SCORECARD_PREVIEW_KEY in Cloudflare Pages
// (Settings > Variables), then open /scorecard/guide/?preview=THAT_KEY once on your device.
const COOKIE = 'mpu_sc';
const VALUE = 'ed1';
const LOCKED = '/scorecard/?locked=1#get-the-scorecard';

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);

  const key = env.SCORECARD_PREVIEW_KEY;
  if (key && url.searchParams.get('preview') === key) {
    url.searchParams.delete('preview');
    return new Response(null, { status: 302, headers: {
      'Location': url.pathname + url.search,
      'Set-Cookie': `${COOKIE}=${VALUE}; Path=/; Max-Age=31536000; SameSite=Lax; Secure`,
      'Cache-Control': 'no-store'
    }});
  }

  const cookies = (request.headers.get('Cookie') || '').split(/;\s*/);
  if (!cookies.includes(`${COOKIE}=${VALUE}`)) {
    return new Response(null, { status: 302, headers: {
      'Location': LOCKED, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow'
    }});
  }

  const res = await next();
  const out = new Response(res.body, res);
  out.headers.set('Cache-Control', 'private, no-store');
  out.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  return out;
}
