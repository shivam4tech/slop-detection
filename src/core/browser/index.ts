/**
 * Browser API compatibility layer.
 *
 * Use this module instead of referencing `chrome` directly.
 * Chrome MV3 provides `chrome`; Firefox MV3 provides both `browser` and `chrome`.
 * Prefer `browser` when available for broader compatibility.
 */

const _chrome = typeof chrome !== 'undefined' ? chrome : undefined;

export const browserAPI: typeof chrome =
  (globalThis as Record<string, unknown>).browser as typeof chrome ?? _chrome;
