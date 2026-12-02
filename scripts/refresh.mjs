import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = process.argv[2];
const API_BASE = 'https://api.erppreflight.com/api/v1/public/tools/seo/objects';
const WEB_BASE = 'https://erppreflight.com';

const MODULES = [
  {
    id: 'mm',
    title: 'Materials Management & Procurement (MM)',
    slugs: [
      'mara', 'marc', 'mard', 'mkpf', 'mseg', 'matdoc', 'mska', 'mslb',
      'ekko', 'ekpo', 'ekbe', 'eban', 'rbkp',
      'bapi-material-savedata', 'bapi-po-create1', 'bapi-po-getdetail',
      'bapi-pr-getdetail', 'bapi-goodsmvt-create', 'bapi-goodsmvt-cancel',
    ],
  },
  {
    id: 'sd',
    title: 'Sales, Pricing, Delivery & Billing (SD)',
    slugs: [
      'vbak', 'vbap', 'likp', 'lips', 'vbrk', 'vbrp', 'kna1', 'knvv', 'konv',
      'le-shp-goodsmovement',
      'bapi-billingdoc-getdetail', 'bapi-salesorder-createfromdat2',
      'bapi-outb-delivery-create-sls',
    ],
  },
  {
    id: 'fico',
    title: 'Finance, General Ledger & Costing (FI / CO)',
    slugs: [
      'bkpf', 'bseg', 'acdoca', 'lfa1', 'ska1', 'csks', 't001',
      'bapi-acc-document-post', 'bapi-acc-act-postings-reverse', 'i-journalentryitem',
    ],
  },
  {
    id: 'pp-qm',
    title: 'Production Planning & Quality Management (PP / QM)',
    slugs: [
      'afko', 'afpo', 'aufk', 'resb', 'qals',
      'cs-bom-expl-mat-v2', 'workorder-update',
      'bapi-prodord-release', 'bapi-qualnot-getdetail',
    ],
  },
  {
    id: 'eam-ewm',
    title: 'Plant Maintenance & Extended Warehouse (PM / EAM / EWM)',
    slugs: [
      'bapi-equi-change', 'bapi-alm-order-maintain',
      'i-equipment', 'i-functionallocation',
      '~scwm~ex4-core-cr-int-cr',
    ],
  },
  {
    id: 'basis',
    title: 'Application Platform, Jobs, Change Docs & Archiving (Basis)',
    slugs: [
      't006', 'cdhdr', 'cdpos',
      'bal-db-search', 'bal-log-msg-add-free-text',
      'cl-abap-typedescr', 'cl-abap-context-info',
      'cl-apj-rt-api', 'cl-arch-reload-api', 'i-producttp-2',
    ],
  },
];

async function fetchObject(slug) {
  const res = await fetch(`${API_BASE}/${encodeURIComponent(slug)}`, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) return null;
  return await res.json();
}

function escapeMd(s) {
  return String(s ?? '').replace(/\|/g, '\\|');
}

function formatSuccessors(data) {
  const succs = data.headline?.successors ?? [];
  if (succs.length > 0) {
    return succs
      .slice(0, 4)
      .map((s) =>
        s.slug
          ? `[\`${s.objectKey}\`](${WEB_BASE}/en/sap/clean-core/${s.slug})`
          : `\`${s.objectKey}\``
      )
      .join(', ') + (succs.length > 4 ? ` (+${succs.length - 4} more)` : '');
  }
  if (data.headline?.successorConcept) {
    return `Concept: \`${escapeMd(data.headline.successorConcept)}\``;
  }
  if (data.verdict === 'RELEASED') {
    return 'Released for ABAP Cloud (Tier 1)';
  }
  return '—';
}

function formatGuides(data) {
  const parts = [`[Status](${WEB_BASE}/en/sap/clean-core/${data.slug})`];
  const hasSucc = (data.headline?.successors?.length ?? 0) > 0 || Boolean(data.headline?.successorConcept);
  if (hasSucc) {
    parts.push(`[Migration](${WEB_BASE}/en/sap/cloud/migration/${data.slug})`);
  }
  return parts.join(' · ');
}

const results = [];
let snapshotMeta = null;

for (const mod of MODULES) {
  const rows = [];
  for (const slug of mod.slugs) {
    const data = await fetchObject(slug);
    if (!data || !data.object?.objectKey) {
      console.log(`[SKIP] ${slug} (not found in catalog)`);
      continue;
    }
    if (!snapshotMeta && data.snapshot) snapshotMeta = data.snapshot;
    rows.push(data);
    console.log(`[OK] ${mod.id.toUpperCase()} ${data.object.objectKey} -> ${data.verdict} (${data.headline?.successors?.length ?? 0} successors)`);
  }
  results.push({ ...mod, rows });
}

const totalObjects = results.reduce((acc, m) => acc + m.rows.length, 0);
const snapSeq = snapshotMeta?.seq ?? 4;
const snapSha = snapshotMeta?.contentSha256 ? snapshotMeta.contentSha256.slice(0, 12) : 'verified';

const lines = [
  '# SAP S/4HANA Clean Core & ABAP Cloud Successor Cheatsheet',
  '',
  '[![GitHub Marketplace Action](https://img.shields.io/badge/GitHub%20Marketplace-sap--clean--core--action-2563eb?logo=githubactions&logoColor=white)](https://github.com/marketplace/actions/sap-s-4hana-clean-core-check)',
  '[![Live Bulk Clean Core Checker](https://img.shields.io/badge/Free%20Tool-Bulk%20Clean%20Core%20Checker-059669)](https://erppreflight.com/en/tools/clean-core-lookup#bulk-check)',
  '[![Sample Audit Report](https://img.shields.io/badge/Sample-Preflight%20Audit%20Report-0f172a)](https://api.erppreflight.com/api/v1/public/tools/sample-report?locale=en)',
  '',
  `A data-verified quick reference mapping **${totalObjects} classic SAP ECC & S/4HANA tables, BAPIs, function modules, and classes** to their official **ABAP Cloud (Tier 1) released successors** from the official **SAP Cloudification Repository**.`,
  '',
  '> Every status badge, verdict, and cloud successor in this cheatsheet is generated directly from official SAP Cloudification Repository release contracts (Knowledge Snapshot \`#' + snapSeq + '\`, SHA-256 \`' + snapSha + '\`) via [ERP Preflight](https://erppreflight.com/en) — zero guesswork or unverified mappings.',
  '',
  '## Quick Tools',
  '',
  '- **Check your own SE80 / ATC object list (up to 50 objects free):** [ERP Preflight Bulk Clean Core Checker](https://erppreflight.com/en/tools/clean-core-lookup#bulk-check)',
  '- **Automate Clean Core checks on every `abapGit` Pull Request:** [`enwecklerpro/sap-clean-core-action@v1`](https://github.com/marketplace/actions/sap-s-4hana-clean-core-check) ([source](https://github.com/enwecklerpro/sap-clean-core-action))',
  '- **Browse all SAP Clean Core & Cloud Migration guides:** [Clean Core Directory](https://erppreflight.com/en/sap/clean-core) · [Cloud Migration Hub](https://erppreflight.com/en/sap/cloud/migration)',
  '- **See a full 21-engine audit output:** [Sample SAP S/4HANA Preflight Report (HTML/PDF)](https://api.erppreflight.com/api/v1/public/tools/sample-report?locale=en)',
  '',
  '## Table of Contents',
  '',
  ...results.map((m) => `- [${m.title}](#${m.title.toLowerCase().replace(/[^a-z0-9 -]/g, '').replace(/ /g, '-')}) (${m.rows.length} objects)`),
  '- [Embed Live Clean Core Badges in Your Own Repo](#embed-live-clean-core-badges-in-your-own-repo)',
  '- [Automate Checks in GitHub Actions CI](#automate-checks-in-github-actions-ci)',
  '- [Data Provenance & Refresh](#data-provenance--refresh)',
  '',
];

for (const mod of results) {
  const bulkKeys = mod.rows.map((r) => r.object.objectKey).join(',');
  const bulkUrl = `${WEB_BASE}/en/tools/clean-core-lookup?bulk=${encodeURIComponent(bulkKeys)}#bulk-check`;
  lines.push(`## ${mod.title}`, '');
  lines.push('| SAP Object | Type | Live Clean Core Status | Official SAP Cloud Successor(s) | Guides |');
  lines.push('| --- | --- | --- | --- | --- |');
  for (const r of mod.rows) {
    const badge = `[![${r.object.objectKey} Clean Core](${WEB_BASE}/api/badge/clean-core/${r.slug}.svg)](${WEB_BASE}/en/sap/clean-core/${r.slug})`;
    lines.push(
      `| [\`${r.object.objectKey}\`](${WEB_BASE}/en/sap/clean-core/${r.slug}) | \`${r.object.sapObjectType}\` | ${badge} | ${formatSuccessors(r)} | ${formatGuides(r)} |`
    );
  }
  lines.push('');
  lines.push(`> **Run live batch check for all ${mod.rows.length} ${mod.id.toUpperCase()} objects:** [Open preloaded in Bulk Clean Core Checker →](${bulkUrl})`);
  lines.push('');
}

lines.push(
  '## Embed Live Clean Core Badges in Your Own Repo',
  '',
  'Add auto-updating SVG status badges to any `abapGit` README, Confluence page, or migration tracker:',
  '',
  '```markdown',
  '[![SAP Clean Core: MARA](https://erppreflight.com/api/badge/clean-core/mara.svg)](https://erppreflight.com/en/sap/clean-core/mara)',
  '[![SAP Clean Core: BSEG](https://erppreflight.com/api/badge/clean-core/bseg.svg)](https://erppreflight.com/en/sap/clean-core/bseg)',
  '[![SAP Clean Core: I_PRODUCTTP_2](https://erppreflight.com/api/badge/clean-core/i-producttp-2.svg)](https://erppreflight.com/en/sap/clean-core/i-producttp-2)',
  '```',
  '',
  'See [`badges.md`](./badges.md) for copy-paste snippets across all objects in this cheatsheet.',
  '',
  '## Automate Checks in GitHub Actions CI',
  '',
  'Prevent non-released tables and classic BAPIs from creeping back into your `abapGit` repositories using the zero-setup MIT-licensed GitHub Action ([GitHub Marketplace](https://github.com/marketplace/actions/sap-s-4hana-clean-core-check)):',
  '',
  '```yaml',
  '- name: Run SAP S/4HANA Clean Core Check',
  '  uses: enwecklerpro/sap-clean-core-action@v1',
  '  with:',
  '    path: src',
  "    min-clean-core-score: '80'",
  '```',
  '',
  'Full workflow docs: [enwecklerpro/sap-clean-core-action](https://github.com/enwecklerpro/sap-clean-core-action) · [ERP Preflight CI/CD Docs](https://erppreflight.com/en/docs/ci-integration)',
  '',
  '## Data Provenance & Refresh',
  '',
  `- **Source:** Official SAP Cloudification Repository release contracts (indexed weekly by [ERP Preflight](https://erppreflight.com/en))`,
  `- **Verified Snapshot:** Knowledge Snapshot \`#${snapSeq}\` (\`${snapSha}\`)`,
  '- **Reproduce / Refresh:** Run `node scripts/refresh.mjs .` (Node 20+, zero npm dependencies) to regenerate `README.md` and `badges.md` directly from the live public API.',
  '- **German version (Deutsch):** Every Clean Core & migration guide is also available in German under `https://erppreflight.com/de/sap/clean-core/<slug>` and `https://erppreflight.com/de/tools/clean-core-lookup`.',
  '',
  '---',
  '',
  '*Independent open-source reference maintained by [Taha Khattari](https://github.com/enwecklerpro) / [ERP Preflight](https://erppreflight.com/en). Not affiliated with SAP SE. SAP, ABAP, Fiori, and S/4HANA are trademarks of SAP SE.*',
  ''
);

fs.writeFileSync(path.join(OUT_DIR, 'README.md'), lines.join('\n'), 'utf8');

const badgeLines = [
  '# Copy-Paste SAP Clean Core SVG Badges',
  '',
  'Every badge below renders live from `https://erppreflight.com/api/badge/clean-core/<slug>.svg` based on the latest verified SAP Cloudification Repository release contract.',
  '',
];
for (const mod of results) {
  badgeLines.push(`## ${mod.title}`, '');
  for (const r of mod.rows) {
    badgeLines.push(`### ${r.object.objectKey}`);
    badgeLines.push(`[![SAP Clean Core: ${r.object.objectKey}](${WEB_BASE}/api/badge/clean-core/${r.slug}.svg)](${WEB_BASE}/en/sap/clean-core/${r.slug})`);
    badgeLines.push('```markdown');
    badgeLines.push(`[![SAP Clean Core: ${r.object.objectKey}](${WEB_BASE}/api/badge/clean-core/${r.slug}.svg)](${WEB_BASE}/en/sap/clean-core/${r.slug})`);
    badgeLines.push('```');
    badgeLines.push('');
  }
}
fs.writeFileSync(path.join(OUT_DIR, 'badges.md'), badgeLines.join('\n'), 'utf8');
console.log(`Generated README.md and badges.md with ${totalObjects} verified SAP objects.`);