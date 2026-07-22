/**
 * Platform adapter contract.
 *
 * Every platform (LinkedIn, Reddit, X/Twitter, Medium, etc.) must implement
 * this interface so the content script, observer, and scanner can remain
 * platform-independent.
 *
 * The detector engine (core/) and rules (rules/) never import adapters.
 * They operate on extracted text only.
 */
export interface PlatformAdapter {
  /** Human-readable platform name (e.g. "linkedin", "reddit"). */
  platformName: string;

  /**
   * Finds post container elements that have not yet been scanned.
   * Implementations should return each post container at most once.
   *
   * @param root - Root element to search within
   * @returns Unscanned post elements
   */
  findUnscannedPosts(root?: ParentNode): Element[];

  /**
   * Extracts readable text content from a post element.
   *
   * @param post - Post container element
   * @returns Extracted text (may be empty)
   */
  extractPostText(post: Element): string;

  /**
   * Generates a stable identifier for a post element within the current
   * page session. Used for deduplication and UI element association.
   *
   * @param post - Post container element
   * @returns Post identifier string
   */
  getPostId(post: Element): string;

  /**
   * Marks a post as scanned to avoid re-processing.
   *
   * @param post - Post element
   * @param postId - Stable identifier
   */
  markScanned(post: Element, postId: string): void;

  /**
   * Clears all scan markers and removes injected UI elements from posts.
   *
   * @param root - Root element to clear within
   */
  clearScanMarkers(root?: ParentNode): void;

  /**
   * Returns DOM elements that should be watched for new content.
   * The observer attaches to these roots.
   *
   * @returns Feed root elements
   */
  findFeedRoots(): Element[];
}
