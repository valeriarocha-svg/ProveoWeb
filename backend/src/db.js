const mysql = require('mysql2/promise');

let pool;

// Las columnas BOOLEAN de MySQL son TINYINT(1); se convierten a true/false conservando NULL.
const typeCast = (field, next) => {
  if (field.type === 'TINY' && field.length === 1) {
    const value = field.string();
    return value === null ? null : value === '1';
  }
  return next();
};

const getPool = () => {
  if (!pool) {
    if (!process.env.DB_HOST || !process.env.DB_NAME || !process.env.DB_USER) {
      throw new Error('Configura DB_HOST, DB_NAME, DB_USER y DB_PASSWORD para conectar con MySQL.');
    }
    pool = mysql.createPool({
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT) || 3306,
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      connectionLimit: Number(process.env.DB_POOL_SIZE) || 10,
      charset: 'utf8mb4',
      timezone: 'Z',
      decimalNumbers: true,
      // Las fechas sin hora (fecha_servicio) se devuelven como 'YYYY-MM-DD' para no desplazarlas por zona horaria.
      dateStrings: ['DATE'],
      typeCast,
    });
    // Las marcas de tiempo se guardan y se leen siempre en UTC, sin importar la zona del servidor MySQL.
    pool.on('connection', (connection) => {
      connection.query("SET time_zone = '+00:00'");
    });
  }
  return pool;
};

const wrap = (executor) => ({
  query: async (sql, params = []) => {
    const [rows] = await executor.query(sql, params);
    return rows;
  },
});

module.exports = {
  // Devuelve las filas de un SELECT o el ResultSetHeader de un INSERT/UPDATE/DELETE.
  query: (sql, params) => wrap(getPool()).query(sql, params),
  transaction: async (callback) => {
    const connection = await getPool().getConnection();

    try {
      await connection.beginTransaction();
      const result = await callback(wrap(connection));
      await connection.commit();
      return result;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },
  close: async () => {
    if (pool) await pool.end();
    pool = undefined;
  },
};
