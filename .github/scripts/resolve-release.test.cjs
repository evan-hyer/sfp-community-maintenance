const test = require('node:test');
const assert = require('node:assert/strict');
const { resolveTag, isPublished } = require('./resolve-release.cjs');

const registry = {
    'dist-tags': { latest: '39.9.2' },
    versions: { '39.8.0': {}, '39.9.2': {} },
};

test('automatic releases and manual retries resolve to the same community tag', () => {
    const expected = { tag: 'sfp-v39.10.0', version: '39.10.0' };
    assert.deepEqual(resolveTag(expected.tag), expected);
    assert.deepEqual(resolveTag('', expected.version), expected);
});

test('upstream tags, prereleases and arbitrary refs cannot select a package for publication', () => {
    for (const tag of ['v40.0.0', 'sfp-v40.0.0-beta.1', 'main', 'sfp-v1.02.3', 'sfp-v1.2.3^{tree}']) {
        assert.throws(() => resolveTag(tag));
    }
    assert.throws(() => resolveTag('', '1.2.3\nsha=bad'));
});

test('retrying a published version succeeds without disturbing a newer latest tag', () => {
    assert.equal(isPublished(registry, '39.8.0'), true);
    assert.equal(isPublished(registry, '39.9.2'), true);
});

test('allow a new stable version but refuse a downgrade or incomplete registry data', () => {
    for (const version of ['39.9.3', '39.10.0', '40.0.0']) assert.equal(isPublished(registry, version), false);
    assert.throws(() => isPublished(registry, '39.9.1'), /backward/);
    assert.throws(() => isPublished({}, '40.0.0'), /Missing/);
});
