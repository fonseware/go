# Static Redirect Hub

A small, static redirect service designed to run on **GitHub Pages**. It maps short paths (for example, `/status`) or query parameters (for example, `/?u=status`) to destination URLs.

There is no custom visual interface or backend. The site uses the browser's built-in `confirm()` and `alert()` dialogs before navigating. Redirect definitions are maintained in one pipe-delimited CSV file, and GitHub Actions automatically generates the JSON file used by the site.

> **Fork-friendly:** This repository is intended to be forked and adapted. Before publishing your copy, change the example domain, fallback destination, and branding to your own values as described below.

## Features

- Redirects using either `https://your-short-domain.example/status` or `https://your-short-domain.example/?u=status`.
- Query-string shortcuts take priority over path shortcuts when the `u` parameter is present.
- `/redirects` and `/?u=redirects` display a simple public list of configured shortcuts and their destinations.
- Browser-native confirmation and alert dialogs; no custom UI framework or third-party JavaScript dependencies.
- CSV is the source of truth. A GitHub Actions workflow validates it and regenerates `redirects.json` after changes.
- A second workflow keeps `404.html` in sync with `index.html`.

## How redirects work

| Request | Behaviour |
| --- | --- |
| `/` | Shows a confirmation dialog before opening the configured main-site fallback URL. |
| `/?u=status` | Looks up `status` and asks for confirmation before redirecting. |
| `/status` or `/status/` | Looks up the `status` shortcut and asks for confirmation. |
| `/redirects` | Shows the list of all configured shortcuts. |
| `/?u=redirects` | Shows the same shortcut list. |
| An unknown shortcut | Shows an alert, then offers the main-site fallback. |

Shortcut IDs are matched without case sensitivity. A trailing slash on a shortcut path is ignored.

### Important: client-side redirects

This project is a static, browser-based redirector. The browser first loads the site's HTML and JavaScript, displays a native dialog, and then navigates with `window.location.replace()`. It does **not** issue server-side HTTP 301 or 302 redirects. On GitHub Pages, path shortcuts such as `/status` rely on the custom `404.html` page loading `redirect.js` for paths that are not real files. The browser can therefore receive the host's 404 response before the JavaScript handles the shortcut.

## Add or edit redirects

Edit **`.redirects/redirects.csv`**. This is a pipe-delimited file (the separator is `|`, not a comma), with this header:

```text
id|url|tags
```

Example:

```text
id|url|tags
status|https://status.example.com/|status;uptime
docs|https://docs.example.com/|documentation;help
```

```text
id|url|tags
status|https://status.example.com/|status;uptime
docs|https://docs.example.com/|documentation;help
```

### CSV rules

- **`id`** is the short name used in the path and `u` query parameter. It must start with a letter or number and may contain only letters, numbers, `_`, and `-`.
- **`url`** must be a complete absolute `http://` or `https://` URL.
- **`tags`** is optional metadata. Separate multiple tags with semicolons (`;`). Tags are stored in `redirects.json` but are not currently used for searching or shown in the public redirect list.
- IDs must be unique, including when compared without case sensitivity. For example, `Status` and `status` cannot both be used.
- Keep the header names `id`, `url`, and `tags`. Do not use `|` inside a field because it is the column separator.

After editing the CSV, commit and push it to your repository. The **Build redirect JSON** workflow runs automatically and updates `redirects.json`. You normally should not edit `redirects.json` by hand; it is generated from the CSV.

### What the generator checks

The workflow checks that the required CSV columns exist, that each shortcut ID follows the allowed format and is unique, and that each destination is a valid absolute HTTP(S) URL. If validation fails, the workflow stops and reports the CSV line that needs attention. The existing `redirects.json` is not replaced by a successful build until validation completes.

## Repository layout

```text
.
├── .github/
│   └── workflows/
│       ├── copy.yml       # Builds redirects.json from the CSV
│       └── sync.yml       # Copies index.html to 404.html
├── .redirects/
│   └── redirects.csv     # Source of truth for shortcuts
├── 404.html              # GitHub Pages path-shortcut entry point
├── CNAME                 # Custom domain for this deployment
├── index.html            # Root entry point
├── redirect.js           # URL parsing, lookup, dialogs, and navigation
├── redirects.json        # Generated redirect data
├── LICENSE               # MIT License
└── README.md
```

## Set up your own copy

