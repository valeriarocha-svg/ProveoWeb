-- Esquema principal de Proveo (MySQL 8).
-- Los identificadores de usuarios, solicitudes y demás entidades de negocio son UUID
-- generados por el backend; los catálogos usan enteros autoincrementales.
SET NAMES utf8mb4;

-- ---------------------------------------------------------------------------
-- Usuarios y autenticación (HU 01, HU 28, HU 29)
-- ---------------------------------------------------------------------------
CREATE TABLE usuarios (
  id CHAR(36) PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL,
  telefono VARCHAR(20) NULL,
  password_hash VARCHAR(255) NOT NULL,
  rol ENUM('cliente', 'proveedor', 'administrador') NOT NULL,
  estatus ENUM('activo', 'suspendido') NOT NULL DEFAULT 'activo',
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ultimo_acceso DATETIME NULL,
  CONSTRAINT uq_usuarios_email UNIQUE (email),
  CONSTRAINT uq_usuarios_telefono UNIQUE (telefono)
);

CREATE TABLE password_resets (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  usuario_id CHAR(36) NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expira_en DATETIME NOT NULL,
  usado_en DATETIME NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_password_resets_token UNIQUE (token_hash),
  CONSTRAINT fk_password_resets_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------------
-- Catálogos geográficos y de categorías (HU 05, HU 06)
-- ---------------------------------------------------------------------------
CREATE TABLE zonas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL,
  ciudad VARCHAR(100) NOT NULL,
  estado VARCHAR(100) NOT NULL,
  CONSTRAINT uq_zonas_nombre UNIQUE (nombre, ciudad)
);

CREATE TABLE codigos_postales (
  codigo_postal CHAR(5) NOT NULL,
  colonia VARCHAR(150) NOT NULL,
  zona_id INT NOT NULL,
  PRIMARY KEY (codigo_postal, colonia),
  CONSTRAINT fk_cp_zona FOREIGN KEY (zona_id) REFERENCES zonas(id)
);

CREATE TABLE categorias (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL,
  icono VARCHAR(40) NOT NULL DEFAULT 'wrench',
  CONSTRAINT uq_categorias_nombre UNIQUE (nombre)
);

-- ---------------------------------------------------------------------------
-- Perfil y catálogo del proveedor (HU 03, HU 07, HU 08)
-- ---------------------------------------------------------------------------
CREATE TABLE perfiles_proveedor (
  usuario_id CHAR(36) PRIMARY KEY,
  nombre_negocio VARCHAR(150) NULL,
  tipo_servicio VARCHAR(150) NULL,
  formacion VARCHAR(500) NULL,
  descripcion TEXT NULL,
  servicio_domicilio BOOLEAN NULL,
  colonia VARCHAR(150) NULL,
  codigo_postal CHAR(5) NULL,
  zona_id INT NULL,
  telefono VARCHAR(20) NULL,
  foto_perfil_url VARCHAR(500) NULL,
  fotos_trabajo JSON NULL,
  solo_cotizacion BOOLEAN NULL,
  costo_aproximado DECIMAL(10, 2) NULL,
  direccion_maps TEXT NULL,
  promedio_calificacion DECIMAL(3, 2) NOT NULL DEFAULT 0.00,
  total_resenas INT NOT NULL DEFAULT 0,
  actualizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_perfil_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  CONSTRAINT fk_perfil_zona FOREIGN KEY (zona_id) REFERENCES zonas(id) ON DELETE SET NULL,
  INDEX idx_perfil_zona (zona_id),
  INDEX idx_perfil_cp (codigo_postal)
);

CREATE TABLE proveedor_categorias (
  proveedor_id CHAR(36) NOT NULL,
  categoria_id INT NOT NULL,
  PRIMARY KEY (proveedor_id, categoria_id),
  CONSTRAINT fk_pc_proveedor FOREIGN KEY (proveedor_id) REFERENCES perfiles_proveedor(usuario_id) ON DELETE CASCADE,
  CONSTRAINT fk_pc_categoria FOREIGN KEY (categoria_id) REFERENCES categorias(id) ON DELETE CASCADE
);

CREATE TABLE servicios (
  id CHAR(36) PRIMARY KEY,
  proveedor_id CHAR(36) NOT NULL,
  titulo VARCHAR(150) NOT NULL,
  descripcion VARCHAR(500) NULL,
  precio DECIMAL(10, 2) NULL,
  cotizable BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_servicios_proveedor FOREIGN KEY (proveedor_id) REFERENCES perfiles_proveedor(usuario_id) ON DELETE CASCADE,
  INDEX idx_servicios_proveedor (proveedor_id)
);

-- ---------------------------------------------------------------------------
-- Solicitudes y su máquina de estados (HU 09 a HU 16)
-- ---------------------------------------------------------------------------
CREATE TABLE solicitudes (
  id CHAR(36) PRIMARY KEY,
  cliente_id CHAR(36) NOT NULL,
  proveedor_id CHAR(36) NOT NULL,
  servicio_id CHAR(36) NULL,
  descripcion TEXT NOT NULL,
  fecha_servicio DATE NOT NULL,
  direccion VARCHAR(255) NULL,
  costo_acordado DECIMAL(10, 2) NULL,
  estado ENUM('pendiente', 'aceptada', 'rechazada', 'en_proceso', 'finalizada', 'cancelada') NOT NULL DEFAULT 'pendiente',
  motivo VARCHAR(500) NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_solicitudes_cliente FOREIGN KEY (cliente_id) REFERENCES usuarios(id),
  CONSTRAINT fk_solicitudes_proveedor FOREIGN KEY (proveedor_id) REFERENCES perfiles_proveedor(usuario_id),
  CONSTRAINT fk_solicitudes_servicio FOREIGN KEY (servicio_id) REFERENCES servicios(id) ON DELETE SET NULL,
  INDEX idx_solicitudes_cliente (cliente_id, estado),
  INDEX idx_solicitudes_proveedor (proveedor_id, estado)
);

