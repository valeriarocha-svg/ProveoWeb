-- Configuración inicial de la base de Proveo.
-- Docker ejecuta este archivo antes que las migraciones (docker-entrypoint-initdb.d).
SET NAMES utf8mb4;

ALTER DATABASE CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
