-- Datos de demostración para desarrollo local.
-- Todas las cuentas usan la contraseña: Proveo2026!
-- No ejecutes este archivo en producción.
SET NAMES utf8mb4;

SET @hash = '$2a$10$daecSvIlmFPDV2jLfeCKwOawl3dbazWGn/MzzzxhwGnytTjEwG85G';

-- Usuarios -------------------------------------------------------------------
INSERT INTO usuarios (id, nombre, email, telefono, password_hash, rol) VALUES
  ('00000000-0000-4000-8000-000000000001', 'Administración Proveo', 'admin@proveo.mx', '+525500000001', @hash, 'administrador'),
  ('a1000000-0000-4000-8000-000000000001', 'Ana López', 'cliente@proveo.mx', '+525511110001', @hash, 'cliente'),
  ('a1000000-0000-4000-8000-000000000002', 'Carlos Méndez', 'carlos@proveo.mx', '+525511110002', @hash, 'cliente'),
  ('b1000000-0000-4000-8000-000000000001', 'Juan Pérez', 'proveedor@proveo.mx', '+525522220001', @hash, 'proveedor'),
  ('b1000000-0000-4000-8000-000000000002', 'María Hernández', 'maria@proveo.mx', '+525522220002', @hash, 'proveedor'),
  ('b1000000-0000-4000-8000-000000000003', 'Roberto Sánchez', 'roberto@proveo.mx', '+525522220003', @hash, 'proveedor'),
  ('b1000000-0000-4000-8000-000000000004', 'Laura Gómez', 'laura@proveo.mx', '+525522220004', @hash, 'proveedor'),
  ('b1000000-0000-4000-8000-000000000005', 'Pedro Ramírez', 'pedro@proveo.mx', '+525522220005', @hash, 'proveedor'),
  ('b1000000-0000-4000-8000-000000000006', 'Sofía Torres', 'sofia@proveo.mx', '+525522220006', @hash, 'proveedor'),
  ('b1000000-0000-4000-8000-000000000007', 'Miguel Flores', 'miguel@proveo.mx', '+525522220007', @hash, 'proveedor'),
  ('b1000000-0000-4000-8000-000000000008', 'Diana Castro', 'diana@proveo.mx', '+525522220008', @hash, 'proveedor');

-- Perfiles de proveedor ------------------------------------------------------
INSERT INTO perfiles_proveedor (
  usuario_id, nombre_negocio, tipo_servicio, formacion, descripcion, servicio_domicilio,
  colonia, codigo_postal, zona_id, telefono, fotos_trabajo, solo_cotizacion, costo_aproximado
) VALUES
  ('b1000000-0000-4000-8000-000000000001', 'Plomería Pérez', 'Plomero', 'Técnico en instalaciones hidráulicas, 12 años de experiencia.',
   'Reparación de fugas, instalación de calentadores, destape de drenajes y mantenimiento de tinacos. Atiendo urgencias el mismo día.',
   TRUE, 'Coyoacán Centro', '04000', 1, '+525522220001', JSON_ARRAY(), FALSE, 450.00),
  ('b1000000-0000-4000-8000-000000000002', 'Eléctrica Hernández', 'Electricista', 'Ingeniera electricista certificada.',
   'Instalaciones eléctricas residenciales, cambio de centros de carga, contactos, iluminación LED y diagnóstico de cortos.',
   TRUE, 'Villa Coyoacán', '04100', 1, '+525522220002', JSON_ARRAY(), FALSE, 500.00),
  ('b1000000-0000-4000-8000-000000000003', 'Carpintería Sánchez', 'Carpintero', 'Taller familiar desde 1998.',
   'Muebles a la medida, closets, cocinas integrales y reparación de puertas. Trabajo con madera de pino, encino y MDF.',
   FALSE, 'Del Valle Centro', '03100', 2, '+525522220003', JSON_ARRAY(), TRUE, NULL),
  ('b1000000-0000-4000-8000-000000000004', 'Brillo Total', 'Limpieza profesional', NULL,
   'Limpieza profunda de casas y departamentos, lavado de salas y alfombras, limpieza post-obra.',
   TRUE, 'Narvarte Poniente', '03020', 2, '+525522220004', JSON_ARRAY(), FALSE, 600.00),
  ('b1000000-0000-4000-8000-000000000005', 'Jardines Ramírez', 'Jardinero', 'Curso de paisajismo en la UNAM.',
   'Mantenimiento de jardines, poda de árboles, instalación de pasto y sistemas de riego.',
   TRUE, 'Roma Norte', '06700', 3, '+525522220005', JSON_ARRAY(), FALSE, 350.00),
  ('b1000000-0000-4000-8000-000000000006', 'Color y Forma', 'Pintora', NULL,
   'Pintura interior y exterior, impermeabilización y acabados decorativos.',
   TRUE, 'Polanco', '11560', 4, '+525522220006', JSON_ARRAY(), TRUE, NULL),
  ('b1000000-0000-4000-8000-000000000007', 'Cerrajería 24h', 'Cerrajero y herrero', NULL,
   'Apertura de puertas, cambio de chapas, duplicado de llaves y fabricación de protecciones y rejas.',
   TRUE, 'Copilco Universidad', '04310', 1, '+525522220007', JSON_ARRAY(), FALSE, 300.00),
  ('b1000000-0000-4000-8000-000000000008', 'FríoMax', 'Técnica en refrigeración', 'Certificación en sistemas de aire acondicionado tipo minisplit.',
   'Instalación y mantenimiento de minisplits, reparación de refrigeradores y lavadoras.',
   TRUE, 'Tlalpan Centro', '14000', 5, '+525522220008', JSON_ARRAY(), FALSE, 800.00);

