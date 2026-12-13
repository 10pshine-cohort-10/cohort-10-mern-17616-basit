const { expect } = require('chai');
const sinon = require('sinon');
const request = require('supertest');
const app = require('../../src/app');
const env = require('../../src/config/env');
const db = require('../../src/config/database');
const { notFoundHandler, errorHandler } = require('../../src/middleware/errorMiddleware');
const { BadRequestError } = require('../../src/errors/AppError');

describe('Backend Setup, Health, Config & Error Handling Tests', () => {
  afterEach(() => {
    sinon.restore();
  });

  it('assertJwtSecret rejects missing or placeholder secrets', () => {
    const originalSecret = env.jwt.secret;
    try {
      env.jwt.secret = 'dev-insecure-fallback-secret-change-me';
      expect(() => env.assertJwtSecret()).to.throw(/JWT_SECRET/);
      env.jwt.secret = 'short';
      expect(() => env.assertJwtSecret()).to.throw(/JWT_SECRET/);
      env.jwt.secret = originalSecret;
      expect(env.assertJwtSecret()).to.equal(originalSecret);
    } finally {
      env.jwt.secret = originalSecret;
    }
  });

  it('GET /api/health returns service and database status', async () => {
    sinon.stub(db, 'checkConnection').resolves(true);

    const res = await request(app).get('/api/health');

    expect(res.status).to.equal(200);
    expect(res.body.success).to.be.true;
    expect(res.body.database).to.equal('connected');
  });

  it('notFoundHandler forwards a 404 NotFoundError', () => {
    const req = { method: 'GET', originalUrl: '/api/unknown?token=secret' };
    const next = sinon.spy();

    notFoundHandler(req, {}, next);

    expect(next.firstCall.args[0].statusCode).to.equal(404);
  });

  it('errorHandler returns structured JSON for operational errors', () => {
    const err = new BadRequestError('Invalid field');
    const req = { method: 'POST', originalUrl: '/api/health', id: 'req-1' };
    const res = {
      status: sinon.stub().returnsThis(),
      json: sinon.spy(),
    };

    errorHandler(err, req, res, () => {});

    expect(res.status.calledOnceWithExactly(400)).to.be.true;
    expect(res.json.firstCall.args[0]).to.deep.equal({
      success: false,
      error: {
        code: 'BAD_REQUEST',
        message: 'Invalid field',
      },
    });
  });

  it('errorHandler maps MySQL ER_DUP_ENTRY to 409 CONFLICT', () => {
    const err = { code: 'ER_DUP_ENTRY', message: 'Duplicate entry' };
    const req = { method: 'POST', originalUrl: '/api/auth/register', id: 'req-2' };
    const res = {
      status: sinon.stub().returnsThis(),
      json: sinon.spy(),
    };

    errorHandler(err, req, res, () => {});

    expect(res.status.calledOnceWithExactly(409)).to.be.true;
    expect(res.json.firstCall.args[0].error.code).to.equal('CONFLICT');
  });
});
