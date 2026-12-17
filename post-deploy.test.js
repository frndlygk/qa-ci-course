const request = require('supertest');

const target = process.env.BASE_URL;
const xApiKey = process.env.API_KEY || '';

if (!target) {
  throw new Error('BASE_URL is absent');
}

describe('Post deploy tests', () => {
    test('GET /health returns status ok', async () => {
        const res = await request(target).get('/health');
        expect(res.statusCode).toBe(200);
        const expectedEnv = process.env.EXPECTED_ENV;
        const expectedVersion = process.env.EXPECTED_VERSION;
        const expectedPriority = process.env.FEATURE_PRIORITY_TASKS;
        expect(res.body.env).toBe(expectedEnv);
        expect(res.body.version).toBe(expectedVersion);
        expect(String(res.body.features.priorityTasks)).toBe(expectedPriority);
    });

    test('GET /tasks without API key', async() => {
        const res = await request(target).get('/tasks');
        expect(res.statusCode).toBe(401);
        expect(res.body).toMatchObject({error: expect.any(String)});
    });

    test('Synthetic CRUD', async() => {
        let createdId;
        try {
        const title = `[SYNTHETIC SMOKE] ${Date.now()}`;
        const create = await request(target).post('/tasks').send({
            title: title,
            done: false,
            priority: 'high'
        }).set('x-api-key', xApiKey);
        expect(create.statusCode).toBe(201);
        createdId = create.body.id;

        const read = await request(target).get('/tasks?priority=high').set('x-api-key', xApiKey);
        expect(read.statusCode).toBe(200);
        expect(read.body.some(item => item.id === createdId && item.title === title)).toBe(true);
    }
    finally {
        if (createdId !== null) {
        const clear = await request(target).delete(`/tasks/${createdId}`).set('x-api-key', xApiKey);
        expect(clear.statusCode).toBe(204);
    }}
    });
});
