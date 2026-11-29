import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dockerTargets } from './docker_targets.mjs';

export function verifyJourneyDatabase(mode, cleanedUp, ...criteria) {
    // Do not boot Rails: verification should not initialize or mutate fixtures.
    const query = readFileSync(new URL('../verify_journey_mongo.rb', import.meta.url), 'utf8');
    const result = execFileSync('docker', [
        'exec', '-i', dockerTargets().server, 'bundle', 'exec', 'ruby', '-',
        mode, cleanedUp ? '1' : '0', ...criteria
    ], { input: query, encoding: 'utf8', timeout: 20000 });
    console.log(result.trim());
}