INSERT INTO proveedor_categorias (proveedor_id, categoria_id) VALUES
  ('b1000000-0000-4000-8000-000000000001', 1),
  ('b1000000-0000-4000-8000-000000000002', 2),
  ('b1000000-0000-4000-8000-000000000003', 3),
  ('b1000000-0000-4000-8000-000000000004', 4),
  ('b1000000-0000-4000-8000-000000000005', 5),
  ('b1000000-0000-4000-8000-000000000006', 6),
  ('b1000000-0000-4000-8000-000000000006', 8),
  ('b1000000-0000-4000-8000-000000000007', 7),
  ('b1000000-0000-4000-8000-000000000007', 12),
  ('b1000000-0000-4000-8000-000000000008', 9),
  ('b1000000-0000-4000-8000-000000000008', 10);

-- Catálogo de servicios ------------------------------------------------------
INSERT INTO servicios (id, proveedor_id, titulo, descripcion, precio, cotizable) VALUES
  ('c1000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', 'Reparación de fuga', 'Detección y reparación de fugas en tubería visible.', 450.00, FALSE),
  ('c1000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-000000000001', 'Instalación de calentador', 'Instalación de calentador de paso o depósito, sin incluir el equipo.', 1200.00, FALSE),
  ('c1000000-0000-4000-8000-000000000003', 'b1000000-0000-4000-8000-000000000001', 'Destape de drenaje', 'Destape con guía mecánica.', NULL, TRUE),
  ('c1000000-0000-4000-8000-000000000004', 'b1000000-0000-4000-8000-000000000002', 'Cambio de contactos', 'Sustitución de contactos y apagadores (precio por pieza).', 150.00, FALSE),
  ('c1000000-0000-4000-8000-000000000005', 'b1000000-0000-4000-8000-000000000002', 'Revisión de instalación', 'Diagnóstico completo de la instalación eléctrica.', 500.00, FALSE),
  ('c1000000-0000-4000-8000-000000000006', 'b1000000-0000-4000-8000-000000000003', 'Closet a la medida', 'Diseño y fabricación de closets.', NULL, TRUE),
  ('c1000000-0000-4000-8000-000000000007', 'b1000000-0000-4000-8000-000000000003', 'Ajuste de puertas', 'Cepillado, cambio de bisagras y ajuste.', 350.00, FALSE),
  ('c1000000-0000-4000-8000-000000000008', 'b1000000-0000-4000-8000-000000000004', 'Limpieza profunda', 'Departamento de hasta 80 m².', 900.00, FALSE),
  ('c1000000-0000-4000-8000-000000000009', 'b1000000-0000-4000-8000-000000000004', 'Lavado de sala', 'Sala de 3 piezas.', 650.00, FALSE),
  ('c1000000-0000-4000-8000-000000000010', 'b1000000-0000-4000-8000-000000000005', 'Mantenimiento de jardín', 'Corte de pasto y poda ligera.', 350.00, FALSE),
  ('c1000000-0000-4000-8000-000000000011', 'b1000000-0000-4000-8000-000000000006', 'Pintura de habitación', 'Incluye mano de obra, sin pintura.', NULL, TRUE),
  ('c1000000-0000-4000-8000-000000000012', 'b1000000-0000-4000-8000-000000000007', 'Apertura de puerta', 'Sin dañar la chapa.', 300.00, FALSE),
  ('c1000000-0000-4000-8000-000000000013', 'b1000000-0000-4000-8000-000000000008', 'Mantenimiento de minisplit', 'Limpieza de evaporador y condensador.', 800.00, FALSE);

