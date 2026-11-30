# Manual Técnico — Proveo (MVP)

## 1. Descripción general y arquitectura

**Proveo** es una aplicación web que conecta a clientes con proveedores de servicios locales (plomería, electricidad, carpintería, etc.) según su zona y código postal, cubriendo el ciclo completo de búsqueda, solicitud, mensajería, pago simulado, reseñas, moderación administrativa y recuperación de acceso.

```mermaid
flowchart LR
    U[Navegador del usuario] -->|HTTP / SPA| FE[Frontend: React 18 + Vite + Tailwind]
    FE -->|REST JSON /api/v1| BE[Backend: Node.js + Express]
    FE -->|Archivos /uploads| BE
    BE -->|SQL / mysql2| DB[(MySQL 8.0)]
    BE -->|SMTP / nodemailer| MAIL[Servidor de correo]
```

### Pila tecnológica

| Capa | Tecnologías y versiones |
| --- | --- |
| **Frontend** | React `18.2`, React Router `6.23`, Vite `5.2`, Tailwind CSS `3.4`, Axios `1.6`, Lucide React `0.378` |
| **Backend** | Node.js `20+`, Express `4.19`, `mysql2 3.11`, `jsonwebtoken 9.0`, `bcryptjs 2.4`, `multer 2.0`, `nodemailer 6.10`, `cors 2.8`, `dotenv 16.4` |
| **Base de datos** | MySQL `8.0` (UTF-8 `utf8mb4`, llaves UUID `CHAR(36)`, procedimientos almacenados y disparadores) |
| **Contenedores / Automatización** | Docker, Docker Compose y `scripts/proveo.py` (Python estándar) |

---

## 2. Estructura del repositorio

```text
ProveoWeb/
├── docker-compose.yml          # Orquestación local (MySQL, backend y frontend)
├── .env.example                # Plantilla de variables de entorno
├── scripts/proveo.py           # CLI de apoyo (setup, db, dev, test, docker)
├── docs/                       # Documentación final del MVP
├── backend/
│   ├── index.js                # Arranque del servidor HTTP
│   ├── db/
│   │   ├── init.sql            # Inicialización de juego de caracteres
│   │   └── migrations/
│   │       ├── 001_esquema.sql         # Tablas, índices y restricciones
│   │       ├── 001_zonas_servicios.sql # Catálogos de zonas, CP y categorías
│   │       ├── 002_datos.sql           # Usuarios y registros de demostración
│   │       └── 003_procedimiento.sql   # Procedimiento y triggers de calificación
│   ├── src/
│   │   ├── app.js              # Configuración de Express, CORS, rutas y errores
│   │   ├── db.js               # Pool de conexiones MySQL y helper de transacciones
│   │   ├── controllers/        # Lógica de autenticación y proveedores
│   │   ├── middlewares/        # auth.js (JWT + estatus), roles.js, profileImageUpload.js
│   │   ├── repositories/       # Acceso a datos de proveedores
│   │   ├── routes/             # Endpoints REST (/api/v1/*)
│   │   ├── services/           # chatService, correoService, notificacionService, solicitudService
│   │   └── utils/              # estados, http, metodoPago, mexicanPhone, passwordPolicy
│   └── test/                   # Pruebas unitarias, de integración y E2E (node:test)
└── frontend/
    ├── vite.config.js          # Proxy de /api y /uploads hacia el backend
    └── src/
        ├── App.jsx             # Definición de rutas y control de acceso por rol
        ├── context/            # AuthContext, ToastContext
        ├── components/         # Navbar, ProtectedRoute, SearchForm, CatalogoServicios, SolicitudModals, ui
        ├── pages/              # Home, Buscar, ProveedorPerfil, Login, Register, RecuperarPassword,
        │                       # RestablecerPassword, Panel, Historial, Mensajes, ProfileEdit, MetodosPago, Admin
        ├── services/api.js     # Cliente Axios con interceptor de JWT
        └── utils/              # estados, format, tarjetas
```

---

## 3. Modelo de datos (MySQL 8)

El esquema definido en `backend/db/migrations/001_esquema.sql` consta de **15 tablas**:

