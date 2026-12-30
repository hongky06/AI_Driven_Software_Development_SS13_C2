import {after, before, describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {startServer} from './server-helper.js';

const valid = {roomId: 1, owner: 'Nam', title: 'Họp thử', date: '2030-05-06', startTime: '09:00', endTime: '10:00'};

describe('Booking API safety', () => {
  let server;
  before(async () => {
    server = await startServer();
  });
  after(async () => {
    await server.stop();
  });

  const post = (body) => server.api('/api/bookings', {method: 'POST', body});

  it('rejects a title made of spaces only', async () => {
    assert.equal((await post(JSON.stringify({...valid, title: '   '}))).status, 400);
  });

  it('rejects a date that does not exist', async () => {
    assert.equal((await post(JSON.stringify({...valid, date: '2030-02-31'}))).status, 400);
  });

  it('rejects a room that does not exist', async () => {
    assert.equal((await post(JSON.stringify({...valid, roomId: 9999}))).status, 400);
  });

  it('moves a booking to a free time', async () => {
    assert.equal((await post(JSON.stringify({...valid, date: '2030-05-07'}))).status, 201);
    const list = (await server.api('/api/bookings')).body;
    const target = list.find((booking) => booking.date === '2030-05-07');
    const moved = await server.api(`/api/bookings/${target.id}/reschedule`, {
      method: 'PATCH',
      body: JSON.stringify({startTime: '09:30', endTime: '10:30'}),
    });
    assert.equal(moved.status, 200);
  });

  it('refuses to move a booking onto another one', async () => {
    await post(JSON.stringify({...valid, date: '2030-05-08'}));
    await post(JSON.stringify({...valid, date: '2030-05-08', startTime: '11:00', endTime: '12:00'}));
    const list = (await server.api('/api/bookings')).body;
    const second = list.find((booking) => booking.date === '2030-05-08' && booking.startTime === '11:00');
    const moved = await server.api(`/api/bookings/${second.id}/reschedule`, {
      method: 'PATCH',
      body: JSON.stringify({startTime: '09:30', endTime: '10:30'}),
    });
    assert.equal(moved.status, 409);
  });

  const hasVietnamese = (text) =>
    typeof text === 'string' &&
    /[àáảãạăắằẳẵặâấầẩẫậđèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵ]/i.test(text);

  it('rejects malformed, empty, null, non-object, and missing-field bodies on POST /api/bookings without crashing', async () => {
    for (const badBody of ['{bad', '', '   ', 'null', '[]', '"hello"', '123', '{}']) {
      const res = await post(badBody);
      assert.equal(res.status, 400, `Expected 400 for body ${JSON.stringify(badBody)}`);
      assert.ok(hasVietnamese(res.body.error), `Expected Vietnamese error for body ${JSON.stringify(badBody)}`);

      const health = await server.api('/api/health');
      assert.equal(health.status, 200);
      assert.equal(health.body.ok, true);
    }
  });

  it('rejects malformed, null, and non-object bodies on cancel without crashing (PATCH and POST)', async () => {
    for (const method of ['PATCH', 'POST']) {
      for (const badBody of ['{bad', 'null', '[]', '"hello"', '123']) {
        const res = await server.api('/api/bookings/1/cancel', {method, body: badBody});
        assert.equal(res.status, 400, `Expected 400 for ${method} body ${JSON.stringify(badBody)}`);
        assert.ok(hasVietnamese(res.body.error), `Expected Vietnamese error for ${method} body ${JSON.stringify(badBody)}`);

        const health = await server.api('/api/health');
        assert.equal(health.status, 200);
        assert.equal(health.body.ok, true);
      }
    }
  });

  it('rejects malformed, empty, null, non-object, and missing-field bodies on reschedule without crashing', async () => {
    for (const badBody of ['{bad', '', 'null', '[]', '"hello"', '{}']) {
      const res = await server.api('/api/bookings/1/reschedule', {method: 'PATCH', body: badBody});
      assert.equal(res.status, 400, `Expected 400 for body ${JSON.stringify(badBody)}`);
      assert.ok(hasVietnamese(res.body.error), `Expected Vietnamese error for body ${JSON.stringify(badBody)}`);

      const health = await server.api('/api/health');
      assert.equal(health.status, 200);
      assert.equal(health.body.ok, true);
    }
  });

  it('accepts empty or {} body on cancel as default single scope without crashing', async () => {
    assert.equal((await post(JSON.stringify({...valid, date: '2030-05-09'}))).status, 201);
    assert.equal((await post(JSON.stringify({...valid, date: '2030-05-10'}))).status, 201);
    const list = (await server.api('/api/bookings')).body;
    const target1 = list.find((b) => b.date === '2030-05-09');
    const target2 = list.find((b) => b.date === '2030-05-10');

    const resEmpty = await server.api(`/api/bookings/${target1.id}/cancel`, {method: 'PATCH', body: ''});
    assert.equal(resEmpty.status, 200);
    assert.equal(resEmpty.body.status, 'cancelled');

    const resObj = await server.api(`/api/bookings/${target2.id}/cancel`, {method: 'PATCH', body: '{}'});
    assert.equal(resObj.status, 200);
    assert.equal(resObj.body.status, 'cancelled');
  });
});