-- Solicitudes ----------------------------------------------------------------
INSERT INTO solicitudes (id, cliente_id, proveedor_id, servicio_id, descripcion, fecha_servicio, direccion, costo_acordado, estado, motivo, creado_en) VALUES
  ('d1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', 'c1000000-0000-4000-8000-000000000001',
   'Hay una fuga debajo del fregadero de la cocina.', DATE_SUB(CURDATE(), INTERVAL 20 DAY), 'Calle Higuera 12, Coyoacán', 650.00, 'finalizada', NULL, NOW() - INTERVAL 22 DAY),
  ('d1000000-0000-4000-8000-000000000002', 'a1000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000002', 'c1000000-0000-4000-8000-000000000005',
   'Se bota el interruptor cada que conecto el microondas.', DATE_SUB(CURDATE(), INTERVAL 6 DAY), 'Calle Higuera 12, Coyoacán', 900.00, 'finalizada', NULL, NOW() - INTERVAL 8 DAY),
  ('d1000000-0000-4000-8000-000000000003', 'a1000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000003', 'c1000000-0000-4000-8000-000000000006',
   'Necesito un closet de 2 m de ancho para la recámara principal.', DATE_ADD(CURDATE(), INTERVAL 5 DAY), 'Calle Higuera 12, Coyoacán', 7500.00, 'aceptada', NULL, NOW() - INTERVAL 3 DAY),
  ('d1000000-0000-4000-8000-000000000004', 'a1000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000004', 'c1000000-0000-4000-8000-000000000008',
   'Limpieza profunda antes de una mudanza.', DATE_ADD(CURDATE(), INTERVAL 9 DAY), 'Calle Higuera 12, Coyoacán', NULL, 'pendiente', NULL, NOW() - INTERVAL 1 DAY),
  ('d1000000-0000-4000-8000-000000000005', 'a1000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', 'c1000000-0000-4000-8000-000000000002',
   'Instalar calentador de paso nuevo (ya lo compré).', CURDATE(), 'Calle Higuera 12, Coyoacán', 1200.00, 'en_proceso', NULL, NOW() - INTERVAL 2 DAY),
  ('d1000000-0000-4000-8000-000000000006', 'a1000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-000000000001', 'c1000000-0000-4000-8000-000000000003',
   'Drenaje del baño tapado.', DATE_SUB(CURDATE(), INTERVAL 30 DAY), 'Av. Universidad 1000', 700.00, 'finalizada', NULL, NOW() - INTERVAL 31 DAY),
  ('d1000000-0000-4000-8000-000000000007', 'a1000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-000000000002', 'c1000000-0000-4000-8000-000000000004',
   'Cambiar 6 contactos de la sala.', DATE_SUB(CURDATE(), INTERVAL 15 DAY), 'Av. Universidad 1000', 900.00, 'finalizada', NULL, NOW() - INTERVAL 16 DAY),
  ('d1000000-0000-4000-8000-000000000008', 'a1000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-000000000005', 'c1000000-0000-4000-8000-000000000010',
   'Corte de pasto en jardín trasero.', DATE_SUB(CURDATE(), INTERVAL 12 DAY), 'Av. Universidad 1000', 350.00, 'finalizada', NULL, NOW() - INTERVAL 13 DAY),
  ('d1000000-0000-4000-8000-000000000009', 'a1000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-000000000001', 'c1000000-0000-4000-8000-000000000001',
   'Gotea la llave del lavabo.', DATE_ADD(CURDATE(), INTERVAL 3 DAY), 'Av. Universidad 1000', NULL, 'pendiente', NULL, NOW() - INTERVAL 5 HOUR),
  ('d1000000-0000-4000-8000-000000000010', 'a1000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-000000000006', 'c1000000-0000-4000-8000-000000000011',
   'Pintar la fachada de la casa.', DATE_SUB(CURDATE(), INTERVAL 4 DAY), 'Av. Universidad 1000', NULL, 'rechazada', 'No tengo disponibilidad en esas fechas.', NOW() - INTERVAL 10 DAY);

