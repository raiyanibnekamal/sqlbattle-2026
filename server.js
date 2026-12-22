require('dotenv').config();

const express = require('express');
const mysql = require('mysql2/promise');
const path = require('path');

const app = express();
const port = Number(process.env.PORT || 8080);
const database = process.env.DB_NAME || 'sqlbattle2026';
const dbConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD,
  database,
  multipleStatements: true
};

let pool;

async function initializeDatabase() {
  const connection = await mysql.createConnection(dbConfig);
  await connection.query(`
    CREATE TABLE IF NOT EXISTS teams (
      id VARCHAR(32) PRIMARY KEY,
      team_name VARCHAR(30) NOT NULL,
      track VARCHAR(40) NOT NULL,
      bracket VARCHAR(40) NOT NULL,
      university VARCHAR(100) NOT NULL,
      department VARCHAR(50) NOT NULL,
      sql_dialect VARCHAR(40) NOT NULL,
      tshirt_size VARCHAR(10) NOT NULL,
      emergency_contact VARCHAR(20),
      payment_method VARCHAR(30) NOT NULL,
      payment_trx_id VARCHAR(20),
      checked_in BOOLEAN NOT NULL DEFAULT FALSE,
      status VARCHAR(20) NOT NULL DEFAULT 'pending',
      leader_name VARCHAR(60) NOT NULL,
      leader_email VARCHAR(180) NOT NULL,
      leader_phone VARCHAR(20) NOT NULL,
      leader_student_id VARCHAR(25) NOT NULL,
      registered_at DATETIME NOT NULL,
      UNIQUE KEY uq_team_name (team_name),
      UNIQUE KEY uq_leader_email (leader_email)
    )
  `);
  await connection.query(`
    CREATE TABLE IF NOT EXISTS team_members (
      id INT AUTO_INCREMENT PRIMARY KEY,
      team_id VARCHAR(32) NOT NULL,
      member_index TINYINT NOT NULL,
      member_name VARCHAR(60) NOT NULL,
      member_email VARCHAR(180) NOT NULL,
      student_id VARCHAR(25) NOT NULL,
      UNIQUE KEY uq_member_team (team_id, member_index),
      UNIQUE KEY uq_member_email (member_email),
      CONSTRAINT fk_member_team FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE
    )
  `);
  await connection.end();
  pool = mysql.createPool({ ...dbConfig, waitForConnections: true, connectionLimit: 10 });
}

async function fetchTeams() {
  const [teams] = await pool.query('SELECT * FROM teams ORDER BY registered_at ASC');
  if (teams.length === 0) return [];
  const ids = teams.map((team) => team.id);
  const [members] = await pool.query(
    'SELECT * FROM team_members WHERE team_id IN (?) ORDER BY team_id, member_index',
    [ids]
  );
  const membersByTeam = new Map();
  for (const member of members) {
    if (!membersByTeam.has(member.team_id)) membersByTeam.set(member.team_id, []);
    membersByTeam.get(member.team_id).push({
      name: member.member_name,
      email: member.member_email,
      studentId: member.student_id
    });
  }
  return teams.map((team) => ({
    id: team.id,
    teamName: team.team_name,
    track: team.track,
    bracket: team.bracket,
    university: team.university,
    department: team.department,
    sqlDialect: team.sql_dialect,
    tshirtSize: team.tshirt_size,
    emergencyContact: team.emergency_contact || '',
    paymentMethod: team.payment_method,
    paymentTrxId: team.payment_trx_id || '',
    checkedIn: Boolean(team.checked_in),
    status: team.status,
    leader: {
      name: team.leader_name,
      email: team.leader_email,
      phone: team.leader_phone,
      studentId: team.leader_student_id
    },
    members: membersByTeam.get(team.id) || [],
    registeredAt: team.registered_at instanceof Date
      ? team.registered_at.toISOString()
      : new Date(team.registered_at).toISOString()
  }));
}

async function replaceTeams(records) {
  const connection = await pool.getConnection();
  await connection.beginTransaction();
  try {
    await connection.query('DELETE FROM team_members');
    await connection.query('DELETE FROM teams');
    for (const team of records) {
      await connection.query(
        `INSERT INTO teams (
          id, team_name, track, bracket, university, department, sql_dialect, tshirt_size,
          emergency_contact, payment_method, payment_trx_id, checked_in, status,
          leader_name, leader_email, leader_phone, leader_student_id, registered_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          team.id,
          team.teamName,
          team.track,
          team.bracket,
          team.university,
          team.department,
          team.sqlDialect,
          team.tshirtSize,
          team.emergencyContact || null,
          team.paymentMethod || 'Pay at Venue',
          team.paymentTrxId || null,
          team.checkedIn ? 1 : 0,
          team.status || 'pending',
          team.leader.name,
          team.leader.email,
          team.leader.phone,
          team.leader.studentId,
          new Date(team.registeredAt || Date.now())
        ]
      );
      for (let index = 0; index < (team.members || []).length; index++) {
        const member = team.members[index];
        await connection.query(
          'INSERT INTO team_members (team_id, member_index, member_name, member_email, student_id) VALUES (?, ?, ?, ?, ?)',
          [team.id, index + 1, member.name, member.email, member.studentId]
        );
      }
    }
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

app.use(express.json({ limit: '2mb' }));
app.use(express.static(__dirname));

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, database });
  } catch (error) {
    res.status(503).json({ ok: false, database, error: error.message });
  }
});

app.get('/api/teams', async (_req, res) => {
  try {
    res.json(await fetchTeams());
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

app.put('/api/teams', async (req, res) => {
  try {
    await replaceTeams(Array.isArray(req.body) ? req.body : []);
    res.json(await fetchTeams());
  } catch (error) {
    res.status(409).json({ ok: false, error: error.message });
  }
});

initializeDatabase()
  .then(() => {
    app.listen(port, '127.0.0.1', () => {
      console.log(`SQL Battle server: http://localhost:${port}`);
    });
  })
  .catch((error) => {
    console.error('Database initialization failed:', error);
    process.exit(1);
  });
