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

Abre http://localhost:5173. La base se crea y se llena sola la primera vez. Para reiniciarla: `docker compose down -v`.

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
| Cliente | `cliente@proveo.mx` (tiene solicitudes en todos los estados y una tarjeta guardada) |
| Proveedor | `proveedor@proveo.mx` (Plomería Pérez, con una solicitud pendiente) |
| Administrador | `admin@proveo.mx` |

## Historias de usuario cubiertas

| HU | Dónde se ve |
| --- | --- |
| 01 Registro e inicio de sesión | `/register`, `/login`. Contraseña de 10 a 18 caracteres con mayúscula, número y símbolo; correo y teléfono únicos; registro e inicio de sesión con cuentas de Google (`GOOGLE_CLIENT_ID`). Cada rol llega a su panel. |
| 03 Perfil del proveedor | `/perfil`: datos, fotos, categorías y zona de cobertura. Los cambios se ven al instante en el perfil público. |
| 04 Layout | Barra de navegación por rol, menú móvil y estilos comunes en `index.css`. |
| 05 Búsqueda por zona | Código postal o selector de zona en el inicio y en `/buscar`; mensaje claro si no hay resultados. |
| 06 Listado | Tarjetas con nombre, categoría, zona y calificación; orden y filtro por categoría. |
| 07 Perfil público | `/proveedores/:id`: información, servicios, zona, reseñas y botón "Solicitar servicio". |
| 08 Catálogo de servicios | Sección "Catálogo de servicios" en `/perfil` (agregar, editar, eliminar; precio o cotizable). |
| 09 a 14 Solicitudes | `/panel`: envío con fecha y descripción, estado inicial Pendiente, aceptar/rechazar, en proceso, finalizada y cancelación (solo si está pendiente). |
| 10 Notificaciones | Campana en la barra (se actualiza cada 20 s). |
| 15 Historial | `/historial` con detalle: fechas, costo, contraparte, línea de tiempo y pagos. |
| 16 Máquina de estados | `backend/src/utils/estados.js`; el backend rechaza saltos de flujo y acciones del rol equivocado. |
| 17 a 20 Chat | `/mensajes`: conversación privada por solicitud aceptada, mensajes guardados en MySQL, bandeja ordenada por actividad y contador de no leídos. Se actualiza cada 4 s (sin WebSockets, para mantenerlo simple). |
| 23 a 26 Reseñas | Calificar de 1 a 5 estrellas un servicio finalizado; el promedio se recalcula con un disparador de MySQL; desglose en el perfil público y resumen en el panel del proveedor. |
| 27 y 28 Administración | `/admin`: métricas globales (KPIs, estados, evolución mensual y top proveedores), búsqueda/filtros, baja/reactivación de usuarios y moderación/eliminación de reseñas. |
| 29 Recuperar contraseña | `/recuperar-password`: enlace de un solo uso que vence en 30 min. Sin servidor SMTP, el enlace se muestra en pantalla y en la consola del backend. |
| 30 Pruebas integrales E2E | `backend/test/`: pruebas unitarias e integrales de extremo a extremo (Google Auth, HU 27, HU 28, HU 29 y ciclo completo del MVP). Ejecutar con `npm test` en `backend/` o `python scripts/proveo.py test`. |

Las HU 21 (indicador de conexión) y 22 (reconexión automática) se omitieron a propósito: el chat consulta el servidor periódicamente y los mensajes quedan guardados en la base de datos.

### Pagos simulados

En `/pagos` el cliente agrega tarjetas (con vista previa, validación Luhn, detección de marca y vencimiento), elige la predeterminada o las elimina. Desde el panel puede pagar el costo acordado de un servicio.

No hay cobros reales. El navegador "tokeniza" la tarjeta y el servidor solo guarda el token, la marca, los últimos 4 dígitos y la vigencia; nunca el número completo ni el CVV. Tarjetas de prueba: `4242 4242 4242 4242` (aprobada) y `4000 0000 0000 0002` (rechazada).

## Máquina de estados de una solicitud

```
pendiente ──proveedor──▶ aceptada ──proveedor──▶ en_proceso ──proveedor──▶ finalizada
    │ └─────proveedor──▶ rechazada
    └───────cliente────▶ cancelada
```

## API (prefijo `/api/v1`)

| Recurso | Endpoints |
| --- | --- |
| Autenticación | `POST /auth/registro`, `POST /auth/login`, `GET /auth/google/config`, `POST /auth/google`, `GET /auth/me`, `POST /auth/recuperar`, `POST /auth/restablecer` |
| Catálogos | `GET /catalogos/zonas`, `GET /catalogos/categorias`, `GET /catalogos/codigos-postales/:cp` |
| Proveedores | `GET /proveedores/buscar?cp=&zona_id=&categoria_id=&q=&orden=`, `GET /proveedores/:id`, `GET/PUT /proveedores/perfil`, `POST /proveedores/perfil/imagenes`, `GET/POST/PUT/DELETE /proveedores/servicios`, `GET /proveedores/resumen` |
| Solicitudes | `POST /solicitudes`, `GET /solicitudes`, `GET /solicitudes/:id`, `PATCH /solicitudes/:id/estado`, `POST /solicitudes/:id/resena`, `POST /solicitudes/:id/pago` |
| Chat | `GET /chats`, `GET/POST /chats/:solicitudId/mensajes` |
| Notificaciones | `GET /notificaciones`, `POST /notificaciones/leer` |
| Pagos | `GET/POST /pagos/metodos`, `PATCH /pagos/metodos/:id/predeterminado`, `DELETE /pagos/metodos/:id`, `GET /pagos` |
| Administración | `GET /admin/metricas`, `GET /admin/usuarios`, `PATCH /admin/usuarios/:id/estatus`, `GET /admin/resenas`, `PATCH/DELETE /admin/resenas/:id` |

Las rutas privadas requieren `Authorization: Bearer <token>`.