INSERT INTO solicitud_eventos (solicitud_id, estado_anterior, estado_nuevo, usuario_id, nota, creado_en) VALUES
  ('d1000000-0000-4000-8000-000000000001', NULL, 'pendiente', 'a1000000-0000-4000-8000-000000000001', NULL, NOW() - INTERVAL 22 DAY),
  ('d1000000-0000-4000-8000-000000000001', 'pendiente', 'aceptada', 'b1000000-0000-4000-8000-000000000001', NULL, NOW() - INTERVAL 21 DAY),
  ('d1000000-0000-4000-8000-000000000001', 'aceptada', 'en_proceso', 'b1000000-0000-4000-8000-000000000001', NULL, NOW() - INTERVAL 20 DAY),
  ('d1000000-0000-4000-8000-000000000001', 'en_proceso', 'finalizada', 'b1000000-0000-4000-8000-000000000001', NULL, NOW() - INTERVAL 20 DAY),
  ('d1000000-0000-4000-8000-000000000002', NULL, 'pendiente', 'a1000000-0000-4000-8000-000000000001', NULL, NOW() - INTERVAL 8 DAY),
  ('d1000000-0000-4000-8000-000000000002', 'pendiente', 'aceptada', 'b1000000-0000-4000-8000-000000000002', NULL, NOW() - INTERVAL 7 DAY),
  ('d1000000-0000-4000-8000-000000000002', 'aceptada', 'en_proceso', 'b1000000-0000-4000-8000-000000000002', NULL, NOW() - INTERVAL 6 DAY),
  ('d1000000-0000-4000-8000-000000000002', 'en_proceso', 'finalizada', 'b1000000-0000-4000-8000-000000000002', NULL, NOW() - INTERVAL 6 DAY),
  ('d1000000-0000-4000-8000-000000000003', NULL, 'pendiente', 'a1000000-0000-4000-8000-000000000001', NULL, NOW() - INTERVAL 3 DAY),
  ('d1000000-0000-4000-8000-000000000003', 'pendiente', 'aceptada', 'b1000000-0000-4000-8000-000000000003', NULL, NOW() - INTERVAL 2 DAY),
  ('d1000000-0000-4000-8000-000000000004', NULL, 'pendiente', 'a1000000-0000-4000-8000-000000000001', NULL, NOW() - INTERVAL 1 DAY),
  ('d1000000-0000-4000-8000-000000000005', NULL, 'pendiente', 'a1000000-0000-4000-8000-000000000001', NULL, NOW() - INTERVAL 2 DAY),
  ('d1000000-0000-4000-8000-000000000005', 'pendiente', 'aceptada', 'b1000000-0000-4000-8000-000000000001', NULL, NOW() - INTERVAL 2 DAY),
  ('d1000000-0000-4000-8000-000000000005', 'aceptada', 'en_proceso', 'b1000000-0000-4000-8000-000000000001', NULL, NOW() - INTERVAL 3 HOUR),
  ('d1000000-0000-4000-8000-000000000006', NULL, 'pendiente', 'a1000000-0000-4000-8000-000000000002', NULL, NOW() - INTERVAL 31 DAY),
  ('d1000000-0000-4000-8000-000000000006', 'pendiente', 'aceptada', 'b1000000-0000-4000-8000-000000000001', NULL, NOW() - INTERVAL 31 DAY),
  ('d1000000-0000-4000-8000-000000000006', 'aceptada', 'en_proceso', 'b1000000-0000-4000-8000-000000000001', NULL, NOW() - INTERVAL 30 DAY),
  ('d1000000-0000-4000-8000-000000000006', 'en_proceso', 'finalizada', 'b1000000-0000-4000-8000-000000000001', NULL, NOW() - INTERVAL 30 DAY),
  ('d1000000-0000-4000-8000-000000000007', NULL, 'pendiente', 'a1000000-0000-4000-8000-000000000002', NULL, NOW() - INTERVAL 16 DAY),
  ('d1000000-0000-4000-8000-000000000007', 'pendiente', 'aceptada', 'b1000000-0000-4000-8000-000000000002', NULL, NOW() - INTERVAL 16 DAY),
  ('d1000000-0000-4000-8000-000000000007', 'aceptada', 'en_proceso', 'b1000000-0000-4000-8000-000000000002', NULL, NOW() - INTERVAL 15 DAY),
  ('d1000000-0000-4000-8000-000000000007', 'en_proceso', 'finalizada', 'b1000000-0000-4000-8000-000000000002', NULL, NOW() - INTERVAL 15 DAY),
  ('d1000000-0000-4000-8000-000000000008', NULL, 'pendiente', 'a1000000-0000-4000-8000-000000000002', NULL, NOW() - INTERVAL 13 DAY),
  ('d1000000-0000-4000-8000-000000000008', 'pendiente', 'aceptada', 'b1000000-0000-4000-8000-000000000005', NULL, NOW() - INTERVAL 13 DAY),
  ('d1000000-0000-4000-8000-000000000008', 'aceptada', 'en_proceso', 'b1000000-0000-4000-8000-000000000005', NULL, NOW() - INTERVAL 12 DAY),
  ('d1000000-0000-4000-8000-000000000008', 'en_proceso', 'finalizada', 'b1000000-0000-4000-8000-000000000005', NULL, NOW() - INTERVAL 12 DAY),
  ('d1000000-0000-4000-8000-000000000009', NULL, 'pendiente', 'a1000000-0000-4000-8000-000000000002', NULL, NOW() - INTERVAL 5 HOUR),
  ('d1000000-0000-4000-8000-000000000010', NULL, 'pendiente', 'a1000000-0000-4000-8000-000000000002', NULL, NOW() - INTERVAL 10 DAY),
  ('d1000000-0000-4000-8000-000000000010', 'pendiente', 'rechazada', 'b1000000-0000-4000-8000-000000000006', 'No tengo disponibilidad en esas fechas.', NOW() - INTERVAL 9 DAY);