-- Bitácora de cada transición: alimenta el historial de ambas partes (HU 15).
CREATE TABLE solicitud_eventos (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  solicitud_id CHAR(36) NOT NULL,
  estado_anterior VARCHAR(20) NULL,
  estado_nuevo VARCHAR(20) NOT NULL,
  usuario_id CHAR(36) NULL,
  nota VARCHAR(500) NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_eventos_solicitud FOREIGN KEY (solicitud_id) REFERENCES solicitudes(id) ON DELETE CASCADE,
  CONSTRAINT fk_eventos_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL,
  INDEX idx_eventos_solicitud (solicitud_id, creado_en)
);

CREATE TABLE notificaciones (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  usuario_id CHAR(36) NOT NULL,
  tipo VARCHAR(40) NOT NULL,
  titulo VARCHAR(150) NOT NULL,
  mensaje VARCHAR(500) NOT NULL,
  enlace VARCHAR(255) NULL,
  leida BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notificaciones_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  INDEX idx_notificaciones_usuario (usuario_id, leida, creado_en)
);

-- ---------------------------------------------------------------------------
-- Chat vinculado a la solicitud (HU 17 a HU 22)
-- ---------------------------------------------------------------------------
CREATE TABLE mensajes_chat (
  id CHAR(36) PRIMARY KEY,
  solicitud_id CHAR(36) NOT NULL,
  emisor_id CHAR(36) NOT NULL,
  contenido TEXT NOT NULL,
  -- Identificador generado en el navegador: evita duplicados al reenviar tras una reconexión.
  client_id VARCHAR(64) NULL,
  creado_en DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  leido_en DATETIME(3) NULL,
  CONSTRAINT fk_mensajes_solicitud FOREIGN KEY (solicitud_id) REFERENCES solicitudes(id) ON DELETE CASCADE,
  CONSTRAINT fk_mensajes_emisor FOREIGN KEY (emisor_id) REFERENCES usuarios(id),
  CONSTRAINT uq_mensajes_client_id UNIQUE (emisor_id, client_id),
  INDEX idx_mensajes_solicitud (solicitud_id, creado_en)
);

-- ---------------------------------------------------------------------------
-- Reseñas (HU 23 a HU 26, HU 28)
-- ---------------------------------------------------------------------------
CREATE TABLE resenas (
  id CHAR(36) PRIMARY KEY,
  solicitud_id CHAR(36) NOT NULL,
  proveedor_id CHAR(36) NOT NULL,
  cliente_id CHAR(36) NOT NULL,
  calificacion TINYINT NOT NULL,
  comentario TEXT NULL,
  visible BOOLEAN NOT NULL DEFAULT TRUE,
  motivo_moderacion VARCHAR(500) NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_resenas_solicitud UNIQUE (solicitud_id),
  CONSTRAINT chk_resenas_calificacion CHECK (calificacion BETWEEN 1 AND 5),
  CONSTRAINT fk_resenas_solicitud FOREIGN KEY (solicitud_id) REFERENCES solicitudes(id) ON DELETE CASCADE,
  CONSTRAINT fk_resenas_proveedor FOREIGN KEY (proveedor_id) REFERENCES perfiles_proveedor(usuario_id) ON DELETE CASCADE,
  CONSTRAINT fk_resenas_cliente FOREIGN KEY (cliente_id) REFERENCES usuarios(id),
  INDEX idx_resenas_proveedor (proveedor_id, visible, creado_en)
);

-- ---------------------------------------------------------------------------
-- Pagos simulados
-- Nunca se guarda el número completo de la tarjeta ni el CVV: solo un token
-- emitido por la pasarela (simulada), la marca, los últimos 4 dígitos y la vigencia.
-- ---------------------------------------------------------------------------
CREATE TABLE metodos_pago (
  id CHAR(36) PRIMARY KEY,
  usuario_id CHAR(36) NOT NULL,
  token VARCHAR(100) NOT NULL,
  marca ENUM('visa', 'mastercard', 'amex') NOT NULL,
  ultimos4 CHAR(4) NOT NULL,
  titular VARCHAR(100) NOT NULL,
  exp_mes TINYINT NOT NULL,
  exp_anio SMALLINT NOT NULL,
  predeterminado BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_metodos_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  INDEX idx_metodos_usuario (usuario_id)
);

CREATE TABLE pagos (
  id CHAR(36) PRIMARY KEY,
  solicitud_id CHAR(36) NOT NULL,
  cliente_id CHAR(36) NOT NULL,
  metodo_pago_id CHAR(36) NULL,
  monto DECIMAL(10, 2) NOT NULL,
  estado ENUM('aprobado', 'rechazado') NOT NULL,
  referencia VARCHAR(40) NOT NULL,
  marca VARCHAR(20) NOT NULL,
  ultimos4 CHAR(4) NOT NULL,
  mensaje VARCHAR(255) NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pagos_solicitud FOREIGN KEY (solicitud_id) REFERENCES solicitudes(id) ON DELETE CASCADE,
  CONSTRAINT fk_pagos_cliente FOREIGN KEY (cliente_id) REFERENCES usuarios(id),
  CONSTRAINT fk_pagos_metodo FOREIGN KEY (metodo_pago_id) REFERENCES metodos_pago(id) ON DELETE SET NULL,
  INDEX idx_pagos_solicitud (solicitud_id, estado),
  INDEX idx_pagos_cliente (cliente_id, creado_en)
);
