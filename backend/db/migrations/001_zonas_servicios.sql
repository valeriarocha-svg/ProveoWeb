-- Catálogos de zonas, códigos postales y categorías de servicio.
-- Incluye alcaldías de la Ciudad de México y zonas de San Luis Potosí y Soledad de
-- Graciano Sánchez (códigos postales de SEPOMEX). Un código postal pertenece a una sola zona.
SET NAMES utf8mb4;

INSERT INTO zonas (id, nombre, ciudad, estado) VALUES
  (1, 'Coyoacán', 'Ciudad de México', 'CDMX'),
  (2, 'Benito Juárez', 'Ciudad de México', 'CDMX'),
  (3, 'Cuauhtémoc', 'Ciudad de México', 'CDMX'),
  (4, 'Miguel Hidalgo', 'Ciudad de México', 'CDMX'),
  (5, 'Tlalpan', 'Ciudad de México', 'CDMX'),
  (6, 'Iztapalapa', 'Ciudad de México', 'CDMX'),
  (7, 'Álvaro Obregón', 'Ciudad de México', 'CDMX'),
  (8, 'Gustavo A. Madero', 'Ciudad de México', 'CDMX'),
  (9, 'Centro Histórico', 'San Luis Potosí', 'San Luis Potosí'),
  (10, 'Lomas', 'San Luis Potosí', 'San Luis Potosí'),
  (11, 'Del Valle y Jardín', 'San Luis Potosí', 'San Luis Potosí'),
  (12, 'Oriente e Industrial Aviación', 'San Luis Potosí', 'San Luis Potosí'),
  (13, 'Soledad de Graciano Sánchez', 'Soledad de Graciano Sánchez', 'San Luis Potosí');

INSERT INTO codigos_postales (codigo_postal, colonia, zona_id) VALUES
  ('04000', 'Coyoacán Centro', 1),
  ('04100', 'Villa Coyoacán', 1),
  ('04310', 'Copilco Universidad', 1),
  ('04510', 'Ciudad Universitaria', 1),
  ('03100', 'Del Valle Centro', 2),
  ('03020', 'Narvarte Poniente', 2),
  ('03810', 'Nápoles', 2),
  ('03300', 'Portales Norte', 2),
  ('06700', 'Roma Norte', 3),
  ('06140', 'Condesa', 3),
  ('06600', 'Juárez', 3),
  ('06000', 'Centro', 3),
  ('11560', 'Polanco', 4),
  ('11800', 'Escandón', 4),
  ('11000', 'Lomas de Chapultepec', 4),
  ('14000', 'Tlalpan Centro', 5),
  ('14200', 'Pedregal de San Nicolás', 5),
  ('14300', 'Villa Coapa', 5),
  ('09000', 'Iztapalapa Centro', 6),
  ('09400', 'Granjas San Antonio', 6),
  ('01000', 'San Ángel', 7),
  ('01780', 'Olivar de los Padres', 7),
  ('07300', 'Lindavista', 8),
  ('07050', 'Villa Gustavo A. Madero', 8);

-- San Luis Potosí y Soledad de Graciano Sánchez
INSERT INTO codigos_postales (codigo_postal, colonia, zona_id) VALUES
  ('78000', 'San Luis Potosí Centro', 9),
  ('78038', 'Barrio de Tlaxcala', 9),
  ('78049', 'Barrio Santiago del Río', 9),
  ('78250', 'Barrio de Tequisquiapan', 9),
  ('78210', 'Lomas 1a Sección', 10),
  ('78210', 'Lomas 2a Sección', 10),
  ('78216', 'Lomas 3a Sección', 10),
  ('78216', 'Lomas 4a Sección', 10),
  ('78380', 'Bellas Lomas', 10),
  ('78200', 'Del Valle', 11),
  ('78270', 'Jardín', 11),
  ('78270', 'Burócrata', 11),
  ('78280', 'Himno Nacional', 11),
  ('78260', 'Las Águilas', 11),
  ('78140', 'Industrial Aviación', 12),
  ('78174', 'Damián Carmona', 12),
  ('78109', 'Las Flores', 12),
  ('78430', 'Las Flores', 13),
  ('78434', 'Central', 13),
  ('78434', 'Jardín Chapultepec', 13),
  ('78436', 'General Genovevo Rivas Guillén', 13),
  ('78436', 'Hogares Ferrocarrileros', 13);

INSERT INTO categorias (id, nombre, icono) VALUES
  (1, 'Plomería', 'droplets'),
  (2, 'Electricidad', 'zap'),
  (3, 'Carpintería', 'hammer'),
  (4, 'Limpieza', 'sparkles'),
  (5, 'Jardinería', 'leaf'),
  (6, 'Pintura', 'paint-roller'),
  (7, 'Cerrajería', 'key-round'),
  (8, 'Albañilería', 'brick-wall'),
  (9, 'Aire acondicionado', 'snowflake'),
  (10, 'Electrodomésticos', 'washing-machine'),
  (11, 'Mudanzas', 'truck'),
  (12, 'Herrería', 'anvil');