-- La fecha de última actualización corresponde al último cambio de estado.
UPDATE solicitudes s
SET s.actualizado_en = (SELECT MAX(e.creado_en) FROM solicitud_eventos e WHERE e.solicitud_id = s.id);

-- Reseñas (los promedios se calculan en 003_procedimiento.sql) ----------------
INSERT INTO resenas (id, solicitud_id, proveedor_id, cliente_id, calificacion, comentario, creado_en) VALUES
  ('e1000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001',
   5, 'Llegó puntual y dejó todo limpio. Muy recomendable.', NOW() - INTERVAL 19 DAY),
  ('e1000000-0000-4000-8000-000000000002', 'd1000000-0000-4000-8000-000000000006', 'b1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000002',
   4, 'Buen trabajo, aunque tardó un poco más de lo esperado.', NOW() - INTERVAL 29 DAY),
  ('e1000000-0000-4000-8000-000000000003', 'd1000000-0000-4000-8000-000000000007', 'b1000000-0000-4000-8000-000000000002', 'a1000000-0000-4000-8000-000000000002',
   5, 'Excelente servicio, explicó todo con claridad.', NOW() - INTERVAL 14 DAY),
  ('e1000000-0000-4000-8000-000000000004', 'd1000000-0000-4000-8000-000000000008', 'b1000000-0000-4000-8000-000000000005', 'a1000000-0000-4000-8000-000000000002',
   3, 'Cumplió, pero no recogió todo el pasto cortado.', NOW() - INTERVAL 11 DAY);

