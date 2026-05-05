/**
 * Local verification that escapeDiscordMarkdown neutralizes the injection
 * vectors documented in the function's own JSDoc.
 *
 * Run from repo root:
 *   npx tsx scripts/repro/verify-discord-escape.ts
 */
import { escapeDiscordMarkdown } from '../../api/src/utils/discordNotify';

interface Case {
  label: string;
  input: string;
  // The escaped output must NOT contain the dangerous marker (verbatim
  // sub-string), guaranteeing the markdown breakout / mention is neutralized.
  forbidden: string[];
  // Optional regex assertion: the escaped output must NOT match this pattern.
  mustNotMatch?: RegExp;
}

const cases: Case[] = [
  {
    label: 'link hijack via closing bracket + new url',
    input: 'Legit](https://evil.example)',
    forbidden: ['](https://evil.example)'],
  },
  {
    label: 'link breakout that ends inside another markdown link',
    input: 'x](javascript:alert(1))',
    forbidden: ['](javascript:'],
  },
  {
    label: 'mass mention via @everyone',
    input: '@everyone',
    // After escaping the `@`, Discord renders \@everyone as literal text and
    // does NOT trigger the mention. Assert the unescaped pattern is gone.
    forbidden: [],
    mustNotMatch: /(?<!\\)@everyone/,
  },
  {
    label: 'mass mention via @here',
    input: 'attacker @here',
    forbidden: [],
    mustNotMatch: /(?<!\\)@here/,
  },
  {
    label: 'spoiler injection',
    input: 'a||spoiler||b',
    forbidden: ['||'],
  },
  {
    label: 'bold/italic/strike injection',
    input: '**bold** _italic_ ~~strike~~',
    forbidden: ['**bold**', '_italic_', '~~strike~~'],
  },
  {
    label: 'autolink via angle brackets',
    input: '<https://evil.example>',
    forbidden: ['<https://evil.example>'],
  },
  {
    label: 'code block injection',
    input: '`code` and ```fenced```',
    forbidden: ['`code`', '```fenced```'],
  },
];

let pass = 0;
let fail = 0;
for (const c of cases) {
  const escaped = escapeDiscordMarkdown(c.input);
  const live = c.forbidden.some((f) => escaped.includes(f)) || (c.mustNotMatch?.test(escaped) ?? false);
  if (!live) {
    console.log(`  \u2713 ${c.label}`);
    console.log(`      in : ${JSON.stringify(c.input)}`);
    console.log(`      out: ${JSON.stringify(escaped)}`);
    pass++;
  } else {
    console.log(`  \u2717 ${c.label} \u2014 still contains a dangerous marker`);
    console.log(`      in : ${JSON.stringify(c.input)}`);
    console.log(`      out: ${JSON.stringify(escaped)}`);
    fail++;
  }
}

// Sanity: backslash itself is escaped so the function isn't a no-op.
const backslashTest = escapeDiscordMarkdown('a\\b');
if (backslashTest === 'a\\\\b') {
  console.log(`  \u2713 raw backslash is escaped (a\\b -> ${JSON.stringify(backslashTest)})`);
  pass++;
} else {
  console.log(`  \u2717 raw backslash is NOT properly escaped: ${JSON.stringify(backslashTest)}`);
  fail++;
}

console.log(`\n${pass}/${pass + fail} checks passed`);
process.exit(fail === 0 ? 0 : 1);
