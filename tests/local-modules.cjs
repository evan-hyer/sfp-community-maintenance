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

test('merge updates a singleton application and sorts new entries', async () => {
    const profile = { applicationVisibilities: { application: 'B', visible: false } };
    const apps = [{ application: 'A', visible: true }, { application: 'B', visible: true }];
    const result = await new Merge().mergeProfile(profile, { applicationVisibilities: apps });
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
    const fields = Array.from({ length: 420 }, (_, i) => ({ name: 'PermissionsManageServiceConsoleConfiguration' + i }));
    let page = 0;
    const retriever = new Retriever({
        sobject: () => ({ describe: async () => ({ fields }) }),
        query: async query => {
            assert.ok(encodeURIComponent(query).length < 16000, 'request exceeds the simulated URI limit');
            page++;
            const names = query.match(/PermissionsManageServiceConsoleConfiguration\d+/g);
            const records = ['a', 'b'].map(Id => ({
                Id, ...Object.fromEntries(names.map(name => [name, Id === 'a']))
            }));
            return { done: true, records: page % 2 ? records : records.reverse() };
        }
    });
    const result = await retriever.fetchPermissionsWithValue(['Admin', 'Standard']);
    assert.deepEqual(result.map(row => row.Id).sort(), ['a', 'b']);
    for (const row of result) {
        for (const { name } of fields) assert.equal(row[name], row.Id === 'a');
    }
});

const ProfileWriter = require('../vendor/sfprofiles/lib/impl/metadata/writer/profileWriter').default;
const { parseStringPromise } = require('xml2js');

// Exercise the same singleton XML representation that is read from a project.
async function mergeXml(xml, changes) {
    const writer = new ProfileWriter();
    const local = await parseStringPromise(xml, { explicitArray: false });
    const merged = await new Merge().mergeProfile(writer.toProfile(local.Profile), changes);
    return writer.toXml(merged);
}

for (const [section, key, revoked, granted] of [
    ['classAccesses', 'apexClass', 'RefundController', 'OrderController'],
    ['pageAccesses', 'apexPage', 'RefundPage', 'OrderPage'],
    ['userPermissions', 'name', 'ModifyAllData', 'RunReports'],
    ['customPermissions', 'name', 'ApproveRefunds', 'ReadOrders'],
    ['customMetadataTypeAccesses', 'name', 'Finance__mdt', 'Inventory__mdt'],
    ['customSettingAccesses', 'name', 'Billing__c', 'Shipping__c'],
    ['flowAccesses', 'flow', 'AuthorizePayment', 'ViewPayment'],
    ['externalDataSourceAccesses', 'externalDataSource', 'Payroll', 'Catalog'],
]) {
    test(section + ' - apply revocations and grants exactly once across repeated merges', async () => {
        const original = '<Profile><' + section + '><' + key + '>' + revoked + '</' + key +
            '><enabled>true</enabled></' + section + '></Profile>';
        const changes = { [section]: [{ [key]: granted, enabled: true }, { [key]: revoked, enabled: false }] };
        const first = await mergeXml(original, changes);
        const second = await mergeXml(first, changes);
        const { Profile } = await parseStringPromise(second, { explicitArray: false });
        const entries = Profile[section].map(entry => [entry[key], entry.enabled]);
        assert.deepEqual(entries.sort(), [[revoked, 'false'], [granted, 'true']].sort());
        assert.equal(second, first);
    });
}

test('changing one field leaves unrelated account access and profile descriptions intact', async () => {
    const xml = await mergeXml(`<Profile>
        <description>Support &amp; Billing</description>
        <fieldPermissions><field>Account.Phone</field><editable>true</editable><readable>true</readable></fieldPermissions>
        <fieldPermissions><field>Account.Website</field><editable>true</editable><readable>true</readable></fieldPermissions>
    </Profile>`, { fieldPermissions: [{ field: 'Account.Phone', editable: false, readable: true }] });
    const { Profile } = await parseStringPromise(xml, { explicitArray: false });
    assert.equal(Profile.description, 'Support & Billing');
    assert.deepEqual(Profile.fieldPermissions, [
        { field: 'Account.Phone', editable: 'false', readable: 'true' },
        { field: 'Account.Website', editable: 'true', readable: 'true' },
    ]);
});

test('replacing Account layouts keeps Contact and distinct record type assignments', async () => {
    const contact = { layout: 'Contact-Support' };
    const account = [
        { layout: 'Account-Service', recordType: 'Account.Business' },
        { layout: 'Account-Service', recordType: 'Account.Consumer' },
    ];
    const result = await new Merge().mergeProfile(
        { layoutAssignments: [contact, { layout: 'Account-Legacy' }] },
        { layoutAssignments: account }
    );
    assert.equal(result.layoutAssignments.length, 3);
    assert.deepEqual(new Set(result.layoutAssignments), new Set([contact, ...account]));
});