-- Chat -----------------------------------------------------------------------
INSERT INTO mensajes_chat (id, solicitud_id, emisor_id, contenido, creado_en, leido_en) VALUES
  ('f1000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000003', 'b1000000-0000-4000-8000-000000000003',
   'Hola Ana, ya revisé tu solicitud. ¿Me compartes las medidas exactas del espacio?', NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 2 DAY),
  ('f1000000-0000-4000-8000-000000000002', 'd1000000-0000-4000-8000-000000000003', 'a1000000-0000-4000-8000-000000000001',
   'Claro: 2.05 m de ancho, 2.40 m de alto y 60 cm de fondo.', NOW() - INTERVAL 2 DAY + INTERVAL 1 HOUR, NOW() - INTERVAL 2 DAY + INTERVAL 2 HOUR),
  ('f1000000-0000-4000-8000-000000000003', 'd1000000-0000-4000-8000-000000000003', 'b1000000-0000-4000-8000-000000000003',
   'Perfecto. El costo queda en $7,500 con herrajes incluidos. Paso el lunes a tomar medidas.', NOW() - INTERVAL 1 DAY, NULL),
  ('f1000000-0000-4000-8000-000000000004', 'd1000000-0000-4000-8000-000000000005', 'b1000000-0000-4000-8000-000000000001',
   'Voy en camino, llego en 20 minutos.', NOW() - INTERVAL 3 HOUR, NOW() - INTERVAL 3 HOUR),
  ('f1000000-0000-4000-8000-000000000005', 'd1000000-0000-4000-8000-000000000005', 'a1000000-0000-4000-8000-000000000001',
   '¡Gracias! Aquí te espero.', NOW() - INTERVAL 170 MINUTE, NULL);

INSERT INTO notificaciones (usuario_id, tipo, titulo, mensaje, enlace, leida, creado_en) VALUES
  ('b1000000-0000-4000-8000-000000000001', 'solicitud_nueva', 'Nueva solicitud', 'Carlos Méndez solicitó: Gotea la llave del lavabo.', '/panel', FALSE, NOW() - INTERVAL 5 HOUR),
  ('b1000000-0000-4000-8000-000000000004', 'solicitud_nueva', 'Nueva solicitud', 'Ana López solicitó: Limpieza profunda antes de una mudanza.', '/panel', FALSE, NOW() - INTERVAL 1 DAY),
  ('a1000000-0000-4000-8000-000000000001', 'solicitud_finalizada', 'Servicio finalizado', 'Eléctrica Hernández marcó tu servicio como finalizado. ¡Califícalo!', '/panel', FALSE, NOW() - INTERVAL 6 DAY);

-- San Luis Potosí -------------------------------------------------------------
INSERT INTO usuarios (id, nombre, email, telefono, password_hash, rol) VALUES
  ('a1000000-0000-4000-8000-000000000003', 'Lucía Martínez', 'lucia@proveo.mx', '+524441110003', @hash, 'cliente'),
  ('b1000000-0000-4000-8000-000000000009', 'Héctor Rangel', 'hector@proveo.mx', '+524442220009', @hash, 'proveedor'),
  ('b1000000-0000-4000-8000-000000000010', 'Patricia Zavala', 'patricia@proveo.mx', '+524442220010', @hash, 'proveedor'),
  ('b1000000-0000-4000-8000-000000000011', 'Jorge Castillo', 'jorge@proveo.mx', '+524442220011', @hash, 'proveedor'),
  ('b1000000-0000-4000-8000-000000000012', 'Rosa Loredo', 'rosa@proveo.mx', '+524442220012', @hash, 'proveedor'),
  ('b1000000-0000-4000-8000-000000000013', 'Alejandro Ortiz', 'alejandro@proveo.mx', '+524442220013', @hash, 'proveedor');

