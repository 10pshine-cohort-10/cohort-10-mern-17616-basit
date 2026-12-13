process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_suite_only_jwt_secret_key_min_32_characters_long';

const logger = require('../src/config/logger');
logger.level = 'silent';