function profileProject(t, profile) {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'sfp profile '));
    t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
    const source = path.join(cwd, 'force-app', 'main', 'default');
    for (const dir of ['profiles', 'classes']) fs.mkdirSync(path.join(source, dir), { recursive: true });
    fs.writeFileSync(path.join(cwd, 'sfdx-project.json'), JSON.stringify({
        packageDirectories: [{ path: 'force-app', default: true }], sourceApiVersion: '64.0'
    }));
    fs.writeFileSync(path.join(source, 'classes', 'Orders.cls'), 'public class Orders {}');
    fs.writeFileSync(path.join(source, 'classes', 'Orders.cls-meta.xml'),
        '<ApexClass xmlns="http://soap.sforce.com/2006/04/metadata"><apiVersion>64.0</apiVersion><status>Active</status></ApexClass>');
    const filename = 'Support.profile-meta.xml';
    const input = path.join(source, 'profiles', filename);
    fs.writeFileSync(input, profile);
    const output = path.join(cwd, 'clean', filename);
    const result = require('node:child_process').spawnSync(process.execPath, [
        path.resolve(__dirname, '../bin/run'), 'profile:reconcile', '--sourceonly',
        '-f', 'force-app', '-n', 'Support', '-d', 'clean'
    ], { cwd, encoding: 'utf8', timeout: 60000 });
    if (result.error) throw result.error;
    assert.equal(fs.readFileSync(input, 'utf8'), profile, 'destination mode must preserve source XML');
    return { status: result.status, log: result.stdout + result.stderr, output };
}

test('offline reconciliation retains only locally available classes without requiring an org', async t => {
    const result = profileProject(t, `<Profile xmlns="http://soap.sforce.com/2006/04/metadata">
        <classAccesses><apexClass>Orders</apexClass><enabled>true</enabled></classAccesses>
        <classAccesses><apexClass>DeletedClass</apexClass><enabled>true</enabled></classAccesses>
    </Profile>`);
    assert.equal(result.status, 0, result.log);
    const { Profile } = await parseStringPromise(fs.readFileSync(result.output, 'utf8'));
    assert.deepEqual(Profile.classAccesses, [{ apexClass: ['Orders'], enabled: ['true'] }]);
});

test('invalid profile XML fails the command with the affected filename and no output', t => {
    const result = profileProject(t, '<Profile><classAccesses></Profile>');
    assert.notEqual(result.status, 0, result.log);
    assert.match(result.log, /Support\.profile-meta\.xml/);
    assert.equal(fs.existsSync(result.output), false);
});

test('CLI version works without Java or deprecated shell invocation', () => {
    const { execFileSync } = require('node:child_process');
    const output = execFileSync(process.execPath, ['--throw-deprecation', require.resolve('../bin/run'), '--version'], {
        env: { ...process.env, JAVA_HOME: '', PATH: '' }, encoding: 'utf8', timeout: 60000,
    });
    assert.ok(output.includes(require('../package.json').version));
});

test('ApexLink reads dependencies from a project with spaces and shell metacharacters', {
    skip: !process.env.CI && !process.env.JAVA_HOME && require('node:child_process').spawnSync('java', ['-version']).error?.code === 'ENOENT',
}, async t => {
    const { apexDependencies } = require('../lib/core/apextest/ApexDependencies');
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sfp & apex-'));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    fs.mkdirSync(path.join(root, 'force-app'));
    fs.writeFileSync(path.join(root, 'sfdx-project.json'), JSON.stringify({
        packageDirectories: [{ path: 'force-app', default: true }], sourceApiVersion: '60.0',
    }));
    fs.writeFileSync(path.join(root, 'force-app', 'Invoice.cls'), 'public class Invoice {}');
    fs.writeFileSync(path.join(root, 'force-app', 'Billing.cls'), 'public class Billing { public Invoice item; }');
    const report = await apexDependencies(root);
    assert.ok(report.find(entry => entry.name === 'Billing')?.dependencies.includes('Invoice'), JSON.stringify(report));
});

test('failed Apex analysis selects all tests instead of silently skipping them', async () => {
    const Fetcher = require('../lib/core/apextest/ImpactedApexTestClassFetcher').default;
    const pkg = { apexTestClassses: ['InvoiceTest', 'BillingTest'], workingDirectory: os.tmpdir(), packageDirectory: 'bad\0path' };
    const fetcher = new Fetcher(pkg, [], { log() {} });
    assert.deepEqual(await fetcher.getImpactedTestClasses(), pkg.apexTestClassses);
});
