# sfp Community Maintenance

[![npm version](https://img.shields.io/npm/v/@evan-hyer/sfp.svg)](https://www.npmjs.com/package/@evan-hyer/sfp)
[![Release workflow](https://github.com/evan-hyer/sfp-community-maintenance/actions/workflows/publish-community.yml/badge.svg?branch=main)](https://github.com/evan-hyer/sfp-community-maintenance/actions/workflows/publish-community.yml)
[![License MIT](https://img.shields.io/badge/license-MIT-green.svg)](https://github.com/evan-hyer/sfp-community-maintenance/blob/main/LICENSE)

sfp is a command-line tool for modular Salesforce projects. Build versioned artifacts from code and metadata, validate changes against a Salesforce org, and deploy the same artifacts across environments.

This repository independently maintains a fork of [flxbl's sfp Community Edition](https://github.com/flxbl-io/sfp). The May 2026 sunset notice applied to the upstream project. This fork publishes **[@evan-hyer/sfp](https://www.npmjs.com/package/@evan-hyer/sfp)** and maintains the [logger](vendor/sfp-logger) and [profile tools](vendor/sfprofiles) in this repository.

## Install and verify

Use Node.js 24 or newer with npm. CI tests Node.js 24 and 26 on Windows and Linux.

~~~sh
npm install --global @evan-hyer/sfp@latest
sfp --version
sfp --help
~~~

If you installed the upstream package globally, run `npm uninstall --global @flxbl-io/sfp` before installing this fork. Both packages provide the `sfp` executable. On Windows, use `npm.cmd` and `sfp.cmd` if PowerShell blocks script execution.

For reproducible CI builds, pin a tested release in your project and commit the lockfile. For example, to use [39.8.2](https://github.com/evan-hyer/sfp-community-maintenance/releases/tag/sfp-v39.8.2), which updated Salesforce, oclif, Apex, TypeScript, and Jest dependencies, run

~~~sh
npm install --save-dev --save-exact @evan-hyer/sfp@39.8.2
npx sfp --version
~~~

Run `npm ci` in CI before using `npx sfp`.

## Work with a Salesforce project

From the directory containing `sfdx-project.json`, use the installed CLI's help to check the flags for your version. These examples display help without changing your project or org.

~~~sh
sfp build --help
sfp validate --help
sfp profile:retrieve --help
sfp release --help
~~~

For commands that connect to an org, authenticate with the [Salesforce CLI](https://developer.salesforce.com/tools/salesforcecli) first. For example, `sf org login web --alias my-dev` opens a browser to sign in. Use the alias when selecting the target org.

### Apex test impact analysis

ApexLink requires Java 21 or newer. Set `JAVA_HOME` to the JDK directory when using impact analysis or running its integration test. If analysis fails, sfp selects all test classes in the package. General commands such as `sfp --help` do not require Java.

## Build and test from source

Run these commands from the repository root. The local entry point runs your build without replacing a global installation.

~~~sh
npm ci
npm run build
node bin/run --version
node bin/run profile:retrieve --help
node --test tests/local-modules.cjs
node --test .github/scripts/resolve-release.test.cjs
npm test
~~~

The Node.js tests check the bundled modules and release selection. The Jest suite runs with coverage. See the [validation workflow](.github/workflows/review.yml) for the full test matrix.

## Run a published version in Docker

Both Dockerfiles install sfp from npm. Set `SFP_VERSION` to the release you want to test. From the repository root, build the Lite image for the CLI alone or the full image for Salesforce CLI and additional plugins.

~~~sh
docker build -f dockerfiles/sfp-lite.Dockerfile --build-arg SFP_VERSION=39.8.2 -t sfp-lite:39.8.2 .
docker run --rm sfp-lite:39.8.2 sfp --version

docker build -f dockerfiles/sfp.Dockerfile --build-arg SFP_VERSION=39.8.2 -t sfp-full:39.8.2 .
docker run --rm sfp-full:39.8.2 sfp profile:retrieve --help
~~~

These commands check the published package. Use the source instructions above to test local edits.

## Releases

Release Please uses conventional commits on `main` to propose version and [changelog](CHANGELOG.md) updates in a pull request. Merging that PR creates a [GitHub release](https://github.com/evan-hyer/sfp-community-maintenance/releases) tagged `sfp-v<version>`.

The [publish workflow](.github/workflows/publish-community.yml) validates the tagged commit on Windows and Linux, installs the npm archive in a clean project, and checks logger resolution and profile command help. It publishes that same archive publicly with provenance and verifies its SHA-512 checksum against npm.

## License

[MIT](LICENSE). Copyright 2024 flxbl.io.
