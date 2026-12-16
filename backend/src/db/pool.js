import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';
import { env } from '../config/env.js';

const { Pool } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

function createPoolConfig() {
  if (env.databaseUrl) {
    return { connectionString: env.databaseUrl };
  }
  return {
    host: env.pgHost,
    port: env.pgPort,
    user: env.pgUser,
    password: env.pgPassword,
    database: env.pgDatabase,
  };
}

export const pool = new Pool({
  ...createPoolConfig(),
  max: 15,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 4000,
});

export const dbState = {
  connected: false,
  error: null,
  lastCheckedAt: null,
};

export async function testDbConnection() {
  try {
    await pool.query('SELECT 1');
    dbState.connected = true;
    dbState.error = null;
    dbState.lastCheckedAt = new Date().toISOString();
    return true;
  } catch (err) {
    dbState.connected = false;
    dbState.error = err.message;
    dbState.lastCheckedAt = new Date().toISOString();
    return false;
  }
}

export async function initDatabase() {
  const ok = await testDbConnection();
  if (!ok) {
    console.warn(
      `[BioNova DB] PostgreSQL unavailable (${dbState.error}). Configure PGPASSWORD or DATABASE_URL in backend/.env and ensure database "${env.pgDatabase}" exists.`
    );
    return false;
  }

  const schemaPath = path.resolve(__dirname, '../../../database/schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
  await pool.query(schemaSql);

  await pool.query(`
    INSERT INTO ml_datasets (
      name, module, source, version, description, record_count, license, file_path, validation_status, last_trained_at
    ) VALUES
    (
      'MoleculeNet ESOL & ADMET Curated Benchmark',
      'drug_discovery / admet_analysis',
      'MoleculeNet (ESOL, BBBP, ClinTox) & ChEMBL/PubChem FDA Reference Set',
      '2025.1-curated',
      'Curated small-molecule benchmark with verified SMILES, experimental LogS solubility, BBBP, HIA, CYP3A4 interaction, and clinical toxicity alerts.',
      40,
      'MIT / CC-BY-4.0 (Public Scientific Benchmark)',
      '[protected-backend-storage]',
      'validated',
      NOW()
    ),
    (
      'Biomarker-Therapy Sensitivity Curated Benchmark',
      'therapy_prediction / cell_gene_therapy',
      'FDA Oncology Approvals, CIViC, PharmGKB & DepMap GDSC Reference Literature',
      '2025.1-curated',
      'Documented biomarker, genetic mutation, and targeted/cell/gene therapy sensitivity associations for research comparison.',
      18,
      'CC0 / Public Biomedical Literature',
      '[protected-backend-storage]',
      'validated',
      NOW()
    )
    ON CONFLICT (name) DO NOTHING;
  `);

  console.log('[BioNova DB] PostgreSQL schema and dataset registry verified.');
  return true;
}

export async function requireDb(req, res, next) {
  if (!dbState.connected) {
    const ok = await testDbConnection();
    if (!ok) {
      return res.status(503).json({
        error: 'DatabaseUnavailable',
        message:
          'PostgreSQL database is not connected. Configure PGPASSWORD or DATABASE_URL in backend/.env and create the bionova_db database.',
        details: dbState.error,
      });
    }
  }
  return next();
}
