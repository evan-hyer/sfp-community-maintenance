import { CORE_SCHEMA, dump, load, mergeTag, visit } from 'js-yaml';

// YAML 1.2 keeps values such as "on" and "off" as strings. Existing project
// and release files also use the optional merge key to inherit defaults.
const schema = CORE_SCHEMA.withTags(mergeTag);

export function loadConfig<T>(contents: string): T {
    return load(contents, { schema }) as T;
}

export function dumpRelease(definition: unknown): string {
    return dump(definition, {
        transform: documents => visit(documents, node => {
            if (node.kind === 'scalar' && node.tag === 'tag:yaml.org,2002:null') node.value = '~';
        }),
    });
}
