# Abatement Airflow Planner — Standalone

This is a standalone React/Vite project extracted from MonSuite v48.1.0 at commit `4955a3a8cf83b38ea82f3adeb145feb9e50063ff`.

## Purpose

Air scrubber sizing and containment layout planning for Abatement Technologies. Includes the original drawing workspace, job presets, room and airflow inputs, equipment inventory, sensor/monitor/duct placement, power and connection warnings, saved local drafts, and report/JSON export.

## Local development

- Install Node.js 20.19+ (or current Node.js 22+)
- `npm install`
- `npm run dev`
- `npm run build`

## Deploy with Netlify

Connect this standalone repository to a new Netlify site. Netlify build command: `npm run build`; publish directory: `dist`. Its `netlify.toml` already contains these settings.

## Code map

- `src/pages/SetupBuilderPage.jsx`: main planner workspace, interactive CAD and reports.
- `src/data/scrubberSelectorData.js`: air scrubber products and selection data.
- `src/data/setupInventory.js`: monitors/sensors/accessories, electrical and port rules.
- `src/utils/scrubberSelectorEngine.js`: sizing-related utility engine retained for future features.
- `src/styles.css` and `src/technicalRefresh.css`: original styles to preserve planner behavior.
- `src/components/AppShell.jsx`: simplified standalone application chrome.
- `public/product-images`: original asset set.

## Important migration notes

- The planner does **not** require MonSuite, Firebase, or Google account sign-in in this standalone configuration. The deployed URL is therefore available to anyone who can reach it unless Netlify access controls are configured.
- Browser drafts and saved layouts use `airflow-planner-*` keys. Browser storage is origin-specific, so existing MonSuite drafts do **not** automatically transfer to the new Netlify domain. Export JSON from the old site and import/recreate the layout on the new site as needed.
- The original MonSuite contains a mobile System Builder. This standalone app includes the main desktop-oriented Airflow Planner, not the System Builder.
- Some old product/spec data and larger CSS stylesheets are retained to preserve functionality; refactor safely after verifying UI parity.
- Project changes in this branch are **not automatically deployed** from a future separate repository. Make the new repository the Netlify site's source.

## Integrating back into MonSuite

When Netlify assigns the standalone URL, update MonSuite's Airflow Planner nav item and hub card to open that URL, then remove the local `/scrubber-selector` planner route and its source dependencies after validating everything works. Keep an external link rather than embedding the entire planner into MonSuite.

## Review before production

Run `npm run build`, check drawing, selection, power warnings, ducts, save/open/export/report flows, and test on desktop and mobile. No build has been executed by this archive preparation.
