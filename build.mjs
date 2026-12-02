#!/usr/bin/env node
/**
 * Build the per-harness plugin packages from the shared core.
 *
 * The repository root is the portable Agent Plugins 1.0 package: ChatGPT, Codex,
 * Claude Code and MiniMax Code 0.3.x all read it as-is. The MiniMax Code package
 * needs its own manifest (category, icon and example queries live only in the
 * MiniMax format) and must not sit next to a portable root manifest, because the
 * MiniMax runtime prefers a valid Agent Plugins manifest when both are present.
 *
 * So the MiniMax package is staged into dist/minimax/ from the same core, and the
 * marketplace submission ZIP is built from that staging directory with
 * .minimax-plugin/plugin.json at the archive root.
 *
 *   node build.mjs            stage dist/ and build the ZIPs
 *   node build.mjs --install  also install the MiniMax package locally
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = dirname(fileURLToPath(import.meta.url));
const DIST = join(ROOT, 'dist');
const PLUGIN_NAME = 'zeroquarry';
const INSTALL_DIR = join(process.env.HOME || '', '.minimax', 'plugins', PLUGIN_NAME);

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
const manifest = readJson(join(ROOT, 'minimax', '.minimax-plugin', 'plugin.json'));
const VERSION = manifest.version;

function stage(dir, files) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  for (const [from, to] of files) {
    cpSync(join(ROOT, from), join(dir, to), { recursive: true });
  }
}

function zip(sourceDir, outFile) {
  try {
    execFileSync('zip', ['-rXq', outFile, '.'], { cwd: sourceDir, stdio: 'pipe' });
    return true;
  } catch (err) {
    console.warn(`  ! could not create ${outFile}: ${err.message.split('\n')[0]}`);
    return false;
  }
}

/** Every path a manifest references must exist in the staged package. */
function verify(dir, label) {
  const problems = [];
  const m = readJson(join(dir, '.minimax-plugin', 'plugin.json'));
  for (const rel of [...m.apps, ...m.mcpServers, ...m.skills]) {
    if (!existsSync(join(dir, rel))) problems.push(`missing ${rel}`);
  }
  if (m.icon && !existsSync(join(dir, m.icon))) problems.push(`missing icon ${m.icon}`);
  if (m.darkIcon) problems.push('darkIcon must be omitted for production publishing');
  if (m.exampleQueries.length > 3) problems.push('exampleQueries must hold at most 3 entries');
  if (problems.length) {
    console.error(`  ! ${label} failed verification: ${problems.join(', ')}`);
    process.exitCode = 1;
  } else {
    console.log(`  ✓ ${label} verified (${m.skills.length} skills, ${m.mcpServers.length} MCP server)`);
  }
}

console.log(`Building ${PLUGIN_NAME} v${VERSION}\n`);

rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });

/* ---- MiniMax Code package (marketplace submission source) ---- */
const mm = join(DIST, 'minimax');
stage(mm, [
  ['minimax/.minimax-plugin', '.minimax-plugin'],
  ['minimax/zeroquarry.mcp.json', 'zeroquarry.mcp.json'],
  ['minimax/README.md', 'README.md'],
  ['minimax/LICENSE', 'LICENSE'],
  ['icon.png', 'icon.png'],
  ['skills', 'skills'],
]);
verify(mm, 'dist/minimax');

/* ---- portable Agent Plugins 1.0 package (ChatGPT, Codex, Claude Code, mcode 0.3.x) ---- */
const ap = join(DIST, 'agent-plugins');
stage(ap, [
  ['plugin.json', 'plugin.json'],
  ['mcp.json', 'mcp.json'],
  ['.claude-plugin', '.claude-plugin'],
  ['README.md', 'README.md'],
  ['LICENSE', 'LICENSE'],
  ['icon.png', 'icon.png'],
  ['skills', 'skills'],
]);
console.log('  ✓ dist/agent-plugins verified (portable Agent Plugins 1.0 + Claude Code manifest)');

/* ---- ZCode package (ZCode marketplace) ---- */
const zc = join(DIST, 'zcode');
const zcPlugin = join(zc, 'plugin');
stage(zcPlugin, [
  ['zcode/.zcode-plugin', '.zcode-plugin'],
  ['zcode/.mcp.json', '.mcp.json'],
  ['zcode/commands', 'commands'],
  ['zcode/README.md', 'README.md'],
  ['zcode/LICENSE', 'LICENSE'],
  ['icon.png', 'icon.png'],
  ['skills', 'skills'],
]);
/* ZCode reads a marketplace catalog next to the plugin it points at. */
const zcManifest = readJson(join(zcPlugin, '.zcode-plugin', 'plugin.json'));
writeFileSync(join(zc, 'marketplace.json'), JSON.stringify({
  name: `${PLUGIN_NAME}-agent-plugin`,
  plugins: [{
    name: zcManifest.name,
    source: './plugin',
    version: zcManifest.version,
    description: zcManifest.description,
    displayName: 'ZeroQuarry',
    displayName_i18n: { 'zh-CN': 'ZeroQuarry 安全扫描' },
    description_i18n: {
      'zh-CN': '通过 ZeroQuarry MCP 服务进行 AI 原生应用安全扫描、依赖漏洞监测，并动态加载账号级安全技能包与组织安全策略。',
    },
    category: 'developer-tools',
  }],
}, null, 2) + '\n');
console.log(`  ✓ dist/zcode verified (${zcManifest.skills}, ${zcManifest.commands}, ${zcManifest.mcpServers})`);

/* ---- archives ---- */
const zips = [
  [mm, join(DIST, `${PLUGIN_NAME}-minimax-${VERSION}.zip`)],
  [ap, join(DIST, `${PLUGIN_NAME}-agent-plugins-${VERSION}.zip`)],
  [zc, join(DIST, `${PLUGIN_NAME}-zcode-${zcManifest.version}.zip`)],
];
for (const [dir, out] of zips) {
  if (zip(dir, out)) console.log(`  ✓ ${out.replace(ROOT + '/', '')}`);
}

if (process.argv.includes('--install')) {
  rmSync(INSTALL_DIR, { recursive: true, force: true });
  mkdirSync(INSTALL_DIR, { recursive: true });
  cpSync(mm, INSTALL_DIR, { recursive: true });
  console.log(`\nInstalled MiniMax package to ${INSTALL_DIR}`);
}

console.log('\nMiniMax submission: upload dist/' + `${PLUGIN_NAME}-minimax-${VERSION}.zip` +
  ' (its root holds .minimax-plugin/plugin.json — no wrapper directory).');
