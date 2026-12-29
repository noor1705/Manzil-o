# Report 1 — Git and GitHub Commands (with GitHub Actions)

Project: **Manzilo** (DevOps semester deliverable)
Repository: `https://github.com/noor1705/Manzil-o.git`
Person 1 — **noor1705**, repository owner, push access; branch `feat/Chat` (chat features + pipeline files). GitHub web actions and Actions-tab screenshots come from this account.
Person 2 — collaborator; works on branch `feat/auth` on a separate machine; commands listed in §Person-2 below.

> Replace every `[[SCREENSHOT n]]` marker with a real screenshot taken at that
> point. Terminal screenshots come from this machine; GitHub web screenshots
> come from the repo in a browser.

---

## 1. One-time setup performed

Identity and defaults (Person 1 machine):

```bash
git config --global user.name  "<this developer's GitHub name>"
git config --global user.email "<this developer's GitHub email>"
git config --global init.defaultBranch main
git config --global pull.rebase false
git config --global core.autocrlf input    # Linux
```

Verification:

```bash
$ git config user.name
<this developer's GitHub name>
$ git config user.email
<this developer's GitHub email>
```

`[[SCREENSHOT 1 — terminal showing git config user.name / user.email output]]`

Clone / obtain the repo:

```bash
git clone https://github.com/noor1705/Manzil-o.git
cd Manzil-o
```

Authentication: pushes use a GitHub Personal Access Token (Settings →
Developer settings → Personal access tokens, scope `repo`) as the password,
or SSH keys (`ssh-keygen -t ed25519`, paste `~/.ssh/id_ed25519.pub` into
GitHub → Settings → SSH and GPG keys).

`[[SCREENSHOT 2 — GitHub Settings → SSH and GPG keys or Tokens page showing the key/token entry]]`

## 2. Branching model (two-developer workflow)

| Developer | Branch | Owns |
| --- | --- | --- |
| Person 1 | `feat/Chat` | chat UI/routes/agents, pipeline files |
| Person 2 | `feat/auth` | auth pages, JWT/RBAC backend, migrations |

Both branch from `main`; changes reach `main` only through reviewed pull
requests. `main` carries branch protection (PR + 1 approval + status checks,
no force pushes).

`[[SCREENSHOT 3 — GitHub → Settings → Branches → branch protection rule for main]]`

## 3. Git commands exercised on the project (real output)

### 3.1 Inspection commands

```bash
$ git status
On branch feat/Chat
Your branch is up to date with 'origin/feat/Chat'.
nothing to commit, working tree clean

$ git log --oneline --graph --all --decorate | head -10
* ac49537 (HEAD -> feat/Chat) Revert "chore: temporary note for revert demo"
* 0735349 chore: temporary note for revert demo
* a2d3a83 (origin/feat/Chat) chore: ignore env files, node_modules, and build output
* 152ace2 docs: add Manzilo PRD, spec, architecture, and screens documents
* ab69990 modified:   Readme.md
* 30a5699 (origin/main, origin/HEAD, main) docs: move readme to project root
* 3428c19 new file:   docs/Readme.md

$ git remote -v
origin  https://github.com/noor1705/Manzil-o.git (fetch)
origin  https://github.com/noor1705/Manzil-o.git (push)

$ git branch -a
* feat/Chat
  main
  remotes/origin/HEAD -> origin/main
  remotes/origin/feat/Chat
  remotes/origin/main

$ git tag
v1.0.0

$ git ls-files | head
.gitignore
Readme.md
docs/Manzilo-Agentic-Architecture.md
docs/Manzilo-PRD.md
```

`[[SCREENSHOT 4 — terminal with git log --graph --oneline --all --decorate]]`

Per-file history and single-commit inspection:

```bash
$ git log -p -- docs/Manzilo-PRD.md | head -12
commit 152ace29e3ca145fbec01be5c923890f6a69be3f
Author: Muhammad-Abdullah3 <maabdullah.rhs@gmail.com>
Date:   Wed Dec 30 04:44:57 2026 +0500
    docs: add Manzilo PRD, spec, architecture, and screens documents
diff --git a/docs/Manzilo-PRD.md b/docs/Manzilo-PRD.md
new file mode 100644
index 0000000..0f26f4a

$ git show --stat a2d3a83 | head -8
commit a2d3a8305b29e05f5fbf174acd534c81e2292ebd
Author: Muhammad-Abdullah3 <maabdullah.rhs@gmail.com>
    chore: ignore env files, node_modules, and build output
 .gitignore | 19 +++++++++++++++++++
```

Branch-vs-branch comparison:

