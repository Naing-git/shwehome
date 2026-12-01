#!/usr/bin/env node
/**
 * Publish all sibling Git repositories and the root workspace repository to GitHub
 * as public repos, linking siblings as Git submodules in the root repository.
 *
 * Usage:
 *   node .agent/skills/publish-github/scripts/publish.mjs --prefix thuta [options]
 *
 * Options:
 *   --prefix <name>       Required repo name prefix (e.g. "thuta" -> thuta-api, thuta-app, ...)
 *   --root-name <name>    Optional root repo name (defaults to --prefix)
 *   --owner <login>       Optional GitHub user/org (defaults to active `gh` authenticated user)
 *   --root-dir <path>     Workspace root directory (defaults to process.cwd())
 *   --skip-create         Skip `gh repo create` (use when repos were created via GitHub plugin)
 *   --dry-run             Inspect repos and print planned actions without modifying anything
 *   --help                Show usage
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const SENSITIVE_PATTERN = /(^|\/)\.env($|\.(?!example$))|\.(pem|key|p12|pfx|sqlite|sqlite-wal|sqlite-shm)$/i;

function parseArgs(argv) {
  const args = {
    prefix: '',
    rootName: '',
    owner: '',
    rootDir: process.cwd(),
    skipCreate: false,
    dryRun: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    switch (token) {
      case '--prefix':
        args.prefix = argv[++i] ?? '';
        break;
      case '--root-name':
        args.rootName = argv[++i] ?? '';
        break;
      case '--owner':
        args.owner = argv[++i] ?? '';
        break;
      case '--root-dir':
        args.rootDir = path.resolve(argv[++i] ?? process.cwd());
        break;
      case '--skip-create':
        args.skipCreate = true;
        break;
      case '--dry-run':
        args.dryRun = true;
        break;
      case '--help':
      case '-h':
        args.help = true;
        break;
      default:
        throw new Error(`Unknown argument: ${token}`);
    }
  }

  return args;
}

function run(cmd, cmdArgs, { cwd, allowFail = false, stdio = 'pipe' } = {}) {
  try {
    const out = execFileSync(cmd, cmdArgs, {
      cwd,
      encoding: 'utf8',
      stdio: stdio === 'inherit' ? 'inherit' : ['ignore', 'pipe', 'pipe'],
    });
    return { ok: true, stdout: typeof out === 'string' ? out.trim() : '' };
  } catch (err) {
    if (allowFail) {
      return {
        ok: false,
        stdout: typeof err.stdout === 'string' ? err.stdout.trim() : '',
        stderr: typeof err.stderr === 'string' ? err.stderr.trim() : err.message,
      };
    }
    const detail = [err.stdout, err.stderr].filter(Boolean).join('\n').trim() || err.message;
    throw new Error(`Command failed (${cmd} ${cmdArgs.join(' ')}):\n${detail}`);
  }
}

function discoverSiblingRepos(rootDir) {
  const entries = fs.readdirSync(rootDir, { withFileTypes: true });
  const siblings = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;

    const fullPath = path.join(rootDir, entry.name);
    const gitMarker = path.join(fullPath, '.git');
    if (fs.existsSync(gitMarker)) {
      siblings.push({ name: entry.name, dir: fullPath });
    }
  }

  siblings.sort((a, b) => a.name.localeCompare(b.name));
  return siblings;
}

function resolveGitHubOwner(explicitOwner) {
  if (explicitOwner) return explicitOwner;
  const res = run('gh', ['api', 'user', '--jq', '.login'], { allowFail: true });
  if (!res.ok || !res.stdout) {
    throw new Error(
      'Could not determine active GitHub user via `gh`. Run `gh auth login` or pass --owner <login>.',
    );
  }
  return res.stdout.trim();
}

function checkRepoSafety(repoDir, label) {
  const tracked = run('git', ['ls-files'], { cwd: repoDir });
  const files = tracked.stdout ? tracked.stdout.split(/\r?\n/).filter(Boolean) : [];
  const risky = files.filter((f) => SENSITIVE_PATTERN.test(f.replace(/\\/g, '/')));
  if (risky.length > 0) {
    throw new Error(
      `Refusing to publish "${label}" publicly because sensitive files are tracked:\n  - ${risky.join('\n  - ')}`,
    );
  }

  const status = run('git', ['status', '--porcelain'], { cwd: repoDir });
  return { dirty: status.stdout.length > 0, statusOutput: status.stdout };
}

function ensureMainBranch(repoDir, dryRun) {
  const hasMain = run('git', ['show-ref', '--verify', '--quiet', 'refs/heads/main'], {
    cwd: repoDir,
    allowFail: true,
  });
  if (hasMain.ok) {
    const current = run('git', ['branch', '--show-current'], { cwd: repoDir }).stdout;
    if (current !== 'main' && !dryRun) {
      run('git', ['checkout', 'main'], { cwd: repoDir });
    }
    return;
  }

  const hasMaster = run('git', ['show-ref', '--verify', '--quiet', 'refs/heads/master'], {
    cwd: repoDir,
    allowFail: true,
  });
  if (hasMaster.ok) {
    if (!dryRun) {
      run('git', ['branch', '-m', 'master', 'main'], { cwd: repoDir });
      run('git', ['checkout', 'main'], { cwd: repoDir });
    }
    return;
  }

  throw new Error(`Repository at ${repoDir} has neither a "main" nor "master" branch.`);
}

function ensurePublicGitHubRepo(fullRepoName, description, { skipCreate, dryRun }) {
  if (skipCreate) {
    console.log(`  [skip-create] Expecting public repo https://github.com/${fullRepoName}`);
    return;
  }

  const existing = run('gh', ['repo', 'view', fullRepoName, '--json', 'url,visibility'], {
    allowFail: true,
  });
  if (existing.ok) {
    const info = JSON.parse(existing.stdout);
    console.log(`  [exists] ${info.url} (${info.visibility})`);
    if (String(info.visibility).toUpperCase() !== 'PUBLIC') {
      throw new Error(
        `Repository ${fullRepoName} already exists as ${info.visibility}, expected PUBLIC.`,
      );
    }
    return;
  }

  if (dryRun) {
    console.log(`  [dry-run] Would create PUBLIC repo: https://github.com/${fullRepoName}`);
    return;
  }

  console.log(`  [create] Creating PUBLIC repo ${fullRepoName}...`);
  run('gh', ['repo', 'create', fullRepoName, '--public', '--description', description]);
}

function ensureOriginRemote(repoDir, remoteUrl, dryRun) {
  const existing = run('git', ['remote', 'get-url', 'origin'], {
    cwd: repoDir,
    allowFail: true,
  });
  if (dryRun) {
    console.log(
      existing.ok
        ? `  [dry-run] Would set origin from "${existing.stdout}" -> "${remoteUrl}"`
        : `  [dry-run] Would add origin "${remoteUrl}"`,
    );
    return;
  }
  if (existing.ok) {
    if (existing.stdout !== remoteUrl) {
      run('git', ['remote', 'set-url', 'origin', remoteUrl], { cwd: repoDir });
    }
  } else {
    run('git', ['remote', 'add', 'origin', remoteUrl], { cwd: repoDir });
  }
}

function pushMainWithGhAuth(repoDir, remoteUrl, skipCreate) {
  const baseArgs = skipCreate
    ? ['-c', 'http.version=HTTP/1.1', 'push', '-u', 'origin', 'main']
    : [
        '-c',
        'http.version=HTTP/1.1',
        '-c',
        'credential.helper=',
        '-c',
        'credential.helper=!gh auth git-credential',
        'push',
        '-u',
        'origin',
        'main',
      ];
  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    console.log(
      `  [push] Pushing main to ${remoteUrl}${attempt > 1 ? ` (retry ${attempt}/${maxAttempts})` : ''}...`,
    );
    const res = run('git', baseArgs, { cwd: repoDir, allowFail: true, stdio: 'inherit' });
    if (res.ok) return;
    if (attempt === maxAttempts) {
      throw new Error(`Failed to push ${remoteUrl} after ${maxAttempts} attempts.`);
    }
  }
}

function getGitAuthorArgs(repoDir) {
  const name = run('git', ['config', 'user.name'], { cwd: repoDir, allowFail: true });
  const email = run('git', ['config', 'user.email'], { cwd: repoDir, allowFail: true });
  if (name.ok && name.stdout && email.ok && email.stdout) {
    return [];
  }
  return ['-c', 'user.name=Workspace Publisher', '-c', 'user.email=publisher@users.noreply.github.com'];
}

function ensureRootGitignore(rootDir, dryRun) {
  const gitignorePath = path.join(rootDir, '.gitignore');
  if (fs.existsSync(gitignorePath)) return;
  const defaultIgnore = ['node_modules/', '.env', '.DS_Store', 'Thumbs.db', '*.log', ''].join('\n');
  if (dryRun) {
    console.log('  [dry-run] Would create root .gitignore');
    return;
  }
  fs.writeFileSync(gitignorePath, defaultIgnore, 'utf8');
  console.log('  [init] Created root .gitignore');
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.prefix) {
    console.log(
      'Usage: node .agent/skills/publish-github/scripts/publish.mjs --prefix <prefix> [--root-name <name>] [--owner <login>] [--skip-create] [--dry-run]',
    );
    process.exit(args.help ? 0 : 1);
  }

  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(args.prefix)) {
    throw new Error(`Invalid --prefix "${args.prefix}". Use letters, numbers, hyphens, dots, or underscores.`);
  }

  const rootRepoSlug = args.rootName || args.prefix;
  const owner = resolveGitHubOwner(args.owner);
  const siblings = discoverSiblingRepos(args.rootDir);

  if (siblings.length === 0) {
    throw new Error(`No sibling Git repositories found under ${args.rootDir}`);
  }

  console.log(`Workspace root : ${args.rootDir}`);
  console.log(`GitHub owner   : ${owner}`);
  console.log(`Root repo      : ${owner}/${rootRepoSlug} (public)`);
  console.log(
    `Sibling repos  : ${siblings.map((s) => `${s.name} -> ${owner}/${args.prefix}-${s.name}`).join(', ')}`,
  );
  if (args.dryRun) {
    console.log('Mode           : DRY RUN (no changes will be made)\n');
  } else {
    console.log('Mode           : LIVE PUBLISH\n');
  }

  // 1. Pre-flight safety checks on all siblings
  for (const sib of siblings) {
    const check = checkRepoSafety(sib.dir, sib.name);
    if (check.dirty) {
      throw new Error(
        `Sibling repo "${sib.name}" has uncommitted changes. Commit or stash before publishing:\n${check.statusOutput}`,
      );
    }
    ensureMainBranch(sib.dir, args.dryRun);
  }

  // 2. Publish each sibling repo first
  const publishedSiblings = [];
  for (const sib of siblings) {
    const repoSlug = `${args.prefix}-${sib.name}`;
    const fullRepo = `${owner}/${repoSlug}`;
    const remoteUrl = `https://github.com/${fullRepo}.git`;
    console.log(`\n[Sibling: ${sib.name}] -> ${fullRepo}`);

    ensurePublicGitHubRepo(fullRepo, `${args.prefix} ${sib.name} service`, {
      skipCreate: args.skipCreate,
      dryRun: args.dryRun,
    });
    ensureOriginRemote(sib.dir, remoteUrl, args.dryRun);

    const headSha = run('git', ['rev-parse', '--short', 'main'], { cwd: sib.dir }).stdout;
    if (args.dryRun) {
      console.log(`  [dry-run] Would push main (${headSha}) to ${remoteUrl}`);
    } else {
      pushMainWithGhAuth(sib.dir, remoteUrl, args.skipCreate);
    }

    publishedSiblings.push({
      name: sib.name,
      fullRepo,
      url: `https://github.com/${fullRepo}`,
      remoteUrl,
      headSha,
    });
  }

  // 3. Initialize root repo (if necessary) and link siblings as submodules
  const rootFullRepo = `${owner}/${rootRepoSlug}`;
  const rootRemoteUrl = `https://github.com/${rootFullRepo}.git`;
  console.log(`\n[Root] -> ${rootFullRepo}`);

  const rootGitExists = fs.existsSync(path.join(args.rootDir, '.git'));
  if (!rootGitExists) {
    if (args.dryRun) {
      console.log('  [dry-run] Would initialize root Git repository (git init -b main)');
    } else {
      console.log('  [init] Initializing root Git repository on main...');
      run('git', ['init', '-b', 'main'], { cwd: args.rootDir });
    }
  } else {
    ensureMainBranch(args.rootDir, args.dryRun);
  }

  ensureRootGitignore(args.rootDir, args.dryRun);

  // Link or update submodules
  const gitmodulesPath = path.join(args.rootDir, '.gitmodules');
  for (const sib of publishedSiblings) {
    let existingUrl = '';
    if (fs.existsSync(gitmodulesPath)) {
      const lookup = run(
        'git',
        ['config', '--file', '.gitmodules', '--get', `submodule.${sib.name}.url`],
        { cwd: args.rootDir, allowFail: true },
      );
      if (lookup.ok) existingUrl = lookup.stdout;
    }

    if (!existingUrl) {
      if (args.dryRun) {
        console.log(`  [dry-run] Would add submodule: ${sib.name} -> ${sib.remoteUrl}`);
      } else {
        console.log(`  [submodule] Adding ${sib.name} -> ${sib.remoteUrl}`);
        run('git', ['submodule', 'add', sib.remoteUrl, sib.name], { cwd: args.rootDir });
      }
    } else {
      if (existingUrl !== sib.remoteUrl) {
        if (args.dryRun) {
          console.log(
            `  [dry-run] Would update submodule URL for ${sib.name}: ${existingUrl} -> ${sib.remoteUrl}`,
          );
        } else {
          run(
            'git',
            ['config', '--file', '.gitmodules', `submodule.${sib.name}.url`, sib.remoteUrl],
            { cwd: args.rootDir },
          );
          run('git', ['submodule', 'sync', '--', sib.name], { cwd: args.rootDir });
        }
      }
      if (args.dryRun) {
        console.log(`  [dry-run] Would update submodule gitlink pointer for ${sib.name}`);
      } else {
        run('git', ['add', sib.name], { cwd: args.rootDir });
      }
    }
  }

  if (args.dryRun) {
    console.log('  [dry-run] Would stage root files (SPEC.md, .agent/, .gitignore, .gitmodules, submodules) and commit on main');
  } else {
    run('git', ['add', '-A'], { cwd: args.rootDir });
    checkRepoSafety(args.rootDir, 'root');
    const staged = run('git', ['diff', '--cached', '--name-only'], { cwd: args.rootDir }).stdout;
    if (staged) {
      const authorArgs = getGitAuthorArgs(args.rootDir);
      run(
        'git',
        [...authorArgs, 'commit', '-m', `chore: sync workspace root and submodules (${args.prefix})`],
        { cwd: args.rootDir },
      );
      console.log('  [commit] Committed root workspace changes and submodule pointers');
    } else {
      console.log('  [commit] Root workspace already up to date');
    }
  }

  ensurePublicGitHubRepo(
    rootFullRepo,
    `${args.prefix} workspace root linking sibling repositories as submodules`,
    { skipCreate: args.skipCreate, dryRun: args.dryRun },
  );
  ensureOriginRemote(args.rootDir, rootRemoteUrl, args.dryRun);

  if (args.dryRun) {
    console.log(`  [dry-run] Would push root main to ${rootRemoteUrl}`);
  } else {
    pushMainWithGhAuth(args.rootDir, rootRemoteUrl, args.skipCreate);
  }

  console.log('\n=== Summary ===');
  console.log(`Root : https://github.com/${rootFullRepo}`);
  for (const sib of publishedSiblings) {
    console.log(`Sub  : ${sib.name} -> ${sib.url} (${sib.headSha})`);
  }
  console.log(`Clone: git clone --recurse-submodules ${rootRemoteUrl}`);
}

try {
  main();
} catch (err) {
  console.error(`\nError: ${err.message}`);
  process.exit(1);
}
