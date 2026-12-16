const { expect } = require('chai');
const sinon = require('sinon');
const bcrypt = require('bcryptjs');
const authService = require('../../src/services/authService');
const userRepository = require('../../src/repositories/userRepository');
const activityRepository = require('../../src/repositories/activityRepository');
const { BadRequestError, ConflictError, UnauthorizedError } = require('../../src/errors/AppError');

describe('authService Unit Tests', () => {
  afterEach(() => {
    sinon.restore();
  });

  it('registers a new user and returns JWT token without password_hash', async () => {
    sinon.stub(userRepository, 'findByEmail').resolves(null);
    sinon.stub(userRepository, 'create').resolves({
      id: 'user-123',
      name: 'Basit',
      email: 'basit@example.com',
      avatar_color: '#4f46e5',
      created_at: '2026-01-01T00:00:00Z',
    });
    sinon.stub(activityRepository, 'record').resolves();

    const result = await authService.register({
      name: 'Basit',
      email: 'Basit@Example.com',
      password: 'password123',
    });

    expect(result.token).to.be.a('string');
    expect(result.user.email).to.equal('basit@example.com');
    expect(result.user.password_hash).to.be.undefined;
  });

  it('throws ConflictError when email is already registered', async () => {
    sinon.stub(userRepository, 'findByEmail').resolves({ id: 'existing' });

    let caught;
    try {
      await authService.register({
        name: 'Basit',
        email: 'basit@example.com',
        password: 'password123',
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).to.be.instanceOf(ConflictError);
    expect(caught.statusCode).to.equal(409);
  });

  it('throws BadRequestError for invalid registration inputs', async () => {
    let caught;
    try {
      await authService.register({ name: 'A', email: 'invalid-email', password: '123' });
    } catch (err) {
      caught = err;
    }
    expect(caught).to.be.instanceOf(BadRequestError);
  });

  it('logs in user with valid credentials', async () => {
    const hash = await bcrypt.hash('secret123', 4);
    sinon.stub(userRepository, 'findByEmail').resolves({
      id: 'u1',
      name: 'Basit',
      email: 'basit@example.com',
      password_hash: hash,
      avatar_color: '#0ea5e9',
    });
    sinon.stub(activityRepository, 'record').resolves();

    const result = await authService.login({ email: 'basit@example.com', password: 'secret123' });
    expect(result.token).to.be.a('string');
    expect(result.user.id).to.equal('u1');
  });

  it('throws UnauthorizedError when password does not match', async () => {
    const hash = await bcrypt.hash('correct-pass', 4);
    sinon.stub(userRepository, 'findByEmail').resolves({
      id: 'u1',
      name: 'Basit',
      email: 'basit@example.com',
      password_hash: hash,
    });

    let caught;
    try {
      await authService.login({ email: 'basit@example.com', password: 'wrong-pass' });
    } catch (err) {
      caught = err;
    }
    expect(caught).to.be.instanceOf(UnauthorizedError);
  });

  it('rejects emails exceeding 254 characters without regex ReDoS', async () => {
    const longEmail = `${'a'.repeat(250)}@example.com`;
    let caught;
    try {
      await authService.register({ name: 'Basit', email: longEmail, password: 'password123' });
    } catch (err) {
      caught = err;
    }
    expect(caught).to.be.instanceOf(BadRequestError);
    expect(caught.message).to.include('valid email');
  });

  it('rejects passwords exceeding bcrypt 72-byte UTF-8 limit', async () => {
    const longPassword = 'p'.repeat(73);
    let caught;
    try {
      await authService.register({
        name: 'Basit',
        email: 'basit@example.com',
        password: longPassword,
      });
    } catch (err) {
      caught = err;
    }
    expect(caught).to.be.instanceOf(BadRequestError);
    expect(caught.message).to.include('72 bytes');
  });

  it('rejects non-string avatarColor values in updateProfile', async () => {
    let caught;
    try {
      await authService.updateProfile('u1', {
        avatarColor: { toString: () => '#ffffff' },
      });
    } catch (err) {
      caught = err;
    }
    expect(caught).to.be.instanceOf(BadRequestError);
    expect(caught.message).to.include('hex color');
  });
});
