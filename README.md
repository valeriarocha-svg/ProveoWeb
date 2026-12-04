# Proveo

Proyecto escolar: aplicación web que conecta a clientes con proveedores de servicios (plomería, electricidad, carpintería, etc.) de su zona.

- `frontend/`: React + Vite + Tailwind CSS.
- `backend/`: API REST con Node.js + Express, MySQL 8 y autenticación JWT.
- `backend/db/`: esquema, catálogos, datos de demostración y disparadores de MySQL.
- `scripts/proveo.py`: automatiza instalación, base de datos, arranque y pruebas (solo usa la biblioteca estándar de Python).

## Cómo ejecutarlo

### Opción A: con Docker (incluye MySQL)

```bash
python scripts/proveo.py docker
```

Levanta los contenedores en segundo plano, espera a que la página responda y muestra la dirección (también funciona con el botón de ejecutar de VS Code, sin argumentos). No hay que configurar nada, porque el repositorio ya incluye un `.env` de desarrollo. Abre http://localhost:5173. La base se crea y se llena sola la primera vez. Para apagarlo: `python scripts/proveo.py detener` (o `docker compose down`). Para reiniciar la base: `docker compose down -v`.

Sin Python también funciona: `docker compose up --build` (si se cierra esa terminal o se presiona Ctrl+C, los contenedores se apagan).

### Opción B: con Node.js y MySQL instalados

```bash
python scripts/proveo.py setup   # crea .env e instala dependencias
python scripts/proveo.py db      # crea la base "proveo" y carga los datos demo
python scripts/proveo.py dev     # backend :3000 y frontend :5173
```

Antes de `db`, revisa en `.env` los datos de conexión (`DB_HOST`, `DB_PORT`, `DB_ROOT_PASSWORD`). El comando `db` borra y vuelve a crear la base.

Pruebas del backend y compilación del frontend: `python scripts/proveo.py test`.

### Cuentas de demostración

Todas usan la contraseña `Proveo2026!`.

| Rol | Correo |
| --- | --- |
| Cliente | `cliente@proveo.mx` (tiene solicitudes en todos los estados) |
| Proveedor | `proveedor@proveo.mx` (Plomería Pérez, con una solicitud pendiente) |
| Administrador | `admin@proveo.mx` |
| Cliente en San Luis Potosí | `lucia@proveo.mx` (solicitudes con proveedores de SLP) |
| Proveedores en San Luis Potosí | `hector@`, `patricia@`, `jorge@`, `rosa@` y `alejandro@proveo.mx` |

Zonas incluidas: 8 alcaldías de la Ciudad de México y 5 zonas de San Luis Potosí y Soledad de Graciano Sánchez. Para probar en SLP busca, por ejemplo, los códigos postales `78250` (Tequisquiapan), `78216` (Lomas), `78270` (Jardín) o `78434` (Soledad).

## Historias de usuario cubiertas

| HU | Dónde se ve |
| --- | --- |
| 01 Registro e inicio de sesión | `/register`, `/login`. Contraseña de 10 a 18 caracteres con mayúscula, número y símbolo; correo y teléfono únicos. Cada rol llega a su panel. |
| 03 Perfil del proveedor | `/perfil`: datos, fotos, categorías y zona de cobertura. Los cambios se ven al instante en el perfil público. |
| 04 Layout | Barra de navegación por rol, menú móvil y estilos comunes en `index.css`. |
| 05 Búsqueda por zona | Código postal o selector de zona en el inicio y en `/buscar`; mensaje claro si no hay resultados. |
| 06 Listado | Tarjetas con nombre, categoría, zona y calificación; orden y filtro por categoría. |
| 07 Perfil público | `/proveedores/:id`: información, servicios, zona, reseñas y botón "Solicitar servicio". |
| 08 Catálogo de servicios | Sección "Catálogo de servicios" en `/perfil` (agregar, editar, eliminar; precio o cotizable). |
| 09 a 14 Solicitudes | `/panel`: envío con fecha y descripción, estado inicial Pendiente, aceptar/rechazar, en proceso, finalizada y cancelación (solo si está pendiente). |
| 10 Notificaciones | Campana en la barra (se actualiza cada 20 s). |
| 15 Historial | `/historial` con detalle: fechas, costo acordado, contraparte y línea de tiempo. |
| 16 Máquina de estados | `backend/src/utils/estados.js`; el backend rechaza saltos de flujo y acciones del rol equivocado. |
| 17 a 22 Chat avanzado y sincronización | `/mensajes`: conversación privada por solicitud aceptada, mensajes persistidos en MySQL (`mensajes_chat`), bandeja ordenada por actividad, contador de no leídos y marcado automático al abrir la conversación (HU 20), indicador visual de actividad/conexión en línea de la contraparte (HU 21) y reconexión automática con cola local e idempotencia por `client_id` para no perder mensajes escritos ante cortes de red (HU 22). |
| 23 a 26 Reseñas | Calificar de 1 a 5 estrellas un servicio finalizado; el promedio se recalcula con un disparador de MySQL; desglose en el perfil público y resumen en el panel del proveedor. |
| 27 y 28 Administración | `/admin`: métricas globales, baja/reactivación de usuarios y ocultar/eliminar reseñas. |
| 29 Recuperar contraseña | `/recuperar-password`: enlace de un solo uso que vence en 30 min. Sin servidor SMTP, el enlace se muestra en pantalla y en la consola del backend. |

## Máquina de estados de una solicitud

```
pendiente ──proveedor──▶ aceptada ──proveedor──▶ en_proceso ──proveedor──▶ finalizada
    │ └─────proveedor──▶ rechazada
    └───────cliente────▶ cancelada
```

## API (prefijo `/api/v1`)

| Recurso | Endpoints |
| --- | --- |
| Autenticación | `POST /auth/registro`, `POST /auth/login`, `GET /auth/me`, `POST /auth/recuperar`, `POST /auth/restablecer` |
| Catálogos | `GET /catalogos/zonas`, `GET /catalogos/categorias`, `GET /catalogos/codigos-postales/:cp` |
| Proveedores | `GET /proveedores/buscar?cp=&zona_id=&categoria_id=&q=&orden=`, `GET /proveedores/:id`, `GET/PUT /proveedores/perfil`, `POST /proveedores/perfil/imagenes`, `GET/POST/PUT/DELETE /proveedores/servicios`, `GET /proveedores/resumen` |
| Solicitudes | `POST /solicitudes`, `GET /solicitudes`, `GET /solicitudes/:id`, `PATCH /solicitudes/:id/estado`, `POST /solicitudes/:id/resena` |
| Chat | `GET /chats`, `GET/POST /chats/:solicitudId/mensajes` |
| Notificaciones | `GET /notificaciones`, `POST /notificaciones/leer` |
| Administración | `GET /admin/metricas`, `GET /admin/usuarios`, `PATCH /admin/usuarios/:id/estatus`, `GET /admin/resenas`, `PATCH/DELETE /admin/resenas/:id` |

Las rutas privadas requieren `Authorization: Bearer <token>`.
