const { execFileSync } = require('node:child_process');
const { appendFileSync } = require('node:fs');

function resolveTag(tag, retryVersion) {
    const requested = retryVersion ? 'sfp-v' + retryVersion : tag;
    const match = /^sfp-v((?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*))$/.exec(requested);
    if (!match) throw new Error('Expected a stable sfp-vMAJOR.MINOR.PATCH release');
    return { tag: requested, version: match[1] };
}

function isPublished(metadata, version) {
    if (metadata.versions?.[version]) return true;
    const latest = metadata['dist-tags']?.latest;
    if (!latest) throw new Error('Missing npm latest tag');
    const current = resolveTag('', latest).version.split('.').map(Number);
    const next = version.split('.').map(Number);
    for (let i = 0; i < current.length; i++) {
        if (current[i] < next[i]) return false;
        if (current[i] > next[i]) break;
    }
    throw new Error('Refusing to move npm latest backward from ' + latest);
}

async function main() {
    const run = (program, ...args) => execFileSync(program, args, { encoding: 'utf8' }).trim();
    const { tag, version } = resolveTag(process.env.RELEASE_TAG, process.env.RETRY_VERSION);
    const release = JSON.parse(run('gh', 'release', 'view', tag, '--json', 'isDraft,isPrerelease,tagName'));
    if (release.isDraft || release.isPrerelease || release.tagName !== tag) throw new Error('Expected a published stable GitHub release');
    const sha = run('git', 'rev-parse', '--verify', 'refs/tags/' + tag + '^{commit}');
    run('git', 'merge-base', '--is-ancestor', sha, 'origin/main');
    const read = file => JSON.parse(run('git', 'show', sha + ':' + file));
    const pkg = read('package.json');
    const lock = read('package-lock.json');
    if (pkg.name !== '@evan-hyer/sfp' || pkg.version !== version || lock.version !== version ||
        lock.packages[''].version !== version || read('.release-please-manifest.json')['.'] !== version) {
        throw new Error('Tag, package, lockfile and Release Please manifest must agree');
    }
    const response = await fetch('https://registry.npmjs.org/@evan-hyer%2fsfp', { signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error('npm registry returned ' + response.status);
    const published = isPublished(await response.json(), version);
    appendFileSync(process.env.GITHUB_OUTPUT, 'version=' + version + '\nsha=' + sha + '\npublished=' + published + '\n');
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, tag + ' at ' + sha + (published ? ' is already published. Skipping npm.' : ' is ready for verification.') + '\n');
}

module.exports = { resolveTag, isPublished };
if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
