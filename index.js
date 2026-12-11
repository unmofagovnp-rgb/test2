const express = require('express');
const cors = require('cors');
const path = require('path');
const { Pool } = require('pg');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.set('trust proxy', true);

app.use(express.static(path.join(__dirname, 'public')));

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL ? { rejectUnauthorized: false } : false
});

async function initDB() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username VARCHAR(255) NOT NULL,
        password VARCHAR(255) NOT NULL,
        ip VARCHAR(100),
        useragent TEXT
      );
    `);

    // Add missing columns and remove UNIQUE rule on username
    await pool.query(`
      ALTER TABLE users
      ADD COLUMN IF NOT EXISTS ip VARCHAR(100),
      ADD COLUMN IF NOT EXISTS useragent TEXT;
    `);
    await pool.query(`ALTER TABLE users ALTER COLUMN ip TYPE VARCHAR(100);`);
    await pool.query(`ALTER TABLE users DROP CONSTRAINT IF EXISTS users_username_key;`);

    console.log('Database ready.');
  } catch (err) {
    console.error('Database init error:', err);
  }
}
initDB();

app.post('/req/submit', async (req, res) => {
  console.log('Form body received:', req.body);

  const username = req.body.username || '';
  const password = req.body.password || '';
  const forwarded = req.headers['x-forwarded-for'];
  const ip = forwarded ? forwarded.split(',')[0].trim() : req.socket.remoteAddress;
  const useragent = req.headers['user-agent'] || 'Unknown';

  try {
    await pool.query(
      'INSERT INTO users (username, password, ip, useragent) VALUES ($1, $2, $3, $4)',
      [username, password, ip, useragent]
    );
    console.log('Saved to database successfully.');
  } catch (err) {
    console.error('Insert error:', err);
  }

  res.redirect('/index1.html');
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