INSERT INTO perfiles_proveedor (
  usuario_id, nombre_negocio, tipo_servicio, formacion, descripcion, servicio_domicilio,
  colonia, codigo_postal, zona_id, telefono, fotos_trabajo, solo_cotizacion, costo_aproximado
) VALUES
  ('b1000000-0000-4000-8000-000000000009', 'Plomería Rangel', 'Plomero', '15 años de experiencia en el centro de la ciudad.',
   'Fugas, destape de drenajes, instalación de tinacos y calentadores solares. Servicio en todo San Luis Potosí.',
   TRUE, 'Barrio de Tequisquiapan', '78250', 9, '+524442220009', JSON_ARRAY(), FALSE, 400.00),
  ('b1000000-0000-4000-8000-000000000010', 'Electricidad Zavala', 'Electricista', 'Técnica electricista certificada.',
   'Instalaciones residenciales, cambio de cableado, centros de carga y diagnóstico de fallas.',
   TRUE, 'Lomas 3a Sección', '78216', 10, '+524442220010', JSON_ARRAY(), FALSE, 450.00),
  ('b1000000-0000-4000-8000-000000000011', 'Carpintería Castillo', 'Carpintero', 'Taller familiar.',
   'Puertas, closets, cocinas integrales y restauración de muebles de madera.',
   FALSE, 'Del Valle', '78200', 11, '+524442220011', JSON_ARRAY(), TRUE, NULL),
  ('b1000000-0000-4000-8000-000000000012', 'Limpieza Loredo', 'Limpieza profesional', NULL,
   'Limpieza de casas, oficinas y post-obra; lavado de alfombras y salas.',
   TRUE, 'Jardín', '78270', 11, '+524442220012', JSON_ARRAY(), FALSE, 550.00),
  ('b1000000-0000-4000-8000-000000000013', 'Climas Ortiz', 'Técnico en refrigeración', 'Certificación en minisplit e inverter.',
   'Instalación y mantenimiento de minisplits y reparación de refrigeradores en San Luis Potosí y Soledad.',
   TRUE, 'Central', '78434', 13, '+524442220013', JSON_ARRAY(), FALSE, 750.00);

INSERT INTO proveedor_categorias (proveedor_id, categoria_id) VALUES
  ('b1000000-0000-4000-8000-000000000009', 1),
  ('b1000000-0000-4000-8000-000000000010', 2),
  ('b1000000-0000-4000-8000-000000000011', 3),
  ('b1000000-0000-4000-8000-000000000012', 4),
  ('b1000000-0000-4000-8000-000000000013', 9),
  ('b1000000-0000-4000-8000-000000000013', 10);

INSERT INTO servicios (id, proveedor_id, titulo, descripcion, precio, cotizable) VALUES
  ('c1000000-0000-4000-8000-000000000014', 'b1000000-0000-4000-8000-000000000009', 'Reparación de fuga', 'Fugas en tubería visible o bajo tarja.', 400.00, FALSE),
  ('c1000000-0000-4000-8000-000000000015', 'b1000000-0000-4000-8000-000000000009', 'Instalación de tinaco', 'Tinaco de hasta 1,100 litros, sin incluir el equipo.', 900.00, FALSE),
  ('c1000000-0000-4000-8000-000000000016', 'b1000000-0000-4000-8000-000000000010', 'Revisión eléctrica', 'Diagnóstico completo de la instalación.', 450.00, FALSE),
  ('c1000000-0000-4000-8000-000000000017', 'b1000000-0000-4000-8000-000000000010', 'Cambio de centro de carga', 'Incluye mano de obra.', 1500.00, FALSE),
  ('c1000000-0000-4000-8000-000000000018', 'b1000000-0000-4000-8000-000000000011', 'Cocina integral', 'Diseño y fabricación a la medida.', NULL, TRUE),
  ('c1000000-0000-4000-8000-000000000019', 'b1000000-0000-4000-8000-000000000012', 'Limpieza de casa', 'Casa de hasta 120 m².', 850.00, FALSE),
  ('c1000000-0000-4000-8000-000000000020', 'b1000000-0000-4000-8000-000000000013', 'Mantenimiento de minisplit', 'Limpieza profunda de evaporador y condensador.', 750.00, FALSE);

INSERT INTO solicitudes (id, cliente_id, proveedor_id, servicio_id, descripcion, fecha_servicio, direccion, costo_acordado, estado, motivo, creado_en) VALUES
  ('d1000000-0000-4000-8000-000000000011', 'a1000000-0000-4000-8000-000000000003', 'b1000000-0000-4000-8000-000000000009', 'c1000000-0000-4000-8000-000000000014',
   'Gotea la tubería debajo del lavabo del baño.', DATE_SUB(CURDATE(), INTERVAL 14 DAY), 'Av. Venustiano Carranza 1200, Tequisquiapan', 400.00, 'finalizada', NULL, NOW() - INTERVAL 15 DAY),
  ('d1000000-0000-4000-8000-000000000012', 'a1000000-0000-4000-8000-000000000003', 'b1000000-0000-4000-8000-000000000010', 'c1000000-0000-4000-8000-000000000016',
   'Se apagan los contactos de la cocina.', DATE_SUB(CURDATE(), INTERVAL 7 DAY), 'Av. Venustiano Carranza 1200, Tequisquiapan', 450.00, 'finalizada', NULL, NOW() - INTERVAL 8 DAY),
  ('d1000000-0000-4000-8000-000000000013', 'a1000000-0000-4000-8000-000000000003', 'b1000000-0000-4000-8000-000000000013', 'c1000000-0000-4000-8000-000000000020',
   'Mantenimiento del minisplit de la recámara.', DATE_ADD(CURDATE(), INTERVAL 4 DAY), 'Av. Venustiano Carranza 1200, Tequisquiapan', NULL, 'pendiente', NULL, NOW() - INTERVAL 2 HOUR);

