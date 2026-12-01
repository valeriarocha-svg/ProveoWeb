# Guía de Despliegue y Operación — Proveo (Producción)

## 1. Arquitectura de Red y Contenedores

El entorno productivo se orquesta con `docker-compose.prod.yml` sobre una red interna aislada (`proveo_internal`):

- **`nginx` (`proveo_nginx_prod`)**: único punto de entrada público (puertos `80` y `443`). Atiende el reto ACME de Let's Encrypt, redirige el resto del tráfico HTTP a HTTPS, sirve la SPA compilada de React (`dist/`), actúa como proxy inverso de `/api/` hacia `backend:3000` y sirve `/uploads/` en modo solo lectura.
- **`backend` (`proveo_backend_prod`)**: API REST en Node.js 20 Alpine ejecutada con usuario sin privilegios (`node`), `NODE_ENV=production` y verificación de salud (`/api/v1/ping`). Sin puertos expuestos al host.
- **`db` (`proveo_db_prod`)**: MySQL 8.0 configurado en UTC (`--default-time-zone='+00:00'`). Sin puertos expuestos al host. Al iniciar por primera vez ejecuta `init.sql`, `001_esquema.sql`, `001_zonas_servicios.sql`, `003_procedimiento.sql` y `004_google_auth.sql` (**omite `002_datos.sql`** para no cargar datos demo en producción).

### Volúmenes persistentes
- **`db_data_prod`**: almacena los datos de MySQL (`/var/lib/mysql`).
- **`uploads_data_prod`**: almacena las imágenes subidas por los proveedores (`/app/uploads` en `backend`, montado como solo lectura en `/var/www/uploads` en `nginx`).

---

## 2. Variables de Entorno (`.env.prod`)

Copia `.env.prod.example` a `.env.prod` y configura todas las variables:

| Variable | Requerida | Descripción |
| --- | :---: | --- |
| `NODE_ENV` | Sí | Debe ser `production` (deshabilita `enlace_desarrollo` en recuperación de contraseña). |
| `PORT` | Sí | Puerto interno del backend (`3000`). |
| `FRONTEND_URL` | Sí | URL pública con HTTPS usada para enlaces de recuperación (ej. `https://proveo.tudominio.mx`). |
| `CORS_ORIGIN` | Sí | Orígenes permitidos por CORS separados por coma (ej. `https://proveo.tudominio.mx`). |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_ROOT_PASSWORD` | Sí | Nombre y credenciales exclusivas de MySQL en producción. |
| `JWT_SECRET` | Sí | Secreto largo para firmar JWT (`python -c "import secrets; print(secrets.token_hex(48))"`). |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Sí (HU 29) | Servidor SMTP real para enviar los correos de recuperación de contraseña. |
| `GOOGLE_CLIENT_ID` | Opcional | ID de cliente OAuth 2.0 para habilitar registro e inicio de sesión con Google. |

### Configuración de Google OAuth 2.0 (si se usa `GOOGLE_CLIENT_ID`)
1. En **Google Cloud Console → Pantalla de consentimiento OAuth (Audiencia)**, configura la aplicación como **Externa** y cámbiala de *Prueba* a **Producción (Publicar aplicación)** para que cualquier usuario pueda iniciar sesión.
2. En **Credenciales → ID de cliente OAuth 2.0 (Aplicación web)**, agrega en **Orígenes de JavaScript autorizados**:
   - `https://tu-dominio` (Google no acepta direcciones IP y exige HTTPS fuera de `localhost`).
   - `http://localhost:5173` y `https://localhost` (para pruebas locales).

> **Seguridad:** nunca subas `.env.prod` ni las llaves privadas `nginx/certs/*.pem` al repositorio.

---

## 3. Certificados SSL / HTTPS

El bloque `nginx` espera los archivos en `./nginx/certs/`:
- `nginx/certs/fullchain.pem`
- `nginx/certs/privkey.pem`

### Pruebas locales con HTTPS (certificado autofirmado)
```bash
mkdir -p nginx/certs
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout nginx/certs/privkey.pem \
  -out nginx/certs/fullchain.pem \
  -subj "/CN=localhost"
```

