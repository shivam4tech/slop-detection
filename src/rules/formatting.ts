/**
 * Formatting & structure rules — em dashes, bullet spam, rigid templates.
 */

import { createRule } from './createRule';
import type { DetectionRule } from '../types';

/** Formatting and structure detection rules. */
export const formattingRules: DetectionRule[] = [
  createRule({
    id: 'fmt-em-dash-repeat',
    name: 'Repeated em dashes',
    description:
      'LLMs love em dashes (—). Three or more in one post is a strong stylistic tell.',
    weight: 7,
    pattern: '(?:—[^—]*){2,}—',
    category: 'formatting',
    futureNotes: 'Consider counting en-dashes too in V2.',
  }),
  createRule({
    id: 'fmt-bullet-spam',
    name: 'Heavy bullet formatting',
    description: 'Many bullet lines in a short post suggest templated AI structure.',
    weight: 5,
    pattern: '(?:(?:^|\\n)\\s*[-•*]\\s+.+){4,}',
    category: 'formatting',
    flags: 'gim',
  }),
  createRule({
    id: 'fmt-numbered-list-heavy',
    name: 'Heavy numbered list',
    description: 'Long numbered takeaway lists are a default LLM LinkedIn layout.',
    weight: 5,
    pattern: '(?:(?:^|\\n)\\s*\\d+[.)]\\s+.+){4,}',
    category: 'formatting',
    flags: 'gim',
  }),
  createRule({
    id: 'fmt-one-sentence-lines',
    name: 'One-sentence-per-line',
    description:
      'Multiple short standalone lines (LinkedIn "poetry" format) often AI-assisted.',
    weight: 4,
    pattern: '(?:(?:^|\\n)[A-Z][^.!?\\n]{8,60}[.!?]\\s*){5,}',
    category: 'formatting',
    flags: 'gm',
  }),
  createRule({
    id: 'fmt-hashtag-block',
    name: 'Hashtag dump',
    description: 'Trailing wall of hashtags is common in generated SEO-style posts.',
    weight: 4,
    pattern: '(?:#\\w+\\s*){5,}',
    category: 'formatting',
  }),
  createRule({
    id: 'fmt-triple-newline-sections',
    name: 'Overly spaced sections',
    description: 'Excessive blank lines creating fake "slides" inside a post.',
    weight: 3,
    pattern: '(?:\\n\\s*){4,}',
    category: 'formatting',
  }),
  createRule({
    id: 'fmt-all-caps-line',
    name: 'ALL CAPS hook line',
    description: 'Shouting a full line for attention is common in AI engagement posts.',
    weight: 4,
    pattern: '(?:^|\\n)\\s*[A-Z][A-Z\\s]{12,}[A-Z]\\s*(?:\\n|$)',
    category: 'formatting',
    flags: 'gm',
  }),
  createRule({
    id: 'fmt-question-stack',
    name: 'Stacked rhetorical questions',
    description: 'Three+ questions in a row — engagement template favored by models.',
    weight: 5,
    pattern: '(?:\\?[^?]*){3,}\\?',
    category: 'formatting',
  }),
  createRule({
    id: 'fmt-colon-list-intro',
    name: 'Colon then list template',
    description: '"Here are the key points:" followed by a list — textbook LLM structure.',
    weight: 4,
    pattern:
      '(?:here(?:\'s| are)|key (?:points|takeaways|lessons)|consider the following)\\s*:',
    category: 'formatting',
  }),
  createRule({
    id: 'struct-first-second-third',
    name: 'First / Second / Third',
    description: 'Explicit ordinal sectioning is a default LLM essay structure.',
    weight: 6,
    pattern: '\\bFirst,\\b[\\s\\S]{0,200}?\\bSecond,\\b[\\s\\S]{0,200}?\\bThird,\\b',
    category: 'structure',
  }),
  createRule({
    id: 'struct-on-one-hand',
    name: 'On one hand / on the other',
    description: 'Balanced-essay construction rarely used casually by humans on LinkedIn.',
    weight: 5,
    pattern: 'on (?:the )?one hand[\\s\\S]{0,160}?on the other(?: hand)?',
    category: 'structure',
  }),
  createRule({
    id: 'struct-in-three-steps',
    name: 'In X simple steps',
    description: 'How-to template phrasing common in generated advice posts.',
    weight: 5,
    pattern: 'in \\d+ (?:simple |easy )?steps?',
    category: 'structure',
  }),
  createRule({
    id: 'struct-key-takeaway',
    name: 'Key takeaway',
    description: 'Explicit "key takeaway" labeling is a model summary habit.',
    weight: 5,
    pattern: 'key takeaways?',
    category: 'structure',
  }),
  createRule({
    id: 'struct-lets-break-down',
    name: "Let's break it down",
    description: 'Explainer transition used to introduce bullet frameworks.',
    weight: 6,
    pattern: "let'?s break (?:it|this) down",
    category: 'structure',
  }),
  createRule({
    id: 'struct-step-1',
    name: 'Step 1 / Step 2',
    description: 'Literal step labels in a post body — tutorial template from LLMs.',
    weight: 5,
    pattern: 'step\\s*1\\b[\\s\\S]{0,120}?step\\s*2\\b',
    category: 'structure',
  }),
];
