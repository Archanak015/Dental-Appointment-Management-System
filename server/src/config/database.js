const { Sequelize } = require('sequelize');
const { isProduction } = require('./env');

function createSequelizeInstance() {
  const connectionUrl = process.env.DATABASE_URL || process.env.MYSQL_URL;
  const defaultHost = isProduction ? '' : 'localhost';
  const dbHost = process.env.DB_HOST || process.env.MYSQLHOST || defaultHost;
  const dbPort = Number(process.env.DB_PORT || process.env.MYSQLPORT || 3306);
  const dbName = process.env.DB_NAME || process.env.MYSQLDATABASE || 'dental_db';
  const dbUser = process.env.DB_USER || process.env.MYSQLUSER || 'root';
  const dbPassword = process.env.DB_PASSWORD ?? process.env.MYSQLPASSWORD ?? '';

  let sslEnabled = process.env.DB_SSL === 'true';
  let parsedConfig = {
    host: dbHost,
    port: dbPort,
    database: dbName,
    username: dbUser,
    password: dbPassword,
  };

  if (connectionUrl) {
    const parsed = new URL(connectionUrl);
    const sslMode = parsed.searchParams.get('ssl-mode') || parsed.searchParams.get('sslmode');
    if (sslMode && sslMode.toUpperCase() !== 'DISABLED') {
      sslEnabled = true;
    }

    parsedConfig = {
      host: parsed.hostname,
      port: Number(parsed.port || 3306),
      database: parsed.pathname.replace(/^\//, ''),
      username: decodeURIComponent(parsed.username),
      password: decodeURIComponent(parsed.password),
    };
  }

  const dialectOptions = {};
  if (sslEnabled) {
    dialectOptions.ssl = {
      require: true,
      rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true',
    };
  }

  return new Sequelize(parsedConfig.database, parsedConfig.username, parsedConfig.password, {
    host: parsedConfig.host,
    port: parsedConfig.port,
    dialect: 'mysql',
    dialectOptions,
    logging: false,
    pool: {
      max: 10,
      min: 0,
      acquire: 30000,
      idle: 10000,
    },
  });
}

const sequelize = createSequelizeInstance();

module.exports = {
  sequelize,
  createSequelizeInstance,
};
