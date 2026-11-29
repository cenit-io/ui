// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { verifyJourneyDatabase } from './verify_journey_db.mjs';

vi.mock('node:child_process', () => {
    const execFileSync = vi.fn();
    return { execFileSync, default: { execFileSync } };
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
});

describe('UI journey database verification', () => {
    it('queries the selected container without booting Rails', () => {
        vi.stubEnv('CENIT_E2E_SERVER_CONTAINER', 'isolated-server');
        vi.mocked(execFileSync).mockReturnValue('PASSED');
        vi.spyOn(console, 'log').mockImplementation(() => {});

        verifyJourneyDatabase('contact', false, 'E2E', 'Contact', 'Alice');

        expect(execFileSync).toHaveBeenCalledWith('docker', [
            'exec', '-i', 'isolated-server', 'bundle', 'exec', 'ruby', '-',
            'contact', '0', 'E2E', 'Contact', 'Alice'
        ], expect.objectContaining({ input: expect.stringContaining("require 'mongo'") }));
    });

    it('fails the journey when database verification fails', () => {
        vi.mocked(execFileSync).mockImplementation(() => { throw new Error('Record still exists'); });
        expect(() => verifyJourneyDatabase('contact', true, 'E2E', 'Contact', 'Alice'))
            .toThrow('Record still exists');
    });
});
