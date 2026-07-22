/**
 * LinkedIn platform adapter.
 *
 * Implements the PlatformAdapter interface for linkedin.com.
 * All DOM selectors and extraction logic are isolated here.
 *
 * To add a new platform, create a similar adapter file that conforms
 * to PlatformAdapter, then wire it into a platform-specific content
 * script entry point.
 */

import type { PlatformAdapter } from '../../types';
import {
  findUnscannedPosts,
  extractPostText,
  getPostId,
  markScanned,
  clearScanMarkers,
  findFeedRoots,
} from './dom';

export const linkedinAdapter: PlatformAdapter = {
  platformName: 'linkedin',
  findUnscannedPosts,
  extractPostText,
  getPostId,
  markScanned,
  clearScanMarkers,
  findFeedRoots,
};
