const PORT = 9525;

/** Addresses inside the hotel: this computer, private networks and names without a public domain. */
function isLocal(host) {
  return (
    host === 'localhost' || host === '[::1]' || !host.includes('.') || /\.(local|lan|home|internal)$/.test(host) ||
    /^(127|10)\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\.|^169\.254\./.test(host)
  );
}

/**
 * Turns what a person types into the origin of a server. Without a scheme, a local address gets http and the usual
 * port, and anything on the internet gets https. Returns null when it is not an address.
 */
function toOrigin(typed) {
  const text = typed.trim();
  if (!text) return null;
  const scheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(text);
  let url;
  try {
    url = new URL(scheme ? text : `http://${text}`);
  } catch {
    return null;
  }
  if (!['http:', 'https:'].includes(url.protocol) || !url.hostname || url.username) return null;
  if (!scheme) {
    const port = /:(\d+)(\/|$)/.exec(text)?.[1];
    if (isLocal(url.hostname)) url = new URL(`http://${url.hostname}:${port ?? PORT}`);
    else url = new URL(`https://${url.hostname}${port ? `:${port}` : ''}`);
  }
  return url.origin;
}

/** A password sent over plain http across the internet can be read on the way. */
const isExposed = (origin) => origin.startsWith('http:') && !isLocal(new URL(origin).hostname);

module.exports = { toOrigin, isExposed };