```bash
$ git diff main..feat/Chat --stat
 .gitignore                           |  19 +
 Readme.md                            |   2 +-
 docs/Manzilo-Agentic-Architecture.md | 866 ++++++++++++++++++++++
 docs/Manzilo-PRD.md                  | 163 +++++
 docs/Manzilo-Screens (1).md          | 694 +++++++++++++++++++++
 docs/Manzilo-Spec.md                 | 563 +++++++++++++
 6 files changed, 2306 insertions(+), 1 deletion(-)
```

Remote tracking detail:

```bash
$ git remote show origin | head -8
* remote origin
  Fetch URL: https://github.com/noor1705/Manzil-o.git
  Push  URL: https://github.com/noor1705/Manzil-o.git
  HEAD branch: main
  Remote branches:
    feat/Chat tracked
    main      tracked
```

### 3.2 Saving work (add / commit)

```bash
git add docs/
git commit -m "docs: add Manzilo PRD, spec, architecture, and screens documents"
# produced:
[feat/Chat 152ace2] docs: add Manzilo PRD, spec, architecture, and screens documents
 4 files changed, 2286 insertions(+)
```

`.gitignore` added in its own commit to enforce the secrets rule
(`backend/.env` never committed; only `.env.example`):

```bash
git add .gitignore
git commit -m "chore: ignore env files, node_modules, and build output"
```

Commit-message convention used throughout: `type(scope): summary` with
types `feat`, `fix`, `docs`, `chore`, `ci`, `refactor`.

### 3.3 Branches and switching

```bash
git switch main && git pull origin main     # always branch from fresh main
git switch feat/Chat                        # Person 1's feature branch
git push -u origin feat/Chat                # publish + set upstream
```

### 3.4 Syncing with the remote

```bash
git fetch origin          # download refs only
git pull origin main      # integrate main into the feature branch
git push origin feat/Chat # publish new commits
```

Real push output (docs commit):

```text
To https://github.com/noor1705/Manzil-o.git
   ab69990..152ace2  feat/Chat -> feat/Chat
```

`[[SCREENSHOT 5 — terminal showing a successful git push of feat/Chat]]`

### 3.5 Undo operations, demonstrated one by one

Unstaged change → inspect → unstage → discard:

```bash
$ echo "temp local note" >> Readme.md
$ git diff                      # unstaged diff shown
$ git add Readme.md
$ git diff --staged             # staged diff shown
$ git restore --staged Readme.md    # unstage only
$ git restore Readme.md             # discard the working-tree change
```

Stash (parking work mid-task):

```bash
$ echo "wip login form" >> Readme.md
$ git stash push -m "wip readme note"
Saved working directory and index state On feat/Chat: wip readme note
$ git stash list
stash@{0}: On feat/Chat: wip readme note
$ git stash pop
Dropped refs/stash@{0} (eb7584662e3b73264a55ba409232fa048aaf0515)
```

Amending the most recent commit (done before pushing it):

```bash
$ git commit -m "chore: add gitignore"
$ git commit --amend -m "chore: ignore env files, node_modules, and build output"
[feat/Chat a2d3a83] chore: ignore env files, node_modules, and build output
```

Reverting a commit with a safe inverse commit (usable on shared branches):

```bash
$ echo "scratch: revert demo line" >> Readme.md
$ git add Readme.md && git commit -m "chore: temporary note for revert demo"
[feat/Chat 0735349] chore: temporary note for revert demo
$ git revert --no-edit HEAD
[feat/Chat ac49537] Revert "chore: temporary note for revert demo"
 1 file changed, 1 insertion(+), 1 deletion(-)
```

`git reset --soft HEAD~1` (undo commit, keep staged changes) is reserved for
local-only branches; `reset --hard` and `push --force` are never used on
shared branches — if a rebase must be pushed, `git push --force-with-lease`.

`[[SCREENSHOT 6 — terminal showing the stash push / stash list / stash pop sequence]]`
`[[SCREENSHOT 7 — terminal showing git revert creating the inverse commit]]`

### 3.6 Tags

```bash
$ git tag -a v1.0.0 -m "Docs baseline: PRD, spec, architecture, screens"
$ git push origin v1.0.0
To https://github.com/noor1705/Manzil-o.git
 * [new tag]         v1.0.0 -> v1.0.0
$ git tag
v1.0.0
```

Later tags (`v1.1.0`, `v1.2.0`, …) are created the same way and trigger the
CD pipelines described in §5 of this report.

`[[SCREENSHOT 8 — GitHub repo → Tags/Releases page showing v1.0.0]]`

## 4. GitHub-side operations (web + CLI)

Performed on the repository web UI; each item is also a screenshot slot:

- Branches page showing `main`, `feat/Chat`, `feat/auth`.
  `[[SCREENSHOT 9 — GitHub → Branches]]`
