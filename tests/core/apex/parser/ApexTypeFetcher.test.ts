import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import ApexTypeFetcher from '../../../../src/core/apex/parser/ApexTypeFetcher';

it('keeps test classes, interfaces and malformed files out of deployable production classes', () => {
    const dir = mkdtempSync(join(tmpdir(), 'sfp Apex '));
    try {
        writeFileSync(join(dir, 'Orders.cls'), 'public class Orders {}');
        writeFileSync(join(dir, 'OrdersTest.cls'), '@isTest private class OrdersTest { @isTest static void works() {} }');
        writeFileSync(join(dir, 'Contract.cls'), 'public interface Contract { void run(); }');
        writeFileSync(join(dir, 'Broken.cls'), 'public class {');

        const parser = new ApexTypeFetcher(dir);
        const result = parser.getClassesClassifiedByType();

        expect(parser.getTestClasses()).toEqual(['OrdersTest']);
        expect(parser.getClassesOnlyExcludingTestsAndInterfaces()).toEqual(['Orders']);
        expect(result.interface.map(file => file.name)).toEqual(['Contract']);
        expect(result.parseError.map(file => file.name)).toEqual(['Broken']);
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
});
