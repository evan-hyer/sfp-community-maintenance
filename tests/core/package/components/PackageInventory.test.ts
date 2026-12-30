import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import MetadataCount from '../../../../src/core/package/components/MetadataCount';
import PackageToComponent from '../../../../src/core/package/components/PackageToComponent';

describe('Package inventory', () => {
    let project: string;
    let source: string;
    beforeEach(() => {
        project = mkdtempSync(join(tmpdir(), 'sfp inventory '));
        source = join(project, 'billing', 'main', 'default');
        mkdirSync(join(source, 'classes'), { recursive: true });
        mkdirSync(join(source, 'permissionsets'));
    });
    afterEach(() => rmSync(project, { recursive: true, force: true }));

    it('pairs an Apex source file and descriptor while retaining standalone metadata', async () => {
        const apex = join(source, 'classes', 'Invoice.cls');
        const permissionSet = join(source, 'permissionsets', 'InvoiceReader.permissionset-meta.xml');
        const namespace = 'http://soap.sforce.com/2006/04/metadata';
        writeFileSync(apex, 'public class Invoice {}');
        writeFileSync(apex + '-meta.xml', `<ApexClass xmlns="${namespace}"><apiVersion>64.0</apiVersion><status>Active</status></ApexClass>`);
        writeFileSync(permissionSet, `<PermissionSet xmlns="${namespace}"><label>Invoice reader</label></PermissionSet>`);

        const components = new PackageToComponent('Billing', source).generateComponents();

        expect(components).toHaveLength(2);
        expect(components).toEqual(expect.arrayContaining([
            expect.objectContaining({ fullName: 'Invoice', type: 'ApexClass', package: 'Billing', files: [apex + '-meta.xml'] }),
            expect.objectContaining({ fullName: 'InvoiceReader', type: 'PermissionSet', package: 'Billing', files: [permissionSet] }),
        ]));
        await expect(MetadataCount.getMetadataCount(project, 'billing')).resolves.toBe(2);
    });

    it('does not count metadata outside the selected source directory', async () => {
        writeFileSync(join(project, 'Other.cls-meta.xml'), '<ApexClass/>');
        await expect(MetadataCount.getMetadataCount('', source)).resolves.toBe(0);
    });
});
