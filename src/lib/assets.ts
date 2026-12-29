// Created: 12:34 29-Dec-2026
/** Resolves public asset URLs cleanly for both root (localhost/Render) and subpath (GitHub Pages). */
export function assetUrl(relativeOrAbsolutePath: string): string {
  if (!relativeOrAbsolutePath) return relativeOrAbsolutePath;
  if (/^https?:\/\//i.test(relativeOrAbsolutePath) || relativeOrAbsolutePath.startsWith('data:')) {
    return relativeOrAbsolutePath;
  }
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const clean = relativeOrAbsolutePath.replace(/^\/+/, '');
  return `${normalizedBase}${clean}`;
}
