import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import BatchingTopoSort from '../../../src/impl/parallelBuilder/BatchingTopoSort';
import BuildCollections from '../../../src/impl/parallelBuilder/BuildCollections';
import DependencyHelper from '../../../src/impl/parallelBuilder/DependencyHelper';

describe('Scheduling a partial project build', () => {
    let project: string;
    beforeEach(() => {
        project = mkdtempSync(join(tmpdir(), 'sfp-build-'));
        const packageDirectories = [
            { package: 'App', dependencies: [{ package: 'UI' }, { package: 'API' }] },
            { package: 'UI', dependencies: [{ package: 'Core' }], buildCollection: ['App'] },
            { package: 'API', dependencies: [{ package: 'Core' }, { package: 'Managed' }], buildCollection: ['UI'] },
            { package: 'Core' },
            { package: 'Reports', dependencies: [{ package: 'API' }] },
        ];
        writeFileSync(join(project, 'sfdx-project.json'), JSON.stringify({ packageDirectories }));
    });
    afterEach(() => rmSync(project, { recursive: true, force: true }));

    it('waits for both independent branches before starting the app', () => {
        const selected = ['App', 'UI', 'API', 'Core'];
        const graph = DependencyHelper.getChildsOfAllPackages(project, selected);
        const batches = new BatchingTopoSort().sort(graph);

        expect(batches.map(batch => batch.slice().sort())).toEqual([['Core'], ['API', 'UI'], ['App']]);
    });

    it('waits only for project dependencies included in this build', () => {
        const parents = DependencyHelper.getParentsOfAllPackages(project, ['Core', 'API', 'App']);

        expect(parents).toEqual({ Core: [], API: ['Core'], App: ['API'] });
    });

    it('includes transitively connected collection members without following ordinary dependencies', () => {
        const collections = new BuildCollections(project);

        expect(collections.listPackagesInCollection('App').sort()).toEqual(['API', 'App', 'UI']);
    });
});

describe('Invalid build plans', () => {
    it('rejects a partial result when a disconnected cycle remains', () => {
        const graph = { Core: [], API: ['UI'], UI: ['API'] };
        expect(() => new BatchingTopoSort().sort(graph)).toThrow(/cycle/i);
    });

    it('rejects a dependent missing from the plan', () => {
        expect(() => new BatchingTopoSort().sort({ Core: ['Unknown'] })).toThrow(/missing package/i);
    });
});
