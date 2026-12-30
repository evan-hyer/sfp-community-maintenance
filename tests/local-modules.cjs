const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const test = require('node:test');
const { FileLogger, LoggerLevel } = require('@flxbl-io/sfp-logger');
const Cache = require('../vendor/sfprofiles/lib/utils/sqlitekv').default;
const Merge = require('../vendor/sfprofiles/lib/impl/source/profileMerge').default;

test('file logging removes terminal colors and appends lines', t => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sfp-log-'));
    t.after(() => fs.rmSync(dir, { recursive: true }));
    const file = path.join(dir, 'out.log');
    const logger = new FileLogger(file);
    logger.log('\x1b[31mred\x1b[0m', LoggerLevel.ERROR);
    logger.log('next', LoggerLevel.INFO);
    assert.equal(fs.readFileSync(file, 'utf8'), ['red', 'next', ''].join(os.EOL));
});

test('profile cache handles misses and replaces existing JSON', t => {
    const cache = new Cache(':memory:');
    cache.init();
    t.after(() => cache.sqlite.close());
    assert.equal(cache.get('p'), null);
    cache.set('p', { enabled: false });
    cache.set('p', { enabled: true });
    assert.deepEqual(cache.get('p'), { enabled: true });
});

test('merge updates a singleton application and sorts new entries', () => {
    const profile = { applicationVisibilities: { application: 'B', visible: false } };
    const apps = [{ application: 'A', visible: true }, { application: 'B', visible: true }];
    const result = Merge.prototype.mergeApps(profile, apps);
    assert.deepEqual(result.applicationVisibilities.map(a => [a.application, a.visible]), [['A', true], ['B', true]]);
});

test('nested report names use Salesforce separators on both platforms', () => {
    const MetadataFiles = require('../vendor/sfprofiles/lib/impl/metadata/metadataFiles').default;
    for (const separator of ['/', '\\']) {
        const file = ['reports', 'Finance', 'Annual', 'Sales.report-meta.xml'].join(separator);
        assert.equal(MetadataFiles.getMemberNameFromFilepath(file, 'Report'), 'Finance/Annual/Sales');
    }
});
test('large profile queries combine permission batches by Id regardless of row order', async () => {
    const Retriever = require('../vendor/sfprofiles/lib/impl/metadata/retriever/profileRetriever').default;
    const fields = Array.from({ length: 165 }, (_, i) => ({ name: 'Permissions' + i }));
    const queries = [];
    const retriever = new Retriever({
        sobject: () => ({ describe: async () => ({ fields }) }),
        query: async query => {
            queries.push(query);
            const names = query.match(/Permissions\d+/g);
            const records = ['a', 'b'].map(Id => ({
                Id, ...Object.fromEntries(names.map(name => [name, Id === 'a']))
            }));
            return { done: true, records: queries.length % 2 ? records : records.reverse() };
        }
    });
    const result = await retriever.fetchPermissionsWithValue(['Admin', 'Standard']);
    assert.equal(queries.length, 3);
    for (const row of result) {
        for (const { name } of fields) assert.equal(row[name], row.Id === 'a');
    }
});
