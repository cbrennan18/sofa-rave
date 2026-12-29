// The only things the app is allowed to load or be granted.

const ALLOWED_SCHEMES = new Set(['app:', 'blob:', 'data:']);

// HTML fullscreen (F and double-click) is itself a permission in Electron.
const ALLOWED_PERMISSIONS = new Set(['display-capture', 'fullscreen']);

export function isAllowedUrl(url, { packaged }) {
  let protocol;
  try {
    ({ protocol } = new URL(url));
  } catch {
    return false;
  }
  // DevTools loads itself over devtools:, only needed while developing.
  return ALLOWED_SCHEMES.has(protocol) || (!packaged && protocol === 'devtools:');
}

export function isAllowedPermission(permission) {
  return ALLOWED_PERMISSIONS.has(permission);
}
