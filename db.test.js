const pg = require('pg');
const { Client } = pg;
const request = require('supertest');

const target = process.env.BASE_URL;
const xApiKey = process.env.API_KEY || '';
const dbUrl = process.env.DATABASE_URL; 

if (!target) {
  throw new Error('BASE_URL is absent');
}

if (!dbUrl) {
  throw new Error('DATABASE_URL is absent');
}

const client = new Client({
  connectionString: dbUrl,
});

beforeAll(async() => {
    await client.connect();
});

afterAll(async() => {
    await client.end();
});

beforeEach(async() => {
  const res = await request(target).post('/reset');
  expect(res.statusCode).toBe(204);
});

describe('DB tests', () => {
    test('GET /health returns ok', async() => {
        const res = await request(target).get('/health');
        expect(res.statusCode).toBe(200);
        expect(res.body.storage).toEqual('postgres');
    });

    test('POST /tasks creates task in table tasks', async() => {
      const res = await request(target).post('/tasks')
      .set('x-api-key', xApiKey).send({title: 'Сделать задачу с высоким приоритетом', priority: 'high'});
      expect(res.statusCode).toBe(201);
      const query = await client.query('SELECT * FROM tasks');
      expect(query.rows.at(-1).title).toEqual('Сделать задачу с высоким приоритетом');
      expect(query.rows.at(-1).priority).toEqual('high');
    });

    test('PATCH /tasks/:id/done changes task status to done in database', async() => {
      const res = await request(target).patch('/tasks/1/done').set('x-api-key', xApiKey);
      expect(res.statusCode).toBe(200);
      const query = await client.query('SELECT * FROM tasks');
      expect(query.rows.find(({id}) => id === 1).done).toBe(true);
    });

    test('DELETE /tasks/:id deletes task in db', async() => {
      const res = await request(target).delete('/tasks/1').set('x-api-key', xApiKey);
      expect(res.statusCode).toBe(204);
      const query = await client.query('SELECT * FROM tasks');
      expect(query.rows.find(({id}) => id === 1)).toBe(undefined);
    });
});
