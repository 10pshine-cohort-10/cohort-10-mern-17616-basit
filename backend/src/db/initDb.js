const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const env = require('../config/env');
const logger = require('../config/logger');

const VALID_DB_NAME = /^[a-zA-Z0-9_]+$/;

/**
 * Ensures the configured DB_NAME exists and applies sql/schema.sql inside it.
 */
async function initDb() {
  const dbName = env.db.database;
  if (!VALID_DB_NAME.test(dbName)) {
    throw new Error(`Invalid DB_NAME "${dbName}". Only alphanumeric characters and underscores are allowed.`);
  }

  const schemaPath = path.resolve(__dirname, '../../sql/schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');

  const connection = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    multipleStatements: true,
  });

  try {
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await connection.changeUser({ database: dbName });
    await connection.query(schemaSql);
    logger.info({ database: dbName }, 'MySQL schema initialized successfully');
  } finally {
    await connection.end();
  }
}

if (require.main === module) {
  initDb()
    .then(() => process.exit(0))
    .catch((err) => {
      logger.error({ err }, 'Failed to initialize MySQL schema');
      process.exit(1);
    });
}

module.exports = { initDb };
