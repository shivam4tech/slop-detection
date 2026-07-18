/**
 * Browser API compatibility layer.
 *
 * Use this module instead of referencing `chrome` directly.
 * Chrome MV3 provides `chrome`; Firefox MV3 provides both `browser` and `chrome`.
 * Prefer `browser` when available for broader compatibility.
 */

export const browserAPI: typeof chrome =
  (globalThis as Record<string, unknown>).browser as typeof chrome ?? chrome;
