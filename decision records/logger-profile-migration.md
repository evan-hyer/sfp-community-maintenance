# Logger and profile migration plan

## Scope and provenance

Use Node 26 for development and release. Keep Node 24 as the minimum supported runtime. Node 18, 20 and 22 users must upgrade before installing this release.

The MIT distributions of @flxbl-io/sfp-logger 5.0.1 and @flxbl-io/sfprofiles 5.2.2 supply the JavaScript and declarations under vendor. Their licenses are alongside the code. Source maps were omitted because the published maps lack source text. Keep runtime changes and declarations in sync.

## Implementation and maintenance

1. Keep the logger package identity and version so ApexLink and the process wrapper resolve the same logger. npm installs a copy from vendor using install-links and bundles it into the CLI. After logger edits, run npm ci before testing or packing. Verify npm ls @flxbl-io/sfp-logger shows one deduplicated version and the lock resolves it locally.
2. Maintain the profile commands, deployment reconciliation, metadata resource and worker entry points together. The cache uses node:sqlite with the original table and JSON format. Lock contention now times out after five seconds. Preserve native filesystem paths and use forward slashes for Salesforce members and glob patterns.
3. Use the Apex parser factory and its bundled listener API. TypeScript 7 builds the CLI, tsx runs the development entry point and SWC transforms tests for Jest 30. Keep the build separate from the test transform because SWC does not type-check source. Use Jest globals in files with module mocks so SWC hoists them before imports.
4. Jest and test-exclude currently request older glob and minimatch versions with npm advisories. Remove the scoped overrides once their dependency ranges include the patched versions. Verify discovery, coverage instrumentation, npm audit and the Node 24/26 matrix when updating them.

## Release gates

- Run npm ci, npm run build, node --test tests/local-modules.cjs and npm test on Windows and Linux with Node 24 and 26.
- Run npm pack and install the tarball outside the checkout. Check profile merge, retrieve and reconcile help, the logger, the metadata JSON and both worker entry points.
- In a disposable Salesforce org, retrieve a known profile, merge a changed permission and reconcile twice. Compare XML against the baseline, check the second run is stable and inspect file and console logs for duplicates. Build both Docker images and check the CLI version.
- Publish a prerelease only after those checks pass. If profile output, logging or installation regresses, return consumers to the previous CLI release and revert the migration commit and lock together.
