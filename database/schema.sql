-- BioNova AI PostgreSQL Relational Schema
-- Database: bionova_db

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  institution VARCHAR(200) DEFAULT '',
  specialization VARCHAR(150) DEFAULT 'Biomedical Research',
  role VARCHAR(32) NOT NULL DEFAULT 'researcher' CHECK (role IN ('researcher', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ml_datasets (
  id SERIAL PRIMARY KEY,
  name VARCHAR(160) NOT NULL UNIQUE,
  module VARCHAR(64) NOT NULL,
  source VARCHAR(255) NOT NULL,
  version VARCHAR(64) NOT NULL,
  description TEXT NOT NULL,
  record_count INTEGER NOT NULL DEFAULT 0,
  license VARCHAR(120) NOT NULL,
  file_path VARCHAR(255) NOT NULL,
  validation_status VARCHAR(64) NOT NULL DEFAULT 'validated',
  last_trained_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS research_documents (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  original_filename VARCHAR(255) NOT NULL,
  stored_filename VARCHAR(255) NOT NULL,
  file_size_bytes BIGINT NOT NULL,
  page_count INTEGER NOT NULL DEFAULT 0,
  chunk_count INTEGER NOT NULL DEFAULT 0,
  mime_type VARCHAR(100) NOT NULL DEFAULT 'application/pdf',
  status VARCHAR(32) NOT NULL DEFAULT 'indexed' CHECK (status IN ('processing', 'indexed', 'failed')),
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS document_chunks (
  id SERIAL PRIMARY KEY,
  document_id INTEGER NOT NULL REFERENCES research_documents(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL,
  page_number INTEGER NOT NULL DEFAULT 1,
  content TEXT NOT NULL,
  faiss_index_id INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS drug_analyses (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  compound_name VARCHAR(255) NOT NULL,
  smiles TEXT NOT NULL,
  protein_target VARCHAR(255) DEFAULT '',
  molecular_weight DOUBLE PRECISION,
  descriptors JSONB NOT NULL DEFAULT '{}'::jsonb,
  predicted_properties JSONB NOT NULL DEFAULT '{}'::jsonb,
  candidate_score DOUBLE PRECISION,
  confidence VARCHAR(64),
  model_name VARCHAR(160),
  model_version VARCHAR(64),
  explanation TEXT,
  limitations TEXT,
  data_source VARCHAR(160),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS mutation_analyses (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  gene_symbol VARCHAR(64) DEFAULT '',
  reference_sequence TEXT NOT NULL,
  sample_sequence TEXT NOT NULL,
  mutation_notation VARCHAR(160) DEFAULT '',
  variants JSONB NOT NULL DEFAULT '[]'::jsonb,
  classification VARCHAR(120),
  supporting_evidence JSONB NOT NULL DEFAULT '[]'::jsonb,
  explanation TEXT,
  limitations TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS therapy_analyses (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  disease_type VARCHAR(200) NOT NULL,
  biomarkers JSONB NOT NULL DEFAULT '[]'::jsonb,
  mutations JSONB NOT NULL DEFAULT '[]'::jsonb,
  biological_profile JSONB NOT NULL DEFAULT '{}'::jsonb,
  candidate_therapies JSONB NOT NULL DEFAULT '[]'::jsonb,
  confidence VARCHAR(64),
  model_name VARCHAR(160),
  model_version VARCHAR(64),
  supporting_evidence JSONB NOT NULL DEFAULT '[]'::jsonb,
  limitations TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admet_analyses (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  compound_name VARCHAR(255) NOT NULL,
  smiles TEXT NOT NULL,
  descriptors JSONB NOT NULL DEFAULT '{}'::jsonb,
  absorption JSONB NOT NULL DEFAULT '{}'::jsonb,
  distribution JSONB NOT NULL DEFAULT '{}'::jsonb,
  metabolism JSONB NOT NULL DEFAULT '{}'::jsonb,
  excretion JSONB NOT NULL DEFAULT '{}'::jsonb,
  toxicity JSONB NOT NULL DEFAULT '{}'::jsonb,
  overall_risk VARCHAR(64),
  confidence VARCHAR(64),
  model_name VARCHAR(160),
  model_version VARCHAR(64),
  explanation TEXT,
  limitations TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS crispr_analyses (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  guide_rna VARCHAR(128) NOT NULL,
  target_sequence TEXT DEFAULT '',
  organism VARCHAR(120) NOT NULL,
  genome_version VARCHAR(64) NOT NULL,
  pam_site VARCHAR(32) DEFAULT 'NGG',
  specificity_score DOUBLE PRECISION,
  off_target_sites JSONB NOT NULL DEFAULT '[]'::jsonb,
  risk_level VARCHAR(64),
  explanation TEXT,
  limitations TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cell_gene_therapy_analyses (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  therapy_category VARCHAR(64) NOT NULL,
  disease_indication VARCHAR(200) NOT NULL,
  modality VARCHAR(160) NOT NULL,
  biological_profile JSONB NOT NULL DEFAULT '{}'::jsonb,
  genetic_info JSONB NOT NULL DEFAULT '{}'::jsonb,
  candidate_approaches JSONB NOT NULL DEFAULT '[]'::jsonb,
  supporting_evidence JSONB NOT NULL DEFAULT '[]'::jsonb,
  limitations TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reports (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  analysis_type VARCHAR(64) NOT NULL,
  source_analysis_id INTEGER,
  title VARCHAR(255) NOT NULL,
  input_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  model_name VARCHAR(160) NOT NULL,
  model_version VARCHAR(64) NOT NULL,
  results JSONB NOT NULL DEFAULT '{}'::jsonb,
  confidence VARCHAR(64),
  supporting_evidence JSONB NOT NULL DEFAULT '[]'::jsonb,
  limitations TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS research_activity (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  module VARCHAR(64) NOT NULL,
  action VARCHAR(160) NOT NULL,
  summary TEXT NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'completed',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_research_documents_user_id ON research_documents(user_id);
CREATE INDEX IF NOT EXISTS idx_document_chunks_doc_id ON document_chunks(document_id);
CREATE INDEX IF NOT EXISTS idx_document_chunks_user_id ON document_chunks(user_id);
CREATE INDEX IF NOT EXISTS idx_drug_analyses_user_created ON drug_analyses(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_mutation_analyses_user_created ON mutation_analyses(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_therapy_analyses_user_created ON therapy_analyses(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admet_analyses_user_created ON admet_analyses(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_crispr_analyses_user_created ON crispr_analyses(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cgt_analyses_user_created ON cell_gene_therapy_analyses(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_user_type_created ON reports(user_id, analysis_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_research_activity_user_created ON research_activity(user_id, created_at DESC);
