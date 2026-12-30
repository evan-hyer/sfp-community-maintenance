import { dumpRelease, loadConfig } from '../../../src/utils/ConfigYaml';

it('inherits release defaults while preserving YAML 1.2 names and explicit overrides', () => {
    const project = loadConfig<{ release: object }>(`
defaults: &defaults
  includeOnlyArtifacts: [on, off]
  pool: test
release:
  <<: *defaults
  pool: uat
`);
    expect(project.release).toEqual({ includeOnlyArtifacts: ['on', 'off'], pool: 'uat' });
});

it('round trips literal strings separately from unset version pins', () => {
    const definition = { artifacts: { Orders: null, Billing: 'null', Reports: '1.2.3-4' } };
    const yaml = dumpRelease(definition);
    expect(yaml).toContain('Orders: ~');
    expect(loadConfig(yaml)).toEqual(definition);
});
