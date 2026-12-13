const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const KNOWN_PLACEHOLDER_SECRETS = new Set([
  'replace_with_a_long_random_secret_at_least_32_chars',
  'dev-insecure-fallback-secret-change-me',
  'change_this_docker_jwt_secret_in_production',
]);

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'notes_app_db',
    connectionLimit: Number(process.env.DB_CONNECTION_LIMIT) || 10,
  },
  jwt: {
    secret: process.env.JWT_SECRET || '',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  log: {
    level: process.env.LOG_LEVEL || (process.env.NODE_ENV === 'test' ? 'silent' : 'info'),
    pretty: process.env.LOG_PRETTY === 'true' && process.env.NODE_ENV === 'development',
  },
};

/**
 * Validates that a strong, non-placeholder JWT_SECRET is configured before
 * signing or verifying tokens.
 * @returns {string}
 */
function assertJwtSecret() {
  const secret = env.jwt.secret;
  if (!secret || secret.length < 32 || KNOWN_PLACEHOLDER_SECRETS.has(secret)) {
    throw new Error(
      'JWT_SECRET must be set to a private random string of at least 32 characters (not a public placeholder).'
    );
  }
  return secret;
}

module.exports = env;
module.exports.assertJwtSecret = assertJwtSecret;
module.exports.KNOWN_PLACEHOLDER_SECRETS = KNOWN_PLACEHOLDER_SECRETS;
