SideKick for Zoho CRM
=====================

A browser extension (Chrome, Edge and Firefox, Manifest V3) that adds a side panel to Zoho CRM pages with tools for administrators.

> This project is a port of [PowerCRM SideKick 365](https://github.com/SofianeGUEZZAR/PowerCRM-SideKick-365) by Sofiane GUEZZAR, originally built for Microsoft Dynamics 365. It is an independent tool and is not affiliated with Zoho Corporation.

## Tools

| Tool | What it does |
| --- | --- |
| Metadata Browser | **Modules:** lists every API-enabled module with label, API name and URL module name. For a module it shows fields (data type, mandatory, read-only, lookup module, picklist values), layouts and related lists. **Settings:** shows the metadata of the setup areas: organization, currencies, fiscal year, business hours, users, roles, profiles, user groups, territories, data sharing, workflow rules and their actions, webhooks, functions, assignment and scoring rules, approval processes, blueprints, cadences, variables, global picklists, wizards, web forms, kiosks, portals, templates, and per module custom views, tags, duplicate check and record locking. Click an API name to copy it; double-click a row for its raw JSON; export any grid as CSV or JSON. "Export all as JSON" downloads all settings that aren't defined per module in one file. **Functions:** lists the custom functions and shows the source code of the selected one (published or draft), to copy or download; "Export all with code" downloads every function with its metadata and code in one JSON file (Java, Node.js and Python projects as base64-encoded ZIP). |
| Templates | Lists the **email**, **inventory** and **mail merge** templates, for all modules or one, with module, folder, subject, category and last change. Email and inventory templates show a preview (rendered in a sandboxed frame, merge fields left as they are) and their HTML, to copy or download as `.html`. Mail merge templates are Zoho Writer documents: the tool loads their **merge fields** from Zoho Writer (merge key, label, type, module; exportable as CSV or JSON) and builds a `zoho.writer.mergeAndInvoke` Deluge snippet with one entry per field. Every list can be exported as CSV or JSON; "Export all" downloads all templates of all three kinds in one JSON file, email and inventory templates with their content, mail merge templates with their merge fields. Mail merge templates have no documented API; the tool uses the endpoint of the Zoho web app (`settings/templates?type=mailmerge`) and shows its error if it isn't available. |
| Record Viewer | Shows every field of the record opened in the current tab with label, API name and value, or the full JSON returned by the API. Follows you as you navigate. |
| Navigation | Opens Zoho CRM setup pages (modules, users, profiles, roles, workflow rules, blueprints, functions, client scripts, audit log) and the Zoho API Console. |
| Configuration Manager | Chooses which tools open automatically and whether panels overlay or resize the page. |

All data access is **read-only** (GET requests only).

## How it gets data

There is nothing to set up and no extra login. The tools run inside the Zoho CRM tab and call the CRM's own API endpoints on the same origin (`/crm/<version>/...`), with the session you are already logged in with and the CSRF token Zoho stores in a cookie. Each tab therefore works with the org it shows and with your permissions in that org, so you can keep several customer CRMs open side by side.

The only exception are the merge fields of mail merge templates, which only Zoho Writer knows. Writer's API (`writer.zoho.<dc>/writer/api/v1/documents/<id>/fields`) answers with your Writer session but doesn't allow requests from the CRM page (no CORS headers), so the extension's background service worker makes this one GET request, to the Writer of the same data center as the CRM tab. If you have never opened Zoho Writer in this browser, open it once so the session exists.

These same-origin endpoints are what the Zoho web app itself uses; they are not a documented public API and may change. All errors are shown in the tool, so a change on Zoho's side shows up as a failed request rather than wrong data.

Supported data centers: `zoho.com`, `zoho.eu`, `zoho.in`, `zoho.com.au`, `zoho.jp`, `zoho.com.cn`, `zoho.sa`, `zohocloud.ca`, including their `crmsandbox` hosts.

## Development

Contributions are welcome, see [CONTRIBUTING.md](CONTRIBUTING.md). [AGENTS.md](AGENTS.md) is the guide for AI coding agents and people alike: architecture, conventions and pitfalls.

```bash
pnpm install
pnpm dev            # development build with live reload (build/chrome-mv3-dev)
pnpm build          # production builds for Chrome and Firefox
pnpm typecheck      # TypeScript check without emitting files
pnpm lint           # lint src with oxlint
pnpm lint:chrome    # check the Chrome build (run pnpm build:chrome first)
pnpm format         # format src with Prettier (CI runs pnpm format:check)
```

Load `build/chrome-mv3-dev` (or `-prod`) as an unpacked extension in `chrome://extensions`.

### Checks on pull requests

Every pull request and every push to `master` runs `.github/workflows/ci.yml`: it installs the dependencies from the lockfile, runs `pnpm format:check` and `pnpm typecheck`, lints the source code with `pnpm lint` ([oxlint](https://oxc.rs), config in `.oxlintrc.json`), builds both the Chrome and the Firefox variant, checks the Chrome build with `pnpm lint:chrome` and lints the Firefox build with `web-ext lint --warnings-as-errors` (warnings fail the run too, so a new AMO warning shows up before upload).

Chrome has no official counterpart to `web-ext lint`, so `scripts/check-chrome-manifest.mjs` validates the built `manifest.json` against the Chrome manifest schema from SchemaStore (vendored in `scripts/schemas/`, refresh it with `pnpm update:chrome-schema`) and adds MV3 checks: every file the manifest references exists in the build, permissions are known, host patterns are valid and listed under `host_permissions`, no MV2-only keys and the Web Store length limits for name and description. oxlint is used instead of ESLint because typescript-eslint does not support TypeScript 7 yet. The unpacked builds are kept as a workflow artifact for 7 days so a pull request can be tried out without building it locally. Nothing is signed or published.

Dependabot (`.github/dependabot.yml`) checks the npm/pnpm dependencies and the GitHub Actions once a week and opens pull requests for updates. Minor and patch updates are grouped into one PR per dependency type; major updates come as separate PRs. These PRs run through the same CI checks.

### Patched dependencies

`patches/` holds two small [pnpm patches](https://pnpm.io/cli/patch) (registered under `pnpm.patchedDependencies` in `package.json`) that remove the code the AMO linter warns about from bundled third-party code:

- `react-dom@18.2.0`: the internal `setInnerHTML` (used only for `dangerouslySetInnerHTML`, which neither the extension nor its dependencies use in the browser) now throws instead of assigning `innerHTML`.
- `@mui/x-data-grid@9.18.0`: the filter always uses MUI's own code path for pages with a strict CSP instead of compiling the filter with `new Function()`, and the print export copies DOM nodes with `importNode` instead of `innerHTML`.

A patch only applies to the exact version it names. When Dependabot updates one of these packages, recreate the patch for the new version: `pnpm patch <name>@<version>`, make the same changes, `pnpm patch-commit <dir>`, then delete the old patch file and its entry. CI fails on any `web-ext lint` warning, so a missing patch is noticed.

### Releases

Publishing a GitHub release runs `.github/workflows/release.yml`, which builds the Chrome and Firefox packages and attaches them to the release as `zoho-crm-sidekick-chrome-<version>.zip` and `zoho-crm-sidekick-firefox-<version>.zip`. The version comes from `package.json` and must match the release tag: for the tag `v0.2.0`, `package.json` needs `"version": "0.2.0"` on the tagged commit. The first job of the workflow compares them and stops the release with an error before anything is built, attached or signed if they differ, so bump `package.json` before you create the release. A run started by hand is only checked when it runs on a tag. The workflow can also be started by hand from the Actions tab; the zips are then available as a workflow artifact.

The workflow has three independent jobs: "Chrome package", "Firefox package" (the Firefox zip and the source archive) and "Sign the Firefox package on AMO". Each job attaches its own files to the release, so if signing on AMO fails, the Chrome and Firefox zips are still attached. The failed job still marks the run as failed; after fixing the cause, "Re-run failed jobs" in the Actions tab repeats only that job.

Every release also gets `zoho-crm-sidekick-source-<version>.zip`, the source code that AMO asks for because the package is minified. [BUILDING.md](BUILDING.md) in it explains how to build the package from it.

If the repository secrets `AMO_JWT_ISSUER` and `AMO_JWT_SECRET` are set (an API key from the [AMO Developer Hub](https://addons.mozilla.org/developers/addon/api/key/)), each release is uploaded to AMO together with the source archive. AMO accepts each version only once, so every release needs a new version number. Without the secrets the step is skipped. The repository variable `AMO_CHANNEL` decides where it goes:

- `unlisted` (default): Mozilla signs the add-on without a store listing, and the release gets `zoho-crm-sidekick-firefox-<version>.xpi`, which installs in regular Firefox.
- `listed`: the version is submitted to the public AMO listing and waits for Mozilla's review; the workflow doesn't wait for it. The add-on must already exist on AMO, so submit the first version by hand.

The Chrome Web Store has no automatic upload here: upload `zoho-crm-sidekick-chrome-<version>.zip` from the release in the [Developer Dashboard](https://chrome.google.com/webstore/devconsole).

### Nightly builds

`.github/workflows/nightly.yml` builds test packages from any branch without a release. Start "Build nightly packages" by hand in the Actions tab and choose the branch. The version is the latest release tag plus the run number as fourth part (for example `0.4.4.12`), so a nightly installs over the release it is based on and the next release installs over the nightly. The Chrome and Firefox zips are kept as separate workflow artifacts for 30 days.

Nightly builds are not attached to a release, not uploaded to a store and not signed by Mozilla. Load the Chrome zip unpacked (`chrome://extensions`, developer mode). Firefox only accepts the unsigned zip as a temporary add-on (`about:debugging`, removed when Firefox restarts) or permanently in Firefox Developer Edition or Nightly with `xpinstall.signatures.required` set to `false` in `about:config`.

### Store listings

The texts for both stores (descriptions, permission justifications, notes for reviewers, required images) are in [store/listing.md](store/listing.md). The privacy policy is [PRIVACY.md](PRIVACY.md).

### Structure

- `src/contents/` content scripts: `crm-sidekick-init.ts` (message bridge), `injectMain.tsx` (side panel), `tool_*.tsx` (one per tool)
- `src/processes/` the tools: `button.tsx` (menu entry) and `tool.tsx` (panel content)
- `src/background/` service worker: configuration storage
- `src/utils/zoho/` Zoho environment detection and the API client hooks

## Privacy

The extension collects no data and sends nothing anywhere except read-only requests to the Zoho CRM tab you are in. See [PRIVACY.md](PRIVACY.md).

## License

MIT, see [LICENSE](LICENSE).
