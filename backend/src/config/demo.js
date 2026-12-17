const bcrypt = require('bcryptjs');

// Called only by the local Compose stack. Never replace users of an existing tenant.
module.exports = async function seedDemo(pool, password) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      "INSERT INTO tenants(name,slug) VALUES ('Trung tâm Demo','demo') ON CONFLICT DO NOTHING RETURNING id"
    );
    if (rows.length) {
      const tenant = rows[0].id;
      const hash = await bcrypt.hash(password, 10);
      for (const role of ['admin', 'staff', 'teacher', 'student']) {
        const user = await client.query(
          'INSERT INTO users(tenant_id,full_name,email,password_hash) VALUES ($1,$2,$3,$4) RETURNING id',
          [tenant, 'Demo ' + role, role + '@demo.test', hash]
        );
        const ids = [tenant, user.rows[0].id];
        await client.query('INSERT INTO roles(tenant_id,user_id,role_type) VALUES ($1,$2,$3)', [...ids, role]);
        if (role !== 'admin') {
          await client.query(`INSERT INTO ${role}_profiles(tenant_id,user_id,${role}_code) VALUES ($1,$2,$3)`, [...ids, 'DEMO01']);
        }
      }
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};
