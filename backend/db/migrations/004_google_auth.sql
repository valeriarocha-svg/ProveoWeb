-- Soporte para registro e inicio de sesión con cuentas de Google.
SET NAMES utf8mb4;

ALTER TABLE usuarios
  MODIFY COLUMN password_hash VARCHAR(255) NULL,
  ADD COLUMN google_id VARCHAR(255) NULL AFTER password_hash,
  ADD COLUMN auth_provider ENUM('local', 'google') NOT NULL DEFAULT 'local' AFTER google_id,
  ADD COLUMN avatar_url VARCHAR(500) NULL AFTER auth_provider,
  ADD CONSTRAINT uq_usuarios_google_id UNIQUE (google_id);
