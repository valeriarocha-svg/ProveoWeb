# Backend de Proveo

API Express + MySQL 8. La forma más sencilla de configurarlo es con el script de la raíz (`python scripts/proveo.py setup` y `python scripts/proveo.py db`); consulta el [README principal](../README.md).

## Configuración

Las variables se leen del `.env` de la raíz (ver `.env.example`): `PORT`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET` y, opcionalmente, `FRONTEND_URL`, `CORS_ORIGIN` y `SMTP_*`.

## Base de datos

Los scripts de `db/` se ejecutan en este orden (Docker los carga solo la primera vez):

1. `init.sql`: juego de caracteres utf8mb4.
2. `migrations/001_esquema.sql`: tablas.
3. `migrations/001_zonas_servicios.sql`: zonas (alcaldías de la CDMX), códigos postales y categorías.
4. `migrations/002_datos.sql`: usuarios, solicitudes, reseñas y pagos de demostración.
5. `migrations/003_procedimiento.sql`: procedimiento `recalcular_calificacion` y disparadores que actualizan el promedio de cada proveedor al crear, ocultar o borrar reseñas.

## Estructura

- `src/routes/`: rutas por recurso. Las más pequeñas incluyen su lógica directamente.
- `src/controllers/` y `src/repositories/`: autenticación y proveedores.
- `src/services/`: solicitudes (máquina de estados, reseñas y pagos), chat, notificaciones y correo.
- `src/utils/`: reglas puras (estados, contraseñas, teléfonos, métodos de pago) con pruebas en `test/`.

Las imágenes subidas se guardan en `uploads/` (excluido de Git).

## Pruebas

```bash
npm test
```
