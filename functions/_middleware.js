// Send www.kti.ae to the canonical https://kti.ae (keeps path and query).
export async function onRequest({ request, next }) {
  const url = new URL(request.url);
  if (url.hostname === 'www.kti.ae') {
    url.hostname = 'kti.ae';
    return Response.redirect(url.toString(), 301);
  }
  return next();
}
