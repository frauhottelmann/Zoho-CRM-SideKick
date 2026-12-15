# AGENTS.md

Guidance for AI coding agents (Claude Code, Codex, Copilot, Cursor and others) and for people working on this repository. The [README](README.md) describes the features, the CI checks, the patched dependencies and the release process in detail; this file only collects what you need to change code safely and links there for the rest.

## What this is

A Manifest V3 browser extension for Chrome, Edge and Firefox that adds a side panel with admin tools to Zoho CRM pages. Built with [Plasmo](https://docs.plasmo.com) (Parcel), React 18, MUI 7 and TypeScript 7. Package manager: **pnpm 8**, Node.js **20** (same as CI).

## Commands

```bash
pnpm install --frozen-lockfile   # also applies the patches in patches/
pnpm dev                         # dev build with live reload: build/chrome-mv3-dev
pnpm format                      # Prettier on src (CI runs pnpm format:check)
pnpm typecheck                   # tsc --noEmit
pnpm lint                        # oxlint src
pnpm build                       # build/chrome-mv3-prod and build/firefox-mv3-prod
pnpm lint:chrome                 # validates the Chrome build, run after pnpm build:chrome
npx --yes web-ext@8 lint --source-dir build/firefox-mv3-prod --warnings-as-errors
```

Before you open a pull request, run the same sequence as `.github/workflows/ci.yml`: `format:check`, `typecheck`, `lint`, `build`, `lint:chrome`, `web-ext lint`. All of them must pass; `web-ext lint` fails on **warnings**, not just errors. There is no unit test suite; check behaviour by loading the build as an unpacked extension on a Zoho CRM page.

## Architecture

```
src/
  contents/crm-sidekick-init.ts   isolated-world bridge: relays window.postMessage <-> chrome.runtime
  contents/injectMain.tsx         MAIN world: mounts the side panel next to <body>
  contents/tool_<name>.tsx        MAIN world: one content script per tool, mounts processes/<name>/tool.tsx
  processes/<name>/button.tsx     menu entry (ToolPanelButton): id, label, icon, panel width, description
  processes/<name>/tool.tsx       panel content (ProcessButton + forwardRef component)
  processes/buttonList.ts         registry of all tools
  background/index.ts             service worker: configuration storage, tab actions
  popup.tsx                       toolbar popup
  utils/zoho/                     environment detection, ZohoApi.ts (request hooks), settings.ts, types
  utils/global/                   shared base classes, MessageManager, constants (var.ts)
```

Key points:

- **Tools run in the page's MAIN world.** They have no `chrome.*` APIs. Anything that needs the extension (storage, tabs) goes through `MessageManager.sendMessage(MessageType.X)` → `crm-sidekick-init.ts` → `background/index.ts`. A new message type needs an entry in `utils/types/Message.tsx` and a case in `background/index.ts`.
- **Data comes from Zoho's same-origin API** (`/crm/<version>/...`) with the user's session cookie and CSRF token, see `utils/zoho/ZohoApi.ts`. There is no OAuth and no external server. Use `zohoRequest` / the hooks in `ZohoApi.ts`; do not call `fetch` directly.
- **Read-only.** The extension only sends GET requests. Do not add requests that change data in the CRM.
- **New setup area in the metadata browser:** add an entry to `ZOHO_SETTINGS` in `utils/zoho/settings.ts` (path and response key from Zoho's [CRM v8 OpenAPI spec](https://github.com/zoho/crm-oas/tree/main/v8.0)).
- **New tool:** `processes/<name>/button.tsx` + `tool.tsx`, register the button in `processes/buttonList.ts`, and add `contents/tool_<name>.tsx` modelled on an existing one (`world: "MAIN"`, same `matches` list, `import "~utils/global/classNamePrefix"` first).

## Conventions

- **Language:** code, comments, UI texts, docs and commit messages in English.
- **Formatting:** Prettier config in `.prettierrc.mjs` (4 spaces, 120 columns, double quotes, no trailing commas, sorted imports). Run `pnpm format` instead of formatting by hand.
- **Imports:** `~` is an alias for `src/` (`~utils/...`). Import MUI components and icons by path (`@mui/material/Button`, `@mui/icons-material/Close`), never from the package root; oxlint enforces this to keep the bundle small.
- **MUI class prefix:** every content script that renders MUI must import `~utils/global/classNamePrefix` before anything else, so the panel's class names (`zoho-sidekick-*`) don't clash with Zoho's page.
- **Comments** explain *why* (Zoho quirks, browser differences), not what the next line does.

## Pitfalls

- **No `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `dangerouslySetInnerHTML`, `eval`, `new Function()` or string `setTimeout`.** AMO's linter flags them, and CI fails on any `web-ext lint` warning. Build DOM with React or `document.createElement`.
- **Patched dependencies.** `react-dom@18.2.0` and `@mui/x-data-grid@9.18.0` are patched (`patches/`, `pnpm.patchedDependencies` in `package.json`) to remove such code from third-party bundles. A patch is tied to the exact version. When you (or Dependabot) update one of these packages, recreate the patch for the new version as described in the README section "Patched dependencies" and remove the old file and entry. If `web-ext lint` starts warning after a dependency update, a missing patch is the usual cause.
- **Pinned versions.** `react`, `react-dom`, `plasmo`, `typescript` and some type packages are pinned on purpose; don't bump them as a side effect of another change.
- **Host list in several places.** The supported Zoho data centers are listed in `package.json` (`manifest.host_permissions`), and in the `matches` of every file in `src/contents/` (`utils/zoho/environment.ts` accepts them by a host regex). Change all lists together, and update the README and `store/listing.md` if the list changes.
- **Permissions.** Only `storage` and the Zoho hosts are requested (`crm`/`crmsandbox`, and `writer.zoho.*` only for the merge fields of mail merge templates, fetched by the background worker in `utils/zoho/writer.ts` because Writer sends no CORS headers). A new permission needs a justification in `store/listing.md` and triggers a store review; avoid it unless it is essential.
- **Firefox.** The Gecko id and `data_collection_permissions` in `package.json` must stay as they are; AMO identifies the add-on by that id.
- **Zoho's internal API is undocumented** and differs between editions and data centers. Show API errors in the UI instead of hiding them, and don't assume a field is always present.
- **Do not commit** `build/`, `.plasmo/`, `node_modules/`, keys or `.env` files.

## Releases and store

Releases are built by `.github/workflows/release.yml` when a GitHub release is published (Chrome zip, Firefox zip, source archive, AMO signing). `.github/workflows/nightly.yml` builds unsigned test packages by hand (`workflow_dispatch`) as workflow artifacts; it must not publish, create releases or use the AMO secrets. Bump the version in `package.json` before a release: the workflow's first job stops the release if it doesn't match the tag (`v0.5.0` needs `"version": "0.5.0"`). The nightly workflow sets its own versions and isn't checked. Store texts are in `store/listing.md`, the privacy policy in `PRIVACY.md`: update them when a change affects what the extension does, which data it accesses or which permissions it needs.

## Pull requests

- Branch from `master`, one topic per pull request, small and focused.
- Commit messages: short imperative subject in English ("Add holidays to the settings browser"), a body explaining why if it isn't obvious.
- Describe what changed and how you checked it (which Zoho page / data center, Chrome or Firefox). Add a screenshot for UI changes.
- Update the README when you add or change a user-visible feature, a command or a CI step.
- CI must be green. Don't disable checks, lint rules or `--warnings-as-errors` to get there.