INSERT INTO solicitud_eventos (solicitud_id, estado_anterior, estado_nuevo, usuario_id, nota, creado_en) VALUES
  ('d1000000-0000-4000-8000-000000000011', NULL, 'pendiente', 'a1000000-0000-4000-8000-000000000003', NULL, NOW() - INTERVAL 15 DAY),
  ('d1000000-0000-4000-8000-000000000011', 'pendiente', 'aceptada', 'b1000000-0000-4000-8000-000000000009', NULL, NOW() - INTERVAL 15 DAY),
  ('d1000000-0000-4000-8000-000000000011', 'aceptada', 'en_proceso', 'b1000000-0000-4000-8000-000000000009', NULL, NOW() - INTERVAL 14 DAY),
  ('d1000000-0000-4000-8000-000000000011', 'en_proceso', 'finalizada', 'b1000000-0000-4000-8000-000000000009', NULL, NOW() - INTERVAL 14 DAY),
  ('d1000000-0000-4000-8000-000000000012', NULL, 'pendiente', 'a1000000-0000-4000-8000-000000000003', NULL, NOW() - INTERVAL 8 DAY),
  ('d1000000-0000-4000-8000-000000000012', 'pendiente', 'aceptada', 'b1000000-0000-4000-8000-000000000010', NULL, NOW() - INTERVAL 8 DAY),
  ('d1000000-0000-4000-8000-000000000012', 'aceptada', 'en_proceso', 'b1000000-0000-4000-8000-000000000010', NULL, NOW() - INTERVAL 7 DAY),
  ('d1000000-0000-4000-8000-000000000012', 'en_proceso', 'finalizada', 'b1000000-0000-4000-8000-000000000010', NULL, NOW() - INTERVAL 7 DAY),
  ('d1000000-0000-4000-8000-000000000013', NULL, 'pendiente', 'a1000000-0000-4000-8000-000000000003', NULL, NOW() - INTERVAL 2 HOUR);

UPDATE solicitudes s
SET s.actualizado_en = (SELECT MAX(e.creado_en) FROM solicitud_eventos e WHERE e.solicitud_id = s.id)
WHERE s.id IN ('d1000000-0000-4000-8000-000000000011', 'd1000000-0000-4000-8000-000000000012', 'd1000000-0000-4000-8000-000000000013');

INSERT INTO resenas (id, solicitud_id, proveedor_id, cliente_id, calificacion, comentario, creado_en) VALUES
  ('e1000000-0000-4000-8000-000000000005', 'd1000000-0000-4000-8000-000000000011', 'b1000000-0000-4000-8000-000000000009', 'a1000000-0000-4000-8000-000000000003', 5, 'Muy puntual y dejó todo limpio. Lo recomiendo.', NOW() - INTERVAL 13 DAY),
  ('e1000000-0000-4000-8000-000000000006', 'd1000000-0000-4000-8000-000000000012', 'b1000000-0000-4000-8000-000000000010', 'a1000000-0000-4000-8000-000000000003', 4, 'Resolvió la falla rápido; llegó un poco tarde.', NOW() - INTERVAL 6 DAY);

INSERT INTO notificaciones (usuario_id, tipo, titulo, mensaje, enlace, leida, creado_en) VALUES
  ('b1000000-0000-4000-8000-000000000013', 'solicitud_nueva', 'Nueva solicitud', 'Lucía Martínez solicitó: Mantenimiento del minisplit de la recámara.', '/panel', FALSE, NOW() - INTERVAL 2 HOUR);
