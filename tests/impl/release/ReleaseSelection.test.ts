import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { VoidLogger } from '@flxbl-io/sfp-logger';
import { ReleaseConfigAggregator } from '../../../src/impl/release/ReleaseConfigAggregator';
import ReleaseConfigLoader from '../../../src/impl/release/ReleaseConfigLoader';
import ReleaseDefinitionLoader from '../../../src/impl/release/ReleaseDefinitionLoader';

let directory: string;

beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'sfp release '));
});

afterEach(() => rmSync(directory, { recursive: true, force: true }));

function writeFixture(name: string, contents: string): string {
    const file = join(directory, name);
    writeFileSync(file, contents);
    return file;
}

describe('Local release definitions', () => {
    it('loads an absolute path and expands short package IDs without changing existing 18-character IDs', async () => {
        const file = writeFixture('release.yml', `
release: Winter
artifacts:
  Billing: 1.2.3-4
packageDependencies:
  Tax: 04tAB0000000000
  Rates: 04t000000000001AAA
`);

        const release = await ReleaseDefinitionLoader.loadReleaseDefinition(file);

        expect(release.artifacts).toEqual({ Billing: '1.2.3-4' });
        expect(release.packageDependencies).toEqual({ Tax: '04tAB0000000000YAA', Rates: '04t000000000001AAA' });
    });

    it.each([
        ['release: Winter', /artifacts/],
        ['release: Winter\nartifacts: {}\npackageDependencies: { Tax: 05i000000000001 }', /packageDependencies\/Tax/],
        ['release: Winter\nartifacts: {}\nbaselineOrg: uat', /skipIfAlreadyInstalled/],
    ] as const)('reports invalid input in %s', async (contents, reason) => {
        const file = writeFixture('release.yml', contents);
        await expect(ReleaseDefinitionLoader.loadReleaseDefinition(file)).rejects.toThrow(reason);
    });

    it('distinguishes missing files from schema errors', async () => {
        await expect(ReleaseDefinitionLoader.loadReleaseDefinition(join(directory, 'missing.yml')))
            .rejects.toThrow(/Unable to read the release definition/);
    });
});

describe('Release package selection', () => {
    beforeEach(() => {
        writeFixture('sfdx-project.json', JSON.stringify({
            packageDirectories: [
                { path: 'shared', package: 'Shared', versionNumber: '1.0.0.NEXT' },
                { path: 'billing', package: 'Billing', versionNumber: '1.0.0.NEXT' },
                { path: 'reports', package: 'Reports', versionNumber: '1.0.0.NEXT' },
                { path: 'unpackaged', default: true },
            ],
        }));
    });

    it('combines overlapping release streams once and ignores unpackaged directories', () => {
        const streams = new ReleaseConfigAggregator(new VoidLogger());
        streams.addReleaseConfig(writeFixture('billing.yml', 'excludeArtifacts: [Reports]'));
        streams.addReleaseConfigs([
            writeFixture('reports.yml', 'includeOnlyArtifacts: [Shared, Reports]'),
            writeFixture('empty.yml', 'includeOnlyArtifacts: []'),
        ]);

        expect(streams.getAllPackages(directory).sort()).toEqual(['Billing', 'Reports', 'Shared']);
    });

    it('adds explicitly requested dependencies only when a matching artifact exists', () => {
        const file = writeFixture('billing.yml', 'includeOnlyArtifacts: [Billing]\ndependencyOn: [Shared]');
        const missing = writeFixture('other.yml', 'includeOnlyArtifacts: [Other]\ndependencyOn: [Shared]');

        expect(new ReleaseConfigLoader(new VoidLogger(), file).getPackagesAsPerReleaseConfig(directory))
            .toEqual(['Billing']);
        expect(new ReleaseConfigLoader(new VoidLogger(), file, true).getPackagesAsPerReleaseConfig(directory).sort())
            .toEqual(['Billing', 'Shared']);
        expect(new ReleaseConfigLoader(new VoidLogger(), missing, true).getPackagesAsPerReleaseConfig(directory))
            .toEqual([]);
    });

    it.each([
        ['includeOnlyArtifacts: Billing', /includeOnlyArtifacts/],
        ['includeOnlyArtifacts: [Billing]\nexcludeArtifacts: [Reports]', /excludeArtifacts/],
        ['includeOnlyPackageDependencies: [Tax]\nexcludePackageDependencies: [Rates]', /excludePackageDependencies/],
        ['releasedefinitionProperties: { baselineOrg: uat }', /skipIfAlreadyInstalled/],
    ] as const)('rejects an ambiguous or invalid release selection in %s', (contents, reason) => {
        const file = writeFixture('invalid.yml', contents);
        expect(() => new ReleaseConfigLoader(new VoidLogger(), file)).toThrow(reason);
    });
});