1. **Fork this repository** (or use it as a template) and clone your copy locally.
2. **Choose a domain** for the redirect service, such as `go.example.com`.
3. Change the contents of the root **`CNAME`** file to your domain. It should contain only the domain name, with no protocol or path.
4. Open **`redirect.js`** and change `FALLBACK_URL` to the main website you want the root URL and unknown shortcuts to offer. For example:

   ```js
   const FALLBACK_URL = "https://example.com/";
   ```

5. Replace or edit the example shortcut rows in **`.redirects/redirects.csv`** with your own destinations.
6. Update the page title and any visible brand wording in **`index.html`**, **`404.html`**, and **`redirect.js`**. The `Fonseware` text in the current copy is the original deployment's branding.
7. Commit and push your changes to the branch you plan to publish (commonly `main`).

### Configure GitHub Pages

This repository's included workflows **do not deploy the website**. They only generate `redirects.json` and synchronize the 404 entry page. Configure GitHub Pages separately:

1. In your repository, open **Settings → Pages**.
2. Under **Build and deployment**, select **Deploy from a branch**.
3. Select your publishing branch (for example, `main`) and the **`/ (root)`** folder, then save.
4. Under **Custom domain**, enter the same domain that you put in `CNAME` and save it.
5. At your DNS provider, create a `CNAME` record for your subdomain (for example, `go.example.com`) pointing to your GitHub Pages host name (`OWNER.github.io`, without the repository name). Follow GitHub's current documentation for your domain and DNS provider.
6. Once DNS is configured and GitHub Pages has provisioned the certificate, enable **Enforce HTTPS** in the Pages settings.

GitHub's setup details can change, so refer to the official guides:

- [Configuring a publishing source for GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
- [Managing a custom domain for GitHub Pages](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)

> **Hosting note:** The included asset paths (`/redirect.js` and `/redirects.json`) assume the site is hosted at the root of a domain or subdomain. A GitHub Pages project site served below a path such as `https://OWNER.github.io/REPOSITORY/` needs path changes before it will work correctly. A dedicated custom subdomain is the intended setup.

## GitHub Actions

Two workflows are included in `.github/workflows/`:

### `copy.yml` — Build redirect JSON

- Runs when `.redirects/redirects.csv` or this workflow file changes on a pushed commit.
- Can also be started manually from **Actions → Build redirect JSON → Run workflow**.
- Parses the pipe-delimited CSV, validates the entries, and writes formatted `redirects.json`.
- Commits and pushes `redirects.json` only when its contents have changed.

### `sync.yml` — Sync index and 404 pages

- Runs when `index.html` changes on a pushed commit.
- Copies `index.html` to `404.html` and commits the change only when the files differ.
- Edit `index.html` as the main HTML entry page; the workflow will keep the GitHub Pages 404 handler aligned with it.

Both workflows declare `contents: write` because they commit generated files back to the repository. Make sure GitHub Actions is enabled and that repository or organization policies allow the workflow token to write repository contents. Check **Settings → Actions → General → Workflow permissions** if a workflow cannot push its generated commit. See [GitHub's workflow permission documentation](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository#setting-the-permissions-of-the-github_token-for-your-repository).

## Testing and troubleshooting

- **A shortcut does not work:** Check that its ID and URL are valid in `.redirects/redirects.csv`, then inspect the latest **Build redirect JSON** run in the Actions tab.
- **The redirect list is outdated:** Confirm that the CSV workflow completed successfully and that the generated `redirects.json` commit is present on the publishing branch. Hard-refresh the browser if an old copy is cached.
- **The workflows cannot push:** Check the workflow permissions and any organization-level or branch-protection rules that might block GitHub Actions from pushing commits.
- **`/status` does not resolve:** Confirm that `404.html` exists in the published root and that GitHub Pages is publishing the correct branch and root folder. Path shortcuts depend on the custom 404 page.
- **Assets fail on a project subpath:** The current root-relative paths are intended for a domain root or custom subdomain. See the hosting note above.
- **A browser dialog does not appear:** Make sure JavaScript is enabled. The redirector depends on JavaScript and native browser dialogs.

## Privacy and limitations

- All configured shortcuts and destinations are public in the repository and in `redirects.json`. Do not put secrets, private URLs, access tokens, or personal data in the CSV.
- Tags are descriptive metadata only; there is no tag search or filtering yet.
- There is no authentication, analytics, database, server-side redirect, or custom-designed UI.
- The destination is opened only after the visitor accepts the browser confirmation dialog.

## Contributing

Issues and pull requests are welcome. When changing the redirect behavior, keep `index.html` and `404.html` aligned, preserve the CSV schema unless the generator and runtime are updated together, and describe any new setup requirements in this README.

## License

This project is available under the [MIT License](LICENSE).
