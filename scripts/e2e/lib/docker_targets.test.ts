import { describe, expect, it } from 'vitest';
import { dockerTargets } from './docker_targets.mjs';

describe('E2E Docker targets', () => {
    it('keeps the usual Compose defaults', () => {
        expect(dockerTargets({})).toEqual({ server: 'cenit-server-1', mongo: 'cenit-mongo_server-1' });
    });

    it('targets the isolated project unless a service is explicitly overridden', () => {
        expect(dockerTargets({ COMPOSE_PROJECT_NAME: 'cenit-slim', CENIT_E2E_SERVER_CONTAINER: 'custom-server' }))
            .toEqual({ server: 'custom-server', mongo: 'cenit-slim-mongo_server-1' });
    });
});