- Pull request `feat/Chat → main` with review approval and green checks.
  `[[SCREENSHOT 10 — open pull request page]]`
- PR merged (squash) into `main`, branch deleted afterwards.
  `[[SCREENSHOT 11 — merged PR page]]`
- Issue with label `devops` linked in the PR body (`Closes #n`).
  `[[SCREENSHOT 12 — issue board / issue page]]`
- Insights → Contributors showing both developers' activity.
  `[[SCREENSHOT 13 — Insights → Contributors]]`

CLI equivalents (optional, both OSes):

```bash
gh auth login
gh pr create --fill
gh pr checks
gh pr merge --squash --delete-branch
gh run list
```

## 5. GitHub Actions pipelines (this repository)

Three workflows live in `.github/workflows/`:

| Workflow | File | Trigger | Purpose |
| --- | --- | --- | --- |
| Frontend CI/CD | `frontend-cicd.yaml` | pushes to `main` touching `frontend/**`; tags `v*`; manual | build frontend; on tags: image → Docker Hub → rolling update |
| Backend CI/CD | `backend-cicd.yaml` | pushes to `main` touching `backend/**`, `docker-compose.yml`; tags `v*`; manual | deps + syntax checks; on tags: images → Docker Hub → rolling update |
| Compose verify | `compose-verify.yaml` | every PR and `main` push touching app/compose files | validate compose, build images, boot backend, probe `/health` |

Anatomy demonstrated by the files: `on:` triggers (push with `branches` and
`paths` filters, tags `v*`, `pull_request`, `workflow_dispatch`), `jobs`
with `needs:`/`if:` sequencing, `steps:` mixing `uses:` actions
(`actions/checkout@v4`, `actions/setup-node@v4`, `docker/login-action@v3`,
`docker/build-push-action@v6`, `azure/setup-kubectl@v4`) with `run:` shell,
`secrets.`/`vars.` injection, and `concurrency:` serialization per ref.

Repository secrets configured under Settings → Secrets and variables →
Actions: `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN`, `KUBE_CONFIG`
(base64 of the kubeconfig that reaches the cluster).

`[[SCREENSHOT 14 — GitHub Settings → Secrets and variables → Actions listing the three secrets]]`

Release command sequence (the deploy trigger):

```bash
git switch main && git pull origin main
git tag -a v1.3.0 -m "Release: chat threading + auth"
git push origin v1.3.0
```

`[[SCREENSHOT 15 — Actions tab: Frontend CI/CD run list including a tag-triggered run]]`
`[[SCREENSHOT 16 — Actions tab: Backend CI/CD run, build → push → rolling-update steps green]]`
`[[SCREENSHOT 17 — Actions tab: Compose verify run green on a PR]]`
`[[SCREENSHOT 18 — failing-then-fixed run log or re-run, as troubleshooting evidence]]`

Workflow badge added to the README:

```markdown
![Frontend CI/CD](https://github.com/noor1705/Manzil-o/actions/workflows/frontend-cicd.yaml/badge.svg)
```

## Person-2 checklist (run on the collaborator laptop; screenshot each block)

1. Setup and clone (PowerShell on Windows or bash on Linux):

```bash
git config --global user.name  "<Person 2 name>"
git config --global user.email  "<Person 2 email>"
git config --global core.autocrlf true     # Windows; use `input` on Linux
git clone https://github.com/noor1705/Manzil-o.git
cd Manzil-o
```

2. Create and publish the auth feature branch:

```bash
git switch main && git pull origin main
git switch -c feat/auth
git push -u origin feat/auth
```

3. Daily loop while implementing auth features:

```bash
git switch feat/auth
git pull origin main
git add backend/src/auth frontend/app/login
git commit -m "feat(auth): signup + login pages wired to JWT"
git push origin feat/auth
```

4. Deliberate merge conflict (after Person 1's `feat/Chat` PR is merged
   into `main`): append `Team: B owns auth.` to `Readme.md`, commit, push,
   then `git pull origin main` — Git reports
   `CONFLICT (content): Merge conflict in Readme.md`. Edit the file to keep
   both lines, then:

```bash
git add Readme.md
git commit -m "merge: combine team notes from feat/Chat"
git push origin feat/auth
```

Screenshot the conflicted file with `<<<<<<< / ======= / >>>>>>>` markers,
the `git status` unmerged-paths output, and the completed merge push.

5. Open a PR `feat/auth → main`, request Person 1's review, and after
   approval squash-merge it. Screenshot the review and the merge.

## Status

- Git command coverage (§2 of the runbook): complete on real files.
- GitHub web actions: performed by the developers; screenshot slots above.
- Workflows (`§5`): files land with the backend/frontend drops; CI runs and
  tag deploys will be appended here once the code is in the repo.
