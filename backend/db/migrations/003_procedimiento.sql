-- Procedimientos y disparadores de Proveo.
-- El promedio de calificación de cada proveedor se recalcula en la base de datos
-- cada vez que se crea, modera o elimina una reseña (HU 24). Solo cuentan las
-- reseñas visibles, de modo que ocultar una reseña desde el panel de
-- administración (HU 28) también actualiza el promedio.
SET NAMES utf8mb4;

DELIMITER $$

CREATE PROCEDURE recalcular_calificacion(IN p_proveedor_id CHAR(36))
BEGIN
  UPDATE perfiles_proveedor p
  SET p.promedio_calificacion = COALESCE((
        SELECT ROUND(AVG(r.calificacion), 2)
        FROM resenas r
        WHERE r.proveedor_id = p_proveedor_id AND r.visible = TRUE
      ), 0),
      p.total_resenas = (
        SELECT COUNT(*)
        FROM resenas r
        WHERE r.proveedor_id = p_proveedor_id AND r.visible = TRUE
      )
  WHERE p.usuario_id = p_proveedor_id;
END$$

CREATE TRIGGER trg_resenas_after_insert
AFTER INSERT ON resenas
FOR EACH ROW
BEGIN
  CALL recalcular_calificacion(NEW.proveedor_id);
END$$

CREATE TRIGGER trg_resenas_after_update
AFTER UPDATE ON resenas
FOR EACH ROW
BEGIN
  CALL recalcular_calificacion(NEW.proveedor_id);
END$$

CREATE TRIGGER trg_resenas_after_delete
AFTER DELETE ON resenas
FOR EACH ROW
BEGIN
  CALL recalcular_calificacion(OLD.proveedor_id);
END$$

DELIMITER ;

-- Las reseñas de 002_datos.sql se insertan antes de crear los disparadores.
UPDATE perfiles_proveedor p
SET p.promedio_calificacion = COALESCE((
      SELECT ROUND(AVG(r.calificacion), 2) FROM resenas r
      WHERE r.proveedor_id = p.usuario_id AND r.visible = TRUE
    ), 0),
    p.total_resenas = (
      SELECT COUNT(*) FROM resenas r
      WHERE r.proveedor_id = p.usuario_id AND r.visible = TRUE
    );
