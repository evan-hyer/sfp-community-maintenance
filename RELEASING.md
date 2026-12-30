# Community releases

The public package is [@evan-hyer/sfp](https://www.npmjs.com/package/@evan-hyer/sfp). Version 39.8.0 is the first community build. Its baseline tag is sfp-v39.8.0. Keep the npm trusted publisher bound to this repository and the filename publish-community.yml.

## Ship a change

1. Merge changes to main using Conventional Commits. Use `fix:` for a patch, `feat:` for a minor and `feat!:` or a `BREAKING CHANGE:` footer for a major. For squash merges, check the final commit title. A documentation-only change normally waits for the next release.
2. [Release Please](https://github.com/evan-hyer/sfp-community-maintenance/actions/workflows/publish-community.yml) updates a release PR with the changelog, package.json, package-lock.json and .release-please-manifest.json. Review the proposed version and notes. Check the proposal matrix in the main workflow run. The bot-created PR may have no separate checks on its page.
3. Merge that PR when ready to publish. Release Please creates the GitHub release and sfp-vX.Y.Z tag. The workflow verifies the tagged commit on Windows and Linux under Node 24 and 26. It installs the archive in a clean directory and checks profile command loading and logger resolution.
4. The publish job uses npm trusted publishing with provenance. It compares the registry integrity with the tested tarball. Check the workflow summary before announcing the release.

## Recovery

- If Release Please cannot open PRs, check **Settings → Actions → General → Workflow permissions → Allow GitHub Actions to create and approve pull requests**. The workflow never approves or merges a PR. Keep default token permissions read-only.
- If a proposal or tag was missed, manually run the workflow on main with the version blank. Check the release PR still has its Release Please label.
- If a GitHub release exists but npm publishing failed, run the workflow on main with its exact version, such as `39.8.1`. The workflow reads the existing tag, checks that it belongs to main and verifies version metadata before rebuilding. An already published version is skipped. A retry cannot move latest backward.
- If npm accepted the upload but confirmation timed out, check `npm view @evan-hyer/sfp@39.8.1 dist.integrity` with the actual version before retrying. New uploads can take several minutes to appear.
- To correct a published regression, revert or fix the change through a new patch PR. Keep existing release tags and published versions intact.

The workflow only publishes the CLI to npm. Docker images have their own lifecycle.
