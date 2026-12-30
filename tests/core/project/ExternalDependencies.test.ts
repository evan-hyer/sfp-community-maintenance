import ExternalPackage2DependencyResolver from '../../../src/core/package/dependencies/ExternalPackage2DependencyResolver';
import UserDefinedExternalDependencyMap from '../../../src/core/project/UserDefinedExternalDependency';

function projectWithPinnedDependencies() {
    return {
        packageDirectories: [
            { package: 'Billing', dependencies: [{ package: 'Tax' }] },
            { package: 'Reporting', dependencies: [{ package: 'Tax' }, { package: 'Charts' }] },
        ],
        packageAliases: { Tax: '04t000000000001AAA', Charts: '04t000000000002AAA' },
    };
}

describe('Resolving dependencies pinned to subscriber version IDs', () => {
    it('resolves a shared package once and attaches installation keys to the right packages', async () => {
        const project = projectWithPinnedDependencies();
        const resolver = new ExternalPackage2DependencyResolver(null, project, 'Charts:chart-key Tax:tax-key');

        const dependencies = await resolver.resolveExternalPackage2DependenciesToVersions();

        expect(dependencies).toHaveLength(2);
        expect(dependencies).toEqual(expect.arrayContaining([
            { name: 'Tax', subscriberPackageVersionId: project.packageAliases.Tax, key: 'tax-key' },
            { name: 'Charts', subscriberPackageVersionId: project.packageAliases.Charts, key: 'chart-key' },
        ]));
        expect(project).toEqual(projectWithPinnedDependencies());
    });

    it('leaves unrelated managed packages out of a partial release', async () => {
        const project = projectWithPinnedDependencies();
        const resolver = new ExternalPackage2DependencyResolver(null, project, undefined);

        await expect(resolver.resolveExternalPackage2DependenciesToVersions(['Billing']))
            .resolves.toEqual([{ name: 'Tax', subscriberPackageVersionId: project.packageAliases.Tax }]);
    });

    it('rejects malformed installation keys without printing the supplied secret', async () => {
        const resolver = new ExternalPackage2DependencyResolver(null, projectWithPinnedDependencies(), 'private-value');
        const result = resolver.resolveExternalPackage2DependenciesToVersions();
        await expect(result).rejects.toThrow(/format/i);
        await expect(result).rejects.not.toThrow(/private-value/);
    });

    it('identifies the dependency whose alias is missing', async () => {
        const project = projectWithPinnedDependencies();
        delete project.packageAliases.Tax;
        const resolver = new ExternalPackage2DependencyResolver(null, project, undefined);

        await expect(resolver.resolveExternalPackage2DependenciesToVersions()).rejects.toThrow(/Tax.*packageAliases/);
    });
});

describe('Maintaining the external dependency map', () => {
    it('offers a placeholder per dependency, then preserves only completed entries when saved', async () => {
        const map = new UserDefinedExternalDependencyMap();
        const project = projectWithPinnedDependencies();
        const draft = await map.addDependencyEntries(project, null);
        const entries = map.fetchDependencyEntries(draft);

        expect(Object.keys(entries).sort()).toEqual(['Charts', 'Tax']);
        entries.Tax[0].package = 'Rates';
        const saved = await map.cleanupEntries(draft);

        expect(map.fetchDependencyEntries(saved)).toEqual({ Tax: [{ package: 'Rates' }] });
        expect(map.fetchDependencyEntries(draft).Charts).toBeDefined();
        expect(project).toEqual(projectWithPinnedDependencies());
    });

    it('keeps an existing version pin when another dependency is discovered', async () => {
        const map = new UserDefinedExternalDependencyMap();
        const pin = { package: 'Rates', versionNumber: '2.1.0.9' };
        const project = {
            ...projectWithPinnedDependencies(),
            plugins: { sfp: { externalDependencyMap: { Tax: [pin] } } },
        };

        const draft = await map.addDependencyEntries(project, null);

        expect(map.fetchDependencyEntries(draft).Tax).toEqual([pin]);
        expect(map.fetchDependencyEntries(draft).Charts).toBeDefined();
        expect(Object.keys(map.fetchDependencyEntries(project))).toEqual(['Tax']);
    });
});