| Módulo | Tablas | Descripción |
| --- | --- | --- |
| **Autenticación y seguridad** | `usuarios`, `password_resets` | Cuentas (`cliente`, `proveedor`, `administrador`), estatus (`activo`, `suspendido`) y tokens de restablecimiento hasheados (SHA-256). |
| **Catálogos** | `zonas`, `codigos_postales`, `categorias` | Cobertura geográfica (colonias y códigos postales) y categorías de servicio. |
| **Proveedores** | `perfiles_proveedor`, `proveedor_categorias`, `servicios` | Perfil comercial, fotos (`JSON`), zona, tarifa aproximada, promedio de calificación y catálogo de servicios. |
| **Solicitudes y seguimiento** | `solicitudes`, `solicitud_eventos`, `notificaciones` | Solicitudes con máquina de estados, bitácora inmutable de cambios y bandeja de notificaciones. |
| **Mensajería** | `mensajes_chat` | Conversaciones privadas asociadas a cada solicitud con marca de lectura. |
| **Reputación y pagos** | `resenas`, `metodos_pago`, `pagos` | Calificaciones moderables (`visible`, `motivo_moderacion`), tarjetas tokenizadas y pagos simulados. |

### Lógica en base de datos (`003_procedimiento.sql`)

- **Procedimiento almacenado `recalcular_calificacion(IN p_proveedor_id CHAR(36))`:** recalcula `promedio_calificacion` y `total_resenas` en `perfiles_proveedor` considerando únicamente reseñas con `visible = TRUE`.
- **Disparadores automáticos:** `trg_resenas_after_insert`, `trg_resenas_after_update` y `trg_resenas_after_delete` invocan el procedimiento automáticamente al crear, ocultar, restaurar o eliminar una reseña desde el panel de administración (HU 24 y HU 28).

> **Nota sobre autenticación con Google:** en la rama `feature/google-auth` se añade `004_google_auth.sql` para almacenar `google_id`, `auth_provider` y `avatar_url`, permitiendo `password_hash` nulo.

---

## 4. Seguridad y reglas de negocio

### Autenticación y control de acceso
- **JWT:** firmado con `JWT_SECRET` y vigencia de 7 días (`subject = user.id`, payload `{ rol }`).
- **Revocación inmediata (HU 28):** el middleware `backend/src/middlewares/auth.js` valida el JWT y además consulta en MySQL que `estatus = 'activo'` y que el rol coincida. Al dar de baja una cuenta desde `/admin`, cualquier token activo queda rechazado con `401` en la siguiente petición.
- **Autorización por rol:** el middleware `backend/src/middlewares/roles.js` restringe rutas privadas por rol (`cliente`, `proveedor`, `administrador`), respondiendo `403` ante accesos indebidos.
- **Contraseñas:** cifradas con `bcryptjs` (factor de costo 12). Política obligatoria (`passwordPolicy.js`): longitud entre 10 y 18 caracteres, al menos una mayúscula, un dígito y un símbolo.

### Recuperación de contraseña (HU 29)
- `POST /api/v1/auth/recuperar` genera un token aleatorio de 32 bytes (64 caracteres hexadecimales), almacena únicamente su hash SHA-256 en `password_resets` con expiración de 30 minutos e invalida enlaces previos sin usar del mismo usuario.
- Responde con el mismo mensaje genérico exista o no el correo (y omite cuentas suspendidas) para evitar enumeración de usuarios.
- `POST /api/v1/auth/restablecer` bloquea el registro con `FOR UPDATE` dentro de una transacción, actualiza `password_hash` y marca `usado_en = NOW()` garantizando un solo uso.
- Si `SMTP_HOST` está configurado, envía el correo mediante `nodemailer`; en desarrollo sin SMTP registra el enlace en consola y devuelve `enlace_desarrollo` (deshabilitado cuando `NODE_ENV=production`).

### Pagos simulados y subida de imágenes
- **Tarjetas tokenizadas (`metodoPago.js`):** el backend rechaza cualquier token que parezca un número completo de tarjeta; únicamente persiste el token simulado, marca, últimos 4 dígitos, titular y vigencia. Nunca guarda PAN completo ni CVV.
- **Imágenes (`profileImageUpload.js`):** gestionadas por `multer` en `backend/uploads/` con validación de tipo y tamaño.

### Máquina de estados de solicitudes (HU 16)

Definida en `backend/src/utils/estados.js`:

```mermaid
stateDiagram-v2
    [*] --> pendiente: Cliente crea solicitud
    pendiente --> aceptada: Proveedor acepta
    pendiente --> rechazada: Proveedor rechaza
    pendiente --> cancelada: Cliente cancela
    aceptada --> en_proceso: Proveedor inicia
    en_proceso --> finalizada: Proveedor finaliza
```

El servidor rechaza cualquier salto de estado o transición ejecutada por un rol no autorizado.

---

## 5. Referencia de la API REST (`/api/v1`)

Todas las rutas privadas requieren el encabezado `Authorization: Bearer <token>`.

