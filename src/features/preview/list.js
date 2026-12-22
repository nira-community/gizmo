// GitHub owner and repository names are case-insensitive. File paths are not.
export function norm(url) {
  const parsed = new URL(url);
  const segments = parsed.pathname.replace(/\/+$/, '').split('/');
  segments[1] = segments[1].toLowerCase();
  segments[2] = segments[2].toLowerCase().replace(/\.git$/, '');
  return `https://github.com${segments.join('/')}`;
}

export function findLink(text = '') {
  const match = /https:\/\/github\.com\/[\w.-]+\/[\w.-]+(?:\/[\w.\/%-]*)?/i
      .exec(text);
  if (!match) {
    return null;
  }
  const url = new URL(match[0].replace(/[./]+$/, ''));
  const segments = url.pathname.split('/');
  if (segments.length < 3 || !segments[1] || !segments[2]) {
    return null;
  }
  segments[2] = segments[2].replace(/\.git$/i, '');
  if (!segments[2]) {
    return null;
  }
  url.pathname = segments.join('/');
  return url.href;
}


