// Keeps the /archive folder dark. Old pages stay in GitHub but anyone who
// visits /archive/... is sent to the homepage. To bring a page back, move its
// file out of /archive and remove its line from _redirects.
export function onRequest(context) {
  return Response.redirect(new URL('/', context.request.url).toString(), 302);
}
