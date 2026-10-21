const pool = require('./config/db');

module.exports = {
  query: (sql, params) => pool.query(sql, params),
  transaction: async (callback) => {
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();
      const result = await callback(connection);
      await connection.commit();
      return result;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },
};