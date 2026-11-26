# Reporte de Pruebas Integrales del MVP — Proveo (HU 30)

## 1. Resumen ejecutivo

| Campo | Resultado |
| --- | --- |
| **Proyecto** | Proveo — Plataforma de conexión entre clientes y proveedores de servicios |
| **Alcance** | Sprint 10 — Panel de administración (HU 27), moderación (HU 28), recuperación de contraseña (HU 29) y pruebas integrales E2E del MVP (HU 30) |
| **Rama evaluada** | `feature/sprint10-admin-e2e` |
| **Fecha de ejecución** | 25 de noviembre de 2026 |
| **Pruebas automatizadas (Backend)** | **21 / 21 aprobadas** (0 fallidas, 0 omitidas) — Duración: `4.39 s` |
| **Compilación de producción (Frontend)** | **Aprobada** (`vite build`: 1,580 módulos compilados en `10.93 s`) |
| **Dictamen** | **APROBADO** — El MVP cumple con los criterios funcionales y de seguridad del Sprint 10 |

---

## 2. Entorno y metodología de pruebas

- **Motor de pruebas backend:** `node --test` (runner nativo de Node.js) ejecutando peticiones HTTP reales contra la aplicación Express (`createApp()`) montada en puertos efímeros locales, con capa de persistencia simulada determinista para garantizar repetibilidad y aislamiento sin alterar la base de datos de desarrollo.
- **Verificación frontend:** compilación de producción con `npm run build` (`vite build`) para confirmar integridad de importaciones, JSX y empaquetado de activos.

---

## 3. Matriz de resultados por suite de pruebas

| Archivo de prueba | Historias cubiertas | Casos | Estado |
| --- | --- | :---: | :---: |
| `backend/test/estados.test.js` | HU 09–14, HU 16 | 5 | ✅ Aprobada |
| `backend/test/metodoPago.test.js` | Pagos simulados | 4 | ✅ Aprobada |
| `backend/test/mexicanPhone.test.js` | HU 01, HU 03 | 4 | ✅ Aprobada |
| `backend/test/passwordPolicy.test.js` | HU 01, HU 29 | 4 | ✅ Aprobada |
| `backend/test/providerAuthFlow.test.js` | HU 01, HU 03 | 1 | ✅ Aprobada |
| `backend/test/adminModeration.test.js` | **HU 27, HU 28** | 1 (7 escenarios) | ✅ Aprobada |
| `backend/test/passwordRecovery.test.js` | **HU 29** | 1 (9 escenarios) | ✅ Aprobada |
| `backend/test/mvpEndToEnd.test.js` | **HU 30** (MVP completo) | 1 (10 etapas) | ✅ Aprobada |
| **Total** | | **21 pruebas** | **✅ 100% aprobadas** |

---

## 4. Detalle de escenarios críticos verificados

### 4.1 Panel de administración y moderación (`adminModeration.test.js` — HU 27 y HU 28)
1. **Control de acceso estricto:** `GET /api/v1/admin/metricas` responde `401` sin token y `403` para tokens de `cliente` y `proveedor`.
2. **Métricas globales (HU 27):** el administrador obtiene totales de usuarios, proveedores activos, solicitudes por estado, pagos aprobados (`$3,200`), serie mensual (`por_mes`) y `top_proveedores`.
3. **Filtrado de usuarios (HU 28):** `GET /api/v1/admin/usuarios` filtra correctamente por `rol` y `estatus`.
4. **Protección de administradores:** intentar suspender una cuenta con rol `administrador` es rechazado con `403`.
5. **Baja inmediata con revocación de sesión:** suspender un cliente con motivo devuelve `200` y su token JWT previamente emitido falla inmediatamente con `401` al consultar `GET /api/v1/auth/me`.
6. **Reactivación y notificación:** cambiar el estatus a `activo` restaura el acceso (`200` en `/auth/me`) y genera una notificación `cuenta_reactivada`.
7. **Moderación y baja de reseñas:** ocultar una reseña con motivo (`PATCH /admin/resenas/:id`), filtrarla por `visible=false` y eliminarla definitivamente (`DELETE /admin/resenas/:id` → `204`).

### 4.2 Recuperación de contraseña (`passwordRecovery.test.js` — HU 29)
1. **Prevención de enumeración:** solicitar recuperación para un correo inexistente responde `200` con el mismo mensaje genérico y sin generar token.
2. **Generación de enlace:** correo registrado (insensible a mayúsculas) genera un token hexadecimal de 64 caracteres y envía el correo (simulado en consola sin SMTP).
3. **Invalidación de tokens previos:** solicitar un segundo enlace invalida el primero; intentar usar el primer token devuelve `400`.
4. **Política de contraseñas:** intentar restablecer con contraseña débil devuelve `400`.
5. **Restablecimiento exitoso:** el token vigente actualiza la contraseña (`200`).
6. **Un solo uso:** reutilizar el mismo token tras el cambio es rechazado con `400`.
7. **Expiración:** un token vencido (`expira_en < NOW()`) es rechazado con `400`.
8. **Cuenta suspendida:** un usuario suspendido no recibe enlace de recuperación.
9. **Verificación de acceso:** iniciar sesión con la contraseña anterior devuelve `401`; con la nueva devuelve `200` y un JWT válido.

### 4.3 Prueba integral de extremo a extremo del MVP (`mvpEndToEnd.test.js` — HU 30)
Ejecución continua del flujo de negocio de principio a fin:
1. Verificación de salud (`GET /api/v1/ping` → `200`).
2. Registro de cliente y proveedor (`POST /api/v1/auth/registro` → `201`) e inicio de sesión (`POST /api/v1/auth/login` → `200`).
3. Creación de solicitud por el cliente (`POST /api/v1/solicitudes` → `201`, estado `pendiente`).
4. Validación de seguridad de estados: intento de salto ilegal rechazado y aceptación por el proveedor con costo acordado de `$650`.
5. Mensajería privada (`POST /api/v1/chats/:id/mensajes` → `201`) y lectura por la contraparte.
6. Avance de la máquina de estados por el proveedor: `aceptada` → `en_proceso` → `finalizada`.
7. Registro de tarjeta tokenizada (`POST /api/v1/pagos/metodos` → `201`) y pago aprobado de `$650` (`POST /api/v1/solicitudes/:id/pago` → `201`).
8. Registro de reseña de 5 estrellas (`POST /api/v1/solicitudes/:id/resena` → `201`) con recálculo de `promedio_calificacion = 5` y `total_resenas = 1`.
9. Comprobación del detalle final de la solicitud: 4 eventos registrados en bitácora, `pagada = true`, reseña vinculada y al menos 5 notificaciones generadas.

### 4.4 Reglas puras y autenticación de proveedor
- **`estados.test.js` (5/5):** camino feliz del proveedor, cancelación exclusiva del cliente en `pendiente`, rechazo de saltos de estado, rechazo por rol equivocado y listado de acciones disponibles.
- **`metodoPago.test.js` (4/4):** aceptación de tarjeta tokenizada, rechazo de números completos en lugar de token, rechazo de tarjetas vencidas o marcas inválidas y simulación de rechazo de pasarela.
- **`mexicanPhone.test.js` (4/4):** normalización de teléfonos de 10 dígitos a `+52`, prefijo opcional, rechazo de formatos inválidos y valor vacío opcional en perfil.
- **`passwordPolicy.test.js` (4/4):** longitudes límite (10 y 18), rechazo fuera de rango, obligatoriedad de mayúscula/número/símbolo y rechazo de entradas no cadena.
- **`providerAuthFlow.test.js` (1/1):** registro de proveedor con creación automática de perfil y autenticación posterior.

---

## 5. Verificación de compilación del frontend

Comando ejecutado: `npm run build` en `frontend/`.

```text
vite v5.4.21 building for production...
✓ 1580 modules transformed.
dist/index.html                   0.91 kB │ gzip:  0.48 kB
dist/assets/index-B2JU7srL.css   29.85 kB │ gzip:  5.61 kB
dist/assets/index-C7fvzEZu.js   329.66 kB │ gzip: 100.76 kB
✓ built in 10.93s
```

---

## 6. Observaciones y recomendaciones para Sprint 11 (Despliegue)

1. **Correo SMTP productivo:** configurar `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` y `SMTP_FROM` con `NODE_ENV=production` para desactivar `enlace_desarrollo` y enviar correos reales en HU 29.
2. **Integración con Google OAuth:** al fusionar `feature/google-auth` con `feature/sprint10-admin-e2e` en `main`, aplicar `004_google_auth.sql` y ejecutar `npm test` para validar juntas las 22 pruebas (incluyendo `googleAuth.test.js`).
3. **Pruebas post-despliegue:** tras levantar el entorno productivo con HTTPS (Nginx + SSL), repetir una prueba de humo sobre `/api/v1/ping`, `/login`, `/admin` y `/recuperar-password` en el dominio final.
