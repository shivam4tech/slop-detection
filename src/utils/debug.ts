/**
 * Temporary debug logging for diagnosing content-script / LinkedIn DOM issues.
 *
 * Flip DEBUG to true only while diagnosing. Keep this module easy to delete.
 */

/** Master switch — set to `false` to silence all `[SlopDetector]` logs. */
export const DEBUG = false;

const PREFIX = '[SlopDetector]';

/**
 * Logs a debug message when DEBUG is enabled.
 *
 * @param args - Console.log arguments
 */
export function debugLog(...args: unknown[]): void {
  if (!DEBUG) {
    return;
  }
  const normalized = args.map((arg) => {
    if (arg !== null && typeof arg === 'object') {
      try {
        return JSON.parse(JSON.stringify(arg)) as unknown;
      } catch {
        return arg;
      }
    }
    return arg;
  });
  console.log(PREFIX, ...normalized);
}

/**
 * Logs a warning when DEBUG is enabled.
 *
 * @param args - Console.warn arguments
 */
export function debugWarn(...args: unknown[]): void {
  if (!DEBUG) {
    return;
  }
  console.warn(PREFIX, ...args);
}

/**
 * Starts a named timing mark when DEBUG is enabled.
 *
 * @param label - Timing label
 * @returns End function that logs elapsed ms
 */
export function debugTime(label: string): () => void {
  if (!DEBUG) {
    return () => undefined;
  }
  const started = performance.now();
  return () => {
    debugLog(`timing:${label}`, `${(performance.now() - started).toFixed(1)}ms`);
  };
}

/**
 * Wraps chrome.runtime.getURL to log every extension URL generation.
 * Used to prove scroll-time work is not calling getURL repeatedly.
 *
 * @returns Restore function that removes the wrapper
 */
export function installGetUrlProbe(): () => void {
  if (!DEBUG || typeof chrome === 'undefined' || !chrome.runtime?.getURL) {
    return () => undefined;
  }

  const original = chrome.runtime.getURL.bind(chrome.runtime);
  chrome.runtime.getURL = ((path: string): string => {
    const url = original(path);
    console.log(PREFIX, 'getURL', {
      path,
      url,
      stack: new Error('getURL stack').stack,
    });
    return url;
  }) as typeof chrome.runtime.getURL;

  return () => {
    chrome.runtime.getURL = original;
  };
}
