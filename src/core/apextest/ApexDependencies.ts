import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const windows = process.platform === 'win32';

async function javaExecutable(): Promise<string> {
    const binary = windows ? 'java.exe' : 'java';
    if (process.env.JAVA_HOME) {
        const java = path.join(process.env.JAVA_HOME, 'bin', binary);
        if (existsSync(java)) return java;
    }

    if (windows) {
        // Preserve registry-only JDK/JRE installs without passing arguments through cmd.exe.
        const reg = path.join(process.env.SystemRoot || 'C:/Windows', 'System32', 'reg.exe');
        for (const view of ['64', '32']) {
            const { stdout } = await run(reg, ['query', 'HKLM\\SOFTWARE\\JavaSoft', '/s', '/v', 'JavaHome', '/reg:' + view],
                { windowsHide: true }).catch(() => ({ stdout: '' }));
            for (const match of stdout.matchAll(/^\s*JavaHome\s+REG_SZ\s+(.+)$/gim)) {
                const java = path.join(match[1].trim(), 'bin', binary);
                if (existsSync(java)) return java;
            }
        }
    }
    return binary;
}

export async function apexDependencies(project: string): Promise<{ name: string; dependencies: string[] }[]> {
    // Loading ApexLink's JS wrapper eagerly probes the Windows registry even for --help.
    const jars = path.join(path.dirname(require.resolve('@flxbl-io/apexlink/package.json')), 'jars', '*');
    const { stdout } = await run(await javaExecutable(), [
        '-cp', jars, 'io.github.apexdevtools.apexls.DependencyReport', '-f', 'json', '-w', project,
    ], { windowsHide: true, maxBuffer: 128 * 1024 * 1024 });
    return JSON.parse(stdout).dependencies;
}
