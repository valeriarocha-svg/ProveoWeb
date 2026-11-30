@"
# Guía de Despliegue y Operación — Proveo (Producción)

## 1. Arquitectura de Red y Contenedores
El entorno productivo se orquesta con `docker-compose.prod.yml` sobre una red interna aislada (`proveo_internal`):
- **nginx (`proveo_nginx_prod`)**: Único punto de entrada público (puertos `80` y `443`). Redirige HTTP a HTTPS, sirve la SPA compilada de React (`dist/`), hace proxy inverso de `/api/` hacia `backend:3000` y sirve `/uploads/` en modo solo lectura.
- **backend (`proveo_backend_prod`)**: API REST en Node.js 20 Alpine ejecutada con usuario sin privilegios (`node`) y `NODE_ENV=production`. Sin puertos expuestos al host.
- **db (`proveo_db_prod`)**: MySQL 8.0 en UTC (`--default-time-zone='+00:00'`). Sin puertos expuestos al host. Al iniciar por primera vez carga únicamente el esquema, catálogos, procedimiento/disparadores y migración de Google Auth (omite `002_datos.sql`).

## 2. Variables de Entorno
Copia `.env.prod.example` a `.env.prod` y configura:
- `FRONTEND_URL` y `CORS_ORIGIN`: dominio público con HTTPS (ej. `https://proveo.tudominio.mx`).
- `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_ROOT_PASSWORD`: credenciales exclusivas de producción.
- `JWT_SECRET`: cadena aleatoria de 96 caracteres hexadecimales (`python -c "import secrets; print(secrets.token_hex(48))"`).
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`: servidor SMTP real para el envío de enlaces de recuperación de contraseña (HU 29).
- `GOOGLE_CLIENT_ID`: opcional, para habilitar inicio de sesión con Google OAuth 2.0.

> **Seguridad:** Nunca subas `.env.prod` ni las llaves `nginx/certs/*.pem` al repositorio.

## 3. Certificados SSL / HTTPS
- **Pruebas locales:** Certificado autofirmado en `nginx/certs/fullchain.pem` y `nginx/certs/privkey.pem`.
- **Servidor en producción:** Genera certificados válidos con Let's Encrypt (Certbot) y colócalos en `nginx/certs/` (o monta `/etc/letsencrypt/live/<tu-dominio>/` hacia `/etc/nginx/certs:ro` en `docker-compose.prod.yml`). Tras renovar certificados, recarga Nginx sin detener el servicio:
  ```bash
  docker exec proveo_nginx_prod nginx -s reload