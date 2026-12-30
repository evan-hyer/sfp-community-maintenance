# Development org and Docker test plan

1. Confirm the selected alias is Developer Edition. Use a temporary Salesforce project outside the repository. Retrieve only Admin, verify XML and log output, run merge and reconcile on disposable copies and compare repeated output. Never deploy to the org or commit retrieved metadata.
2. Build and pack this checkout. Use an isolated Docker context containing only the archive and Dockerfiles. Substitute the local archive for the registry install. Build lite and full images, check Node and sfp versions, and load the profile commands without mounting credentials.
3. Verify the npm account, scope, availability, package contents and dry-run publication. Keep release credentials outside the repository. Confirm the destination before any release and verify the installed CLI from the packed artifact.
4. Record failures and rerun after fixes. Require Windows and Linux CI on Node 24 and 26 before merging.

## First release evidence

The first live retrieve exposed HTTP 414 from a single large permissions query. After splitting the fields, the Developer Edition test retrieved Admin, merged into the temporary project and produced byte-identical XML on two consecutive org-backed reconciliations. The checkout contains no org files. The public npm dry run used the scoped 39.8.0 archive.

## Future npm releases

Use the Publish community CLI workflow on main after incrementing package.json and the lockfile. Enter the exact version. The workflow runs the platform matrix, installs the packed CLI in a clean directory and publishes that archive to npm. It requires an npm trusted publisher for evan-hyer/sfp-community-maintenance and publish-community.yml. The upstream workflow is restricted to the original repository so this fork cannot promote upstream images.
