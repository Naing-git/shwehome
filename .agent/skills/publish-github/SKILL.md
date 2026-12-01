---
name: publish-github
description: >-
  Publish all sibling Git repositories and the root workspace repository to
  GitHub as public repositories, linking each sibling repository as a Git
  submodule using a shared naming prefix (e.g., <prefix>-api, <prefix>-app,
  <prefix>-mobile). Prefers an installed GitHub plugin when available and falls
  back to the GitHub CLI (gh). Use when the user asks to publish, push, or sync
  the workspace and its sibling projects to GitHub.
---

# Publish Multi-Repo Workspace to GitHub

Publishes every sibling Git repository under the workspace root (such as `api`, `app`, `mobile`) as its own **public** GitHub repository (`<prefix>-<dir>`), then initializes (if needed) and publishes the **root** repository (`<prefix>`) with each sibling linked as a Git submodule.

## Naming & Visibility Rules

- **Visibility:** All repositories (root + every sibling) MUST be **public**.
- **Sibling naming:** `<prefix>-<folder>` (for example, prefix `thuta` produces `thuta-api`, `thuta-app`, `thuta-mobile`).
- **Root naming:** `<prefix>` by default (for example, `thuta`), unless the user specifies an alternate root repository name.
- **Branch:** Ensure `main` exists and is pushed for every repository.

## Tool Priority (GitHub Plugin First, CLI Fallback)

1. **Check for a GitHub Plugin / MCP tool first:**
   - Check installed tools and `list_plugin_accounts` for a GitHub plugin/MCP provider capable of creating repositories (e.g., a GitHub MCP `create_repository` tool).
   - If a GitHub plugin is available and authenticated, use the plugin to check/create the public repositories (`private: false`), then run the helper script with `--skip-create` to configure remotes, push branches, link submodules, and push the root repository.
2. **Fall back to GitHub CLI (`gh`) when no GitHub plugin is available:**
   - Verify `gh --version` and `gh auth status`.
   - If `gh` is not authenticated, stop and ask the user to run `gh auth login`.
   - If multiple `gh` accounts are logged in, show the active account and confirm with the user before creating public repositories (use `gh auth switch --user <account>` if they select another account).

## Publishing Workflow

Follow these steps in exact order (siblings MUST be published before linking submodules in root):

### 1. Gather & Confirm Parameters
Before making any external GitHub changes, confirm with the user:
- **Prefix:** e.g., `thuta` -> root `thuta`, siblings `thuta-api`, `thuta-app`, `thuta-mobile` (only existing sibling Git directories are published).
- **Target GitHub owner/account:** Active GitHub username or organization.
- **Public confirmation:** Confirm all created repositories will be **public**.

### 2. Run Pre-Flight Dry Run
Inspect discovered sibling repos, tracked files, and target URLs without modifying Git or GitHub:

```bash
node .agent/skills/publish-github/scripts/publish.mjs --prefix <prefix> --dry-run
```

Verify:
- No `.env`, SQLite database files, private keys, or secrets are tracked in any sibling repo or at the root.
- Every sibling repo has a clean working tree and a `main` branch (if uncommitted work exists, review/commit it with the user before publishing).

### 3. Publish Siblings, Link Submodules & Publish Root

**Option A — Using `gh` CLI (automatic fallback when no GitHub plugin is installed):**
```bash
node .agent/skills/publish-github/scripts/publish.mjs --prefix <prefix> [--owner <github-user-or-org>] [--root-name <name>]
```

**Option B — Using an installed GitHub Plugin:**
1. Create each missing public repository via the GitHub plugin (`private: false`):
   - Each sibling: `<owner>/<prefix>-<dir>`
   - Root repo: `<owner>/<prefix>` (or `<owner>/<root-name>`)
2. Run the script with `--skip-create` so Git remotes, pushes, root initialization, and submodule linking are applied consistently:
```bash
node .agent/skills/publish-github/scripts/publish.mjs --prefix <prefix> --owner <owner> --skip-create
```

### What `scripts/publish.mjs` Does
1. Discovers every direct child directory containing `.git` (ignoring hidden folders and `node_modules`).
2. Checks each sibling repo for tracked secret files (`.env`, `*.pem`, `*.key`) and verifies `main` exists.
3. For each sibling repo:
   - Creates public GitHub repo `<owner>/<prefix>-<dir>` (unless it already exists or `--skip-create` is passed).
   - Points `origin` to `https://github.com/<owner>/<prefix>-<dir>.git`.
   - Pushes `main` (`git push -u origin main`).
4. For the workspace root:
   - Initializes a Git repo on `main` (`git init -b main`) if `.git` does not yet exist, and ensures a root `.gitignore` is present.
   - Links each sibling repo as a Git submodule pointing to its public GitHub HTTPS URL (`git submodule add <remote-url> <dir>` when not yet in `.gitmodules`, or updates the submodule pointer `git add <dir>` on subsequent runs—preserving local `.env` and `node_modules` inside each sibling directory).
   - Commits root files (e.g., `SPEC.md`, `.agent/`, `.gitmodules`, and submodule gitlinks) when there are staged changes.
   - Creates public GitHub repo `<owner>/<root-name>` (if needed), configures `origin`, and pushes `main`.

### 4. Verify & Report
After publishing completes:
1. Run `git submodule status` at the workspace root and confirm every submodule commit matches its sibling's `main` HEAD.
2. Confirm every repository is reachable and public.
3. Report a summary table with:
   - Repository name and public GitHub URL (root + every sibling)
   - Pinned submodule commit SHAs
   - Clone command for collaborators:
     ```bash
     git clone --recurse-submodules https://github.com/<owner>/<root-name>.git
     ```

## Re-Running Later (e.g., After Adding `mobile`)
This workflow is idempotent. After adding a new sibling repository (such as `mobile/`) or committing updates in `api/` or `app/`, re-run the same command with the same `--prefix`:
- Existing sibling repos push their latest `main` commits.
- New sibling repos are created publicly on GitHub and added to `.gitmodules`.
- The root repository commits updated submodule pointers and pushes `main`.
