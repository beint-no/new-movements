# New Movements website

Source code for [newmovements.com](https://newmovements.com), hosted on Cloudflare
Workers. The website renders the live catalog from ReAI. You only need access to
[this repository](https://github.com/beint-no/new-movements); the private operator
hub and ReAI backend source are not required.

## Start with your editor or coding assistant

To push branches and open same-repository PRs, accept your GitHub repository
invitation using the invited GitHub account. Open the repository in your editor,
or give your coding assistant this prompt:

> Use https://github.com/beint-no/new-movements. Clone it if it is not already
> available locally. Read README.md, AGENTS.md and sites/newmovements/AGENTS.md.
> Help me make this change: [describe the change]. Work in a separate branch and
> worktree, keep the existing design and English/Norwegian/German/French support,
> run npm run check, and open a pull request to main. Include screenshots for
> visual changes. Keep credentials out of Git and browser code. Leave the PR open
> for review before merging and deploying.

Describe the page, the desired result, and any reference screenshot. Keep each PR
focused on one change so it is easy to review or undo. Include the affected page
URL and expected result in the PR description.

## Local setup

Install Git, Node.js 26.15.1 and npm 12.2.3 or newer. GitHub CLI (`gh`) is optional.
Authenticate Git with the GitHub account that has repository access.

```sh
git clone https://github.com/beint-no/new-movements.git
cd new-movements
git fetch origin
mkdir -p ~/.r-worktrees
git worktree add -b update-homepage ~/.r-worktrees/wt-new-movements-homepage origin/main
cd ~/.r-worktrees/wt-new-movements-homepage
npm ci
cp sites/newmovements/.dev.vars.example sites/newmovements/.dev.vars
```

Ask Greg for a read-only New Movements PREVIEW Site credential through a private
channel. Replace the placeholder `REAI_SITE_TOKEN` value in
`sites/newmovements/.dev.vars` with that credential. This file is ignored by Git;
never paste a credential into a PR, commit or browser script. The example value
does not authenticate. Local development does not require a Cloudflare deployment
token or Cloudflare login.

```sh
npm run dev
```

Open the local URL printed by Wrangler. A preview credential can read the catalog
but cannot create orders or submit payments. Use a new branch/worktree name for
each task; run `npm ci` and configure the ignored local credential in each new
worktree. Stop the local server with Ctrl+C when finished.

## Where to make changes

| Change | Location |
| --- | --- |
| Page markup, navigation and rendering | `sites/newmovements/storefront.mjs` |
| Editorial pages and journal content | `sites/newmovements/content.mjs`, `content.nb.mjs`, `content.de.mjs`, `content.fr.mjs` |
| Interface text (EN, NB, DE, FR) | `sites/newmovements/locales.mjs` |
| Website styling | `sites/newmovements/public/assets/store.css` |
| Browser interactions | `sites/newmovements/public/assets/store.js` |
| Brand/editorial images | `sites/newmovements/public/brand-assets/` |
| Internal `/admin` workspace & D1 API | `sites/newmovements/admin.mjs`, `sites/newmovements/migrations/` |
| Products, variants, prices, stock, product photos and collections | ReAI |

Read the relevant `AGENTS.md` before changing a folder. Keep brand work under
`sites/newmovements/`. Shared `packages/` contain the API and commerce integration;
change those only when the task requires it. Generated `dist/` files are not edited
or committed. Product data is managed in ReAI, not duplicated in website code.

## Review and publish

1. Make the change on your task branch. Check affected locales (EN, `/nb`, `/de`, `/fr`), mobile
   and desktop; include screenshots for visual changes.
2. Run `npm run check` and fix any failures.
3. Commit, push your branch and open a PR into `main`:

   ```sh
   git add <the-files-you-changed>
   git commit -m "Describe the website change"
   git push -u origin update-homepage
   gh pr create --base main --fill
   ```

   Without `gh`, use GitHub's **Compare & pull request** button after pushing.
4. GitHub Actions workflows (`Check storefront`, `PR previews`, `Deploy website`) are
   manual `workflow_dispatch` only — pushes, PRs, and merges do not trigger them
   automatically. For a preview, run `npm run preview:deploy -- <name>` locally (see
   `AGENTS.md`) or dispatch **PR previews** in [GitHub Actions](https://github.com/beint-no/new-movements/actions)
   with the PR number. Previews are read-only (`noindex`) and must be removed when done.
5. Once reviewed, **Squash and merge** into `main`, then deploy `main` locally via
   `npm run deploy` or by dispatching **Deploy website** on `main` in GitHub Actions.
   Verify the live page on [newmovements.com](https://newmovements.com) after deployment.

There is no shared `dev` branch. Do not push directly to `main` or run a production
deploy from an unreviewed feature branch.
