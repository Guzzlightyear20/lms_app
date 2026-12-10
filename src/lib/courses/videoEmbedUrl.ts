// Returns the iframe URL for a YouTube/Vimeo link, or null for anything else (direct video files).
export function videoEmbedUrl(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www|m)\./, '');
  const path = url.pathname.split('/').filter(Boolean);

  if (host === 'youtu.be' || host === 'youtube.com') {
    const id =
      host === 'youtu.be'
        ? path[0]
        : url.searchParams.get('v') ?? (['shorts', 'embed', 'live'].includes(path[0]) ? path[1] : null);
    return id && /^[\w-]{11}$/.test(id) ? `https://www.youtube.com/embed/${id}` : null;
  }

  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const [id, pathHash] = path[0] === 'video' ? path.slice(1) : path;
    if (!id || !/^\d+$/.test(id)) return null;
    // unlisted videos carry a private hash, without it the player refuses to load
    const hash = url.searchParams.get('h') ?? pathHash;
    return `https://player.vimeo.com/video/${id}${hash && /^\w+$/.test(hash) ? `?h=${hash}` : ''}`;
  }

  return null;
}