| Recurso | Método y ruta | Acceso | Descripción |
| --- | --- | --- | --- |
| **Salud** | `GET /ping` | Público | Verificación de conectividad del backend |
| **Auth** | `POST /auth/registro` | Público | Registro de cliente o proveedor |
| | `POST /auth/login` | Público | Inicio de sesión con correo y contraseña |
| | `GET /auth/me` | Autenticado | Datos de la sesión actual |
| | `POST /auth/recuperar` | Público | Solicitar enlace de restablecimiento (HU 29) |
| | `POST /auth/restablecer` | Público | Guardar nueva contraseña con token vigente (HU 29) |
| **Catálogos** | `GET /catalogos/zonas` | Público | Listado de zonas de cobertura |
| | `GET /catalogos/categorias` | Público | Categorías de servicio |
| | `GET /catalogos/codigos-postales/:cp` | Público | Colonias y zona asociadas a un CP |
| **Proveedores** | `GET /proveedores/buscar` | Público | Búsqueda filtrada (`cp`, `zona_id`, `categoria_id`, `q`, `orden`) |
| | `GET /proveedores/:id` | Público | Perfil público, catálogo de servicios y reseñas visibles |
| | `GET / PUT /proveedores/perfil` | Proveedor | Consultar y editar perfil propio |
| | `POST /proveedores/perfil/imagenes` | Proveedor | Subir foto de perfil y galería de trabajos |
| | `GET / POST / PUT / DELETE /proveedores/servicios` | Proveedor | Gestión del catálogo de servicios propios |
| | `GET /proveedores/resumen` | Proveedor | Resumen de métricas y calificaciones propias |
| **Solicitudes** | `POST /solicitudes` | Cliente | Crear solicitud de servicio |
| | `GET /solicitudes` | Cliente / Proveedor | Listar solicitudes del usuario |
| | `GET /solicitudes/:id` | Participantes | Detalle, eventos, estado de pago y reseña |
| | `PATCH /solicitudes/:id/estado` | Participantes | Transición controlada según máquina de estados |
| | `POST /solicitudes/:id/pago` | Cliente | Registrar pago simulado de una solicitud |
| | `POST /solicitudes/:id/resena` | Cliente | Calificar servicio finalizado (1–5 estrellas) |
| **Chat** | `GET /chats` | Cliente / Proveedor | Bandeja de conversaciones y conteo de no leídos |
| | `GET / POST /chats/:solicitudId/mensajes` | Participantes | Leer historial (marca leídos) y enviar mensajes |
| **Notificaciones** | `GET /notificaciones` | Autenticado | Listar notificaciones recientes |
| | `POST /notificaciones/leer` | Autenticado | Marcar notificaciones como leídas |
| **Pagos** | `GET / POST /pagos/metodos` | Cliente | Listar y registrar tarjetas tokenizadas |
| | `PATCH /pagos/metodos/:id/predeterminado` | Cliente | Definir tarjeta predeterminada |
| | `DELETE /pagos/metodos/:id` | Cliente | Eliminar método de pago |
| | `GET /pagos` | Cliente / Proveedor | Historial de pagos |
| **Administración** | `GET /admin/metricas` | Administrador | Métricas globales, evolución mensual y top proveedores (HU 27) |
| | `GET /admin/usuarios` | Administrador | Listado y filtrado por `q`, `rol`, `estatus` (HU 28) |
| | `PATCH /admin/usuarios/:id/estatus` | Administrador | Dar de baja (`suspendido`) o reactivar (`activo`) (HU 28) |
| | `GET /admin/resenas` | Administrador | Listado y filtrado por `q`, `visible` (HU 28) |
| | `PATCH /admin/resenas/:id` | Administrador | Ocultar (con motivo) o restaurar visibilidad (HU 28) |
| | `DELETE /admin/resenas/:id` | Administrador | Eliminación definitiva de reseña (HU 28) |

---

## 6. Variables de entorno y ejecución

| Variable | Obligatoria | Descripción |
| --- | --- | --- |
| `PORT` | No (default `3000`) | Puerto del servidor Express |
| `FRONTEND_URL` | Sí | URL base del frontend (usada en enlaces de recuperación) |
| `CORS_ORIGIN` | Recomendada en prod | Lista de orígenes permitidos separados por coma |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_ROOT_PASSWORD` | Sí | Credenciales de conexión a MySQL 8 |
| `JWT_SECRET` | Sí | Secreto criptográfico largo para firmar tokens JWT |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Opcional | Configuración SMTP para envío real de correos (HU 29) |

### Comandos principales

```bash
# Levantar todo con Docker Compose (incluye MySQL y datos demo)
python scripts/proveo.py docker

# Ejecución nativa (Node.js + MySQL local)
python scripts/proveo.py setup
python scripts/proveo.py db
python scripts/proveo.py dev

# Ejecutar pruebas automatizadas del backend y compilación del frontend
python scripts/proveo.py test
```
