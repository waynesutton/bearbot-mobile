// Markdown and other deployments must never receive this pairing's token.
export function pairedImage(url: string, deployment: string): boolean {
  if (!/^https:\/\/[a-z0-9-]+\.convex\.cloud\/?$/.test(deployment)) return false;
  const site = deployment.replace(/\.cloud\/?$/, '.site');
  return url.startsWith(site + '/') && /^\/private\/image\/(?:shareImages|replyImages|heldPictures)\/[a-zA-Z0-9_-]+$/.test(url.slice(site.length));
}