### Servidor en producción (Let's Encrypt / Certbot)
1. Con los puertos `80` y `443` abiertos en el firewall y el DNS del dominio apuntando a la IP del servidor, genera el certificado antes de arrancar Nginx:
   ```bash
   sudo certbot certonly --standalone -d tu-dominio.com
   ```
2. Copia los certificados resueltos (`-L` para seguir enlaces simbólicos, ya que `/etc/letsencrypt/live/` apunta a `archive/`):
   ```bash
   mkdir -p nginx/certs
   sudo cp -L /etc/letsencrypt/live/tu-dominio.com/fullchain.pem nginx/certs/fullchain.pem
   sudo cp -L /etc/letsencrypt/live/tu-dominio.com/privkey.pem nginx/certs/privkey.pem
   sudo chmod 644 nginx/certs/fullchain.pem
   sudo chmod 600 nginx/certs/privkey.pem
   ```
3. Tras renovar certificados con Certbot, vuelve a copiarlos con `-L` y recarga Nginx sin detener el servicio:
   ```bash
   docker exec proveo_nginx_prod nginx -s reload
   ```

---

## 4. Despliegue y Verificación Inicial

> **Importante:** pasa siempre `--env-file .env.prod` al comando `docker compose` para que también interpole las credenciales del servicio `db` (`${DB_NAME}`, `${DB_USER}`, `${DB_PASSWORD}`, `${DB_ROOT_PASSWORD}`).

```bash
docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --build
```

Verifica que los tres contenedores estén activos y saludables (`healthy` / `running`):
```bash
docker compose --env-file .env.prod -f docker-compose.prod.yml ps
```

Pruebas operativas básicas:
1. **Redirección HTTP → HTTPS:** `curl -I http://tu-dominio.com` debe responder `301` hacia `https://`.
2. **Salud de la API por HTTPS:** `curl https://tu-dominio.com/api/v1/ping` debe responder `{"mensaje":"Backend de Proveo conectado"}`.
3. **Persistencia:** sube una imagen en el perfil de un proveedor, reinicia los contenedores (`docker compose --env-file .env.prod -f docker-compose.prod.yml restart`) y confirma que tanto los datos en MySQL como la imagen en `/uploads/...` siguen disponibles.

---

## 5. Creación del Primer Administrador

Como producción omite `002_datos.sql`, la base inicia sin usuarios administradores. Ejecuta el script incluido dentro del contenedor del backend (la contraseña debe tener entre 10 y 18 caracteres, con mayúscula, número y símbolo):

```bash
docker exec -it proveo_backend_prod \
  node src/scripts/crearAdmin.js admin@tu-dominio.com "TuClaveSegura2026!" "Administración Proveo"
```

Si la cuenta ya estaba registrada como cliente o proveedor, el script la promueve a `administrador`, la activa y actualiza su contraseña.

---

## 6. Guía de Operación del Servidor

### Actualizar la aplicación sin perder datos
```bash
git pull origin main
docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --build
```
> **Nota sobre migraciones:** `docker-entrypoint-initdb.d` solo se ejecuta cuando el volumen `db_data_prod` está vacío. Si agregas una nueva migración SQL sobre una base ya creada, aplícala manualmente con `docker exec -i proveo_db_prod mysql -u root -p"$DB_ROOT_PASSWORD" proveo < backend/db/migrations/archivo.sql`.

### Consultar logs y estado
```bash
docker compose --env-file .env.prod -f docker-compose.prod.yml logs -f backend
docker compose --env-file .env.prod -f docker-compose.prod.yml logs -f nginx
```

### Respaldo y restauración de la base de datos
```bash
# Respaldo
docker exec proveo_db_prod mysqldump -u root -p"$DB_ROOT_PASSWORD" proveo > respaldo_proveo_$(date +%F).sql

# Restauración
docker exec -i proveo_db_prod mysql -u root -p"$DB_ROOT_PASSWORD" proveo < respaldo_proveo_YYYY-MM-DD.sql
```

### Detener los servicios (conservando volúmenes)
```bash
docker compose --env-file .env.prod -f docker-compose.prod.yml down
```
