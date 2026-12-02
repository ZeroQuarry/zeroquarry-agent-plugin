#!/usr/bin/env node
/**
 * Build the per-harness plugin packages from the shared core.
 *
 * The repository root is directly installable by ChatGPT/Codex (plugin.json +
 * .agents/plugins/marketplace.json), Claude Code (.claude-plugin/), and ZCode
 * (.zcode-plugin/plugin.json + .claude-plugin/marketplace.json).
 *
 * The MiniMax Code package needs its own manifest (category, icon and example
 * queries live only in the MiniMax format) and must not sit next to a portable
 * root manifest, because the MiniMax runtime prefers a valid Agent Plugins
 * manifest when both are present.
 *
 * This script stages standalone packages into dist/ for submission/release
 * archives and verifies each harness package:
 *
 *   node build.mjs            stage dist/ and build the ZIPs
 *   node build.mjs --install  also install the MiniMax package locally
 */
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = dirname(fileURLToPath(import.meta.url));
const DIST = join(ROOT, 'dist');
const PLUGIN_NAME = 'zeroquarry';
const INSTALL_DIR = join(process.env.HOME || '', '.minimax', 'plugins', PLUGIN_NAME);
const HOSTED_ICON_URL = 'https://raw.githubusercontent.com/ZeroQuarry/zeroquarry-agent-plugin/main/assets/icon.png';

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
const mmSourceManifest = readJson(join(ROOT, 'minimax', '.minimax-plugin', 'plugin.json'));
const zcRootManifest = readJson(join(ROOT, '.zcode-plugin', 'plugin.json'));
const VERSION = mmSourceManifest.version;

function stage(dir, files) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  for (const [from, to] of files) {
    cpSync(join(ROOT, from), join(dir, to), { recursive: true });
  }
}

function zip(sourceDir, outFile, target = '.') {
  try {
    execFileSync('zip', ['-rXq', outFile, target], { cwd: sourceDir, stdio: 'pipe' });
    return true;
  } catch (err) {
    console.warn(`  ! could not create ${outFile}: ${err.message.split('\n')[0]}`);
    return false;
  }
}

function sha256File(filePath) {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

function isOutside(root, candidate) {
  const rel = relative(root, candidate);
  return rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel);
}

function walkFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walkFiles(full));
    else out.push(full);
  }
  return out;
}

/** Verify the MiniMax Code package manifest and referenced assets. */
function verifyMiniMax(dir, label) {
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

const ZCODE_ALLOWED_EVENTS = new Set([
  'SessionStart',
  'UserPromptSubmit',
  'PreToolUse',
  'PermissionRequest',
  'PostToolUse',
  'PostToolUseFailure',
  'Stop',
]);
const ZCODE_HTTP_MCP_KEYS = new Set(['type', 'url', 'headers', 'enabled', 'timeoutMs']);
const ZCODE_STDIO_MCP_KEYS = new Set(['type', 'command', 'args', 'cwd', 'env', 'enabled', 'timeoutMs']);

/** Verify a ZCode plugin directory (and optional marketplace catalog) against ZCode rules. */
function verifyZCode(pluginDir, label, { requireDirNameMatch = true, marketplaceFile = null } = {}) {
  const problems = [];
  const warnings = [];
  const manifestPath = join(pluginDir, '.zcode-plugin', 'plugin.json');
  if (!existsSync(manifestPath)) {
    console.error(`  ! ${label} failed verification: missing .zcode-plugin/plugin.json`);
    process.exitCode = 1;
    return;
  }

  const m = readJson(manifestPath);
  if (!/^[a-z0-9][a-z0-9._-]{0,127}$/.test(m.name || '')) {
    problems.push(`invalid plugin name "${m.name}"`);
  }
  if (requireDirNameMatch && basename(pluginDir) !== m.name) {
    problems.push(`directory "${basename(pluginDir)}" must match manifest name "${m.name}"`);
  }

  // Verify declared component paths exist and remain inside pluginDir.
  for (const field of ['skills', 'commands', 'hooks', 'mcpServers']) {
    const val = m[field];
    if (typeof val !== 'string') continue;
    const resolved = resolve(pluginDir, val);
    if (isOutside(pluginDir, resolved)) problems.push(`${field} escapes plugin root: ${val}`);
    else if (!existsSync(resolved)) problems.push(`missing ${field}: ${val}`);
  }

  // Verify strict MCP schema.
  if (typeof m.mcpServers === 'string') {
    const mcpPath = resolve(pluginDir, m.mcpServers);
    if (existsSync(mcpPath)) {
      const mcp = readJson(mcpPath);
      const servers = mcp.mcpServers || {};
      for (const [name, cfg] of Object.entries(servers)) {
        const allowed = cfg.command ? ZCODE_STDIO_MCP_KEYS : ZCODE_HTTP_MCP_KEYS;
        for (const key of Object.keys(cfg)) {
          if (!allowed.has(key)) problems.push(`mcpServers.${name} has unsupported key "${key}"`);
        }
        if (cfg.type === 'http' && !cfg.url) problems.push(`mcpServers.${name} missing url`);
      }
    }
  }

  // Verify skills frontmatter (ZCode drops skills missing name/description or >1024 chars,
  // and truncates descriptions around ~250 chars in the model catalog).
  let skillCount = 0;
  if (typeof m.skills === 'string' && existsSync(resolve(pluginDir, m.skills))) {
    const skillsRoot = resolve(pluginDir, m.skills);
    for (const entry of readdirSync(skillsRoot)) {
      const skillFile = join(skillsRoot, entry, 'SKILL.md');
      if (!existsSync(skillFile)) continue;
      skillCount++;
      const text = readFileSync(skillFile, 'utf8');
      const fm = text.match(/^---\n([\s\S]*?)\n---/);
      if (!fm) {
        problems.push(`${entry}/SKILL.md missing frontmatter`);
        continue;
      }
      const nameMatch = fm[1].match(/^name:\s*(.+)$/m);
      const descMatch = fm[1].match(/^description:\s*(.+)$/m);
      if (!nameMatch) problems.push(`${entry}/SKILL.md missing frontmatter name`);
      if (!descMatch) problems.push(`${entry}/SKILL.md missing frontmatter description`);
      else if (descMatch[1].length > 1024) problems.push(`${entry}/SKILL.md description exceeds 1024 chars`);
      else if (descMatch[1].length > 250) warnings.push(`${entry}/SKILL.md description is ${descMatch[1].length} chars (>250 ZCode display budget)`);
    }
  }

  // Verify commands filenames and non-empty body/description.
  let cmdCount = 0;
  if (typeof m.commands === 'string' && existsSync(resolve(pluginDir, m.commands))) {
    const cmdRoot = resolve(pluginDir, m.commands);
    for (const file of walkFiles(cmdRoot)) {
      if (!file.endsWith('.md')) continue;
      cmdCount++;
      const cmdName = relative(cmdRoot, file).replace(/\.md$/, '').split(sep).join(':');
      if (!/^[a-z0-9][a-z0-9_:-]{0,63}$/.test(cmdName)) {
        problems.push(`invalid command name "${cmdName}"`);
      }
      if (!readFileSync(file, 'utf8').trim()) problems.push(`empty command ${cmdName}`);
    }
  }

  // Verify hooks events, regex matchers, and ${CLAUDE_PLUGIN_ROOT}/ references.
  let hookCount = 0;
  if (typeof m.hooks === 'string' && existsSync(resolve(pluginDir, m.hooks))) {
    const hooksConfig = readJson(resolve(pluginDir, m.hooks));
    for (const [event, matchers] of Object.entries(hooksConfig.hooks || {})) {
      if (!ZCODE_ALLOWED_EVENTS.has(event)) problems.push(`unsupported hook event "${event}"`);
      for (const group of matchers || []) {
        if (group.matcher) {
          try {
            new RegExp(group.matcher);
          } catch {
            problems.push(`invalid hook regex "${group.matcher}" on ${event}`);
          }
        }
        for (const h of group.hooks || []) {
          hookCount++;
          const cmd = String(h.command || '');
          for (const match of cmd.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/([^"'\s]+)/g)) {
            const target = resolve(pluginDir, match[1]);
            if (isOutside(pluginDir, target) || !existsSync(target)) {
              problems.push(`missing hook script referenced by ${event}: ${match[1]}`);
            }
          }
        }
      }
    }
  }

  // Verify marketplace catalog if provided.
  if (marketplaceFile) {
    if (!existsSync(marketplaceFile)) {
      problems.push(`missing marketplace file ${marketplaceFile}`);
    } else {
      const market = readJson(marketplaceFile);
      const marketRoot = basename(dirname(marketplaceFile)) === '.claude-plugin'
        ? dirname(dirname(marketplaceFile))
        : dirname(marketplaceFile);
      const entry = (market.plugins || []).find((p) => p.name === m.name);
      if (!entry) {
        problems.push(`marketplace missing plugin entry "${m.name}"`);
      } else if (typeof entry.source === 'string') {
        const src = resolve(marketRoot, entry.source);
        if (src !== resolve(pluginDir)) {
          problems.push(`marketplace source "${entry.source}" resolves to ${src}, expected ${pluginDir}`);
        }
      } else if (entry.source && entry.source.source === 'local') {
        problems.push('marketplace uses unsupported "local" source type (use a relative path string such as "./")');
      }
    }
  }

  if (problems.length) {
    console.error(`  ! ${label} failed verification: ${problems.join('; ')}`);
    process.exitCode = 1;
  } else {
    console.log(`  ✓ ${label} verified (${skillCount} skills, ${cmdCount} commands, ${hookCount} hooks, MCP)`);
    for (const w of warnings) console.warn(`    ! warning: ${w}`);
  }
}

console.log(`Building ${PLUGIN_NAME} (core/MiniMax v${VERSION}, ZCode v${zcRootManifest.version})\n`);

rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });

/* ---- MiniMax Code package (marketplace submission source) ---- */
const mm = join(DIST, 'minimax');
stage(mm, [
  ['minimax/.minimax-plugin', '.minimax-plugin'],
  ['minimax/zeroquarry.mcp.json', 'zeroquarry.mcp.json'],
  ['minimax/README.md', 'README.md'],
  ['minimax/LICENSE', 'LICENSE'],
  ['assets', 'assets'],
  ['skills', 'skills'],
]);
verifyMiniMax(mm, 'dist/minimax');

/* ---- portable Agent Plugins 1.0 package (ChatGPT, Codex, Claude Code, mcode 0.3.x) ---- */
const ap = join(DIST, 'agent-plugins');
stage(ap, [
  ['plugin.json', 'plugin.json'],
  ['mcp.json', 'mcp.json'],
  ['.claude-plugin', '.claude-plugin'],
  ['README.md', 'README.md'],
  ['LICENSE', 'LICENSE'],
  ['assets', 'assets'],
  ['skills', 'skills'],
]);
console.log('  ✓ dist/agent-plugins staged (portable Agent Plugins 1.0 + Claude Code manifest)');

/* ---- ZCode standalone package & local dev marketplace ---- */
const zc = join(DIST, 'zcode');
const zcPlugin = join(zc, zcRootManifest.name);
stage(zcPlugin, [
  ['zcode/.mcp.json', '.mcp.json'],
  ['zcode/commands', 'commands'],
  ['zcode/hooks', 'hooks'],
  ['zcode/README.md', 'README.md'],
  ['zcode/LICENSE', 'LICENSE'],
  ['skills', 'skills'],
]);

// Rewrite repo-root relative paths (./zcode/...) into standalone plugin paths (./...).
const standaloneZCodeManifest = {
  ...zcRootManifest,
  skills: './skills',
  commands: './commands',
  hooks: './hooks/hooks.json',
  mcpServers: './.mcp.json',
};
mkdirSync(join(zcPlugin, '.zcode-plugin'), { recursive: true });
writeFileSync(
  join(zcPlugin, '.zcode-plugin', 'plugin.json'),
  JSON.stringify(standaloneZCodeManifest, null, 2) + '\n',
);

const standaloneHooksPath = join(zcPlugin, 'hooks', 'hooks.json');
writeFileSync(
  standaloneHooksPath,
  readFileSync(standaloneHooksPath, 'utf8').replaceAll('${CLAUDE_PLUGIN_ROOT}/zcode/hooks/', '${CLAUDE_PLUGIN_ROOT}/hooks/'),
);

/* ZCode reads marketplace.json at the marketplace root beside the plugin directory. */
const zcMarketplacePath = join(zc, 'marketplace.json');
writeFileSync(zcMarketplacePath, JSON.stringify({
  name: `${PLUGIN_NAME}-agent-plugin`,
  plugins: [{
    name: standaloneZCodeManifest.name,
    source: `./${standaloneZCodeManifest.name}`,
    version: standaloneZCodeManifest.version,
    description: standaloneZCodeManifest.description,
    displayName: standaloneZCodeManifest.displayName,
    displayName_i18n: standaloneZCodeManifest.displayName_i18n,
    description_i18n: standaloneZCodeManifest.description_i18n,
    author: standaloneZCodeManifest.author,
    icon: HOSTED_ICON_URL,
    category: 'developer-tools',
    keywords: standaloneZCodeManifest.keywords,
    componentTypes: ['command', 'skill', 'hook', 'mcp'],
  }],
}, null, 2) + '\n');

verifyZCode(ROOT, 'repo root (GitHub-direct ZCode)', {
  requireDirNameMatch: false,
  marketplaceFile: join(ROOT, '.claude-plugin', 'marketplace.json'),
});
verifyZCode(zcPlugin, `dist/zcode/${standaloneZCodeManifest.name}`, {
  requireDirNameMatch: true,
  marketplaceFile: zcMarketplacePath,
});

/* ---- archives ---- */
const mmZip = join(DIST, `${PLUGIN_NAME}-minimax-${VERSION}.zip`);
const apZip = join(DIST, `${PLUGIN_NAME}-agent-plugins-${VERSION}.zip`);
const zcZip = join(DIST, `${PLUGIN_NAME}-zcode-${standaloneZCodeManifest.version}.zip`);

if (zip(mm, mmZip)) console.log(`  ✓ ${mmZip.replace(ROOT + '/', '')}`);
if (zip(ap, apZip)) console.log(`  ✓ ${apZip.replace(ROOT + '/', '')}`);
// ZCode url/zip sources expect <plugin-name>/.zcode-plugin/plugin.json inside the archive.
if (zip(zc, zcZip, standaloneZCodeManifest.name)) {
  console.log(`  ✓ ${zcZip.replace(ROOT + '/', '')} (sha256: ${sha256File(zcZip)})`);
}

if (process.argv.includes('--install')) {
  rmSync(INSTALL_DIR, { recursive: true, force: true });
  mkdirSync(INSTALL_DIR, { recursive: true });
  cpSync(mm, INSTALL_DIR, { recursive: true });
  console.log(`\nInstalled MiniMax package to ${INSTALL_DIR}`);
}

console.log('\nMiniMax submission: upload dist/' + `${PLUGIN_NAME}-minimax-${VERSION}.zip` +
  ' (its root holds .minimax-plugin/plugin.json — no wrapper directory).');
console.log('ZCode GitHub-direct install: add this repository directly in Plugin Marketplace → Add,');
console.log('  or use dist/zcode/ locally / dist/' + `${PLUGIN_NAME}-zcode-${standaloneZCodeManifest.version}.zip` + ' for Release zip installs.');
