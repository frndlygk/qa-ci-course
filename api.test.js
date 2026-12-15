const request = require('supertest');
const { app, resetTasks } = require('./app');

const BASE_URL = process.env.BASE_URL;
const TEST_TIMEOUT = Number(process.env.TEST_TIMEOUT) || 5000;
const target = BASE_URL || app;

const xApiKey = process.env.API_KEY || '';
jest.setTimeout(TEST_TIMEOUT);

describe('Task Tracker API', () => {
  beforeEach(async () => {
    if (BASE_URL) {
      const res = await request(target).post('/reset');
      expect(res.statusCode).toBe(204);
    }
    else {
      resetTasks();
    }
  });

  test('GET /health returns status ok @smoke|@regression', async () => {
    const res = await request(target).get('/health');

    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({
      status: 'ok',
      env: expect.any(String),
      version: expect.any(String),
      features: { priorityTasks: expect.any(Boolean) }
    });
  });

  test('GET /tasks returns initial list of tasks @smoke|@regression', async () => {
    const res = await request(target).get('/tasks').set('x-api-key', xApiKey);

    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body).toHaveLength(2);
  });

  test('POST /tasks creates a new task @smoke|@regression', async () => {
    const res = await request(target)
      .post('/tasks')
      .send({ title: 'Настроить CI' }).set('x-api-key', xApiKey);

    expect(res.statusCode).toBe(201);
    expect(res.body).toMatchObject({
      id: 3,
      title: 'Настроить CI',
      done: false
    });
  });

  test('POST /tasks does not create task with empty title @regression', async()=> {
    const res = await request(target)
      .post('/tasks')
      .send({title: '    '}).set('x-api-key', xApiKey);

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({"error": expect.any(String)});
  });

  test('PATCH /tasks/1/done changes existing task @smoke|@regression', async() => {
    const res = await request(target)
    .patch('/tasks/1/done').set('x-api-key', xApiKey);

    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({
      id: 1,
      done: true
    });
  });

  test('PATCH /tasks/999/done fails to change a non existing task @regression', async() => {
    const res = await request(target)
     .patch('/tasks/999/done').set('x-api-key', xApiKey);

     expect(res.statusCode).toBe(404);
  });

  test('DELETE /tasks/1 deletes existing task @smoke|@regression', async() => {
    const res = await request(target)
     .delete('/tasks/1').set('x-api-key', xApiKey);

    expect(res.statusCode).toBe(204);

    const recheck = await request(target)
      .get('/tasks').set('x-api-key', xApiKey);

    expect(recheck.statusCode).toBe(200);
    expect(recheck.body).toHaveLength(1);
  });

  test('DELETE /tasks/999 does not delete a non existing task @regression', async() => {
    const res = await request(target)
     .delete('/tasks/999').set('x-api-key', xApiKey);

     expect(res.statusCode).toBe(404);
  });

  test('GET /tasks/stats check stats before completing stats @regression', async() => {
    const res = await request(target).get('/tasks/stats').set('x-api-key', xApiKey);
    expect(res.statusCode).toBe(200);
    const expectedRes = {total: 2, completed: 0, pending: 2};
    expect(res.body).toMatchObject(expectedRes);
  });

  test('GET /tasks/stats check stats after completing stats @regression', async() => {
    const res = await request(target).patch('/tasks/1/done').set('x-api-key', xApiKey);
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({ 
      id: 1,
      done: true
    });
    const chekStats = await request(target).get('/tasks/stats').set('x-api-key', xApiKey);
    expect(chekStats.statusCode).toBe(200);
    const expectedRes = {total: 2, completed: 1, pending: 1};
    expect(chekStats.body).toMatchObject(expectedRes);
  });

  test('GET /tasks?done=true sends complted tasks @regression', async() => {
    const doneTask = await request(target).patch('/tasks/1/done').set('x-api-key', xApiKey);
    expect(doneTask.statusCode).toBe(200);
    const res = await request(target).get('/tasks?done=true').set('x-api-key', xApiKey);
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject([ { id: 1, title: 'Изучить Git flow', done: true}]);
  });

  test('GET /tasks?done=false sends not completed tasks @regression', async() => {
    const doneTask = await request(target).patch('/tasks/1/done').set('x-api-key', xApiKey);
    expect(doneTask.statusCode).toBe(200);
    const res = await request(target).get('/tasks?done=false').set('x-api-key', xApiKey);
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject([{ id: 2, title: 'Написать первый API тест', done: false}]);
  });

  test('GET /tasks?done=else sends error @regression', async() => {
    const res = await request(target).get('/tasks?done=else').set('x-api-key', xApiKey);
    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({"error": expect.any(String)});
  });

  test('GET /tasks without x-api-key sends error @smoke|@regression', async() => {
    const res = await request(target).get('/tasks');
    expect(res.statusCode).toBe(401);
    expect(res.body).toMatchObject({"error": expect.any(String)});
  });

  test('GET /tasks with incorrect x-api-key sends error @regression', async() => {
    const res = await request(target).get('/tasks').set('x-api-key', 'api-key');
    expect(res.statusCode).toBe(401);
    expect(res.body).toMatchObject({"error": expect.any(String)});
  });
});
