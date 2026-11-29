export function dockerTargets(env = process.env) {
    const project = env.COMPOSE_PROJECT_NAME || 'cenit';
    return {
        server: env.CENIT_E2E_SERVER_CONTAINER || `${project}-server-1`,
        mongo: env.CENIT_E2E_MONGO_CONTAINER || `${project}-mongo_server-1`
    };
}
