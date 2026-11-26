# Guía de Uso — Proveo

Esta guía explica paso a paso cómo utilizar la plataforma **Proveo** según el rol de cada usuario: **Cliente**, **Proveedor** y **Administrador**, así como el flujo de **recuperación de contraseña**.

---

## 1. Acceso y cuentas de demostración

- **URL local:** `http://localhost:5173`
- Al iniciar sesión en `/login`, el sistema detecta automáticamente el rol de la cuenta y redirige al panel correspondiente:
  - Cliente / Proveedor → `/panel`
  - Administrador → `/admin`

### Cuentas precargadas para pruebas

Todas las cuentas de demostración utilizan la contraseña **`Proveo2026!`**.

| Rol | Correo electrónico | Datos incluidos |
| --- | --- | --- |
| **Cliente** | `cliente@proveo.mx` | Solicitudes en distintos estados y una tarjeta de prueba guardada |
| **Proveedor** | `proveedor@proveo.mx` | Perfil de *Plomería Pérez* con catálogo y solicitud pendiente |
| **Administrador** | `admin@proveo.mx` | Acceso completo al panel `/admin` |

### Registro de nuevas cuentas (`/register`)
1. Selecciona el tipo de cuenta (**Busco proveedores y servicios** para cliente o **Ofrezco mis servicios** para proveedor).
2. Captura nombre completo, correo electrónico único, teléfono mexicano de 10 dígitos y una contraseña válida:
   - Entre **10 y 18 caracteres**.
   - Al menos **una mayúscula**, **un número** y **un símbolo** (ejemplo: `MiClave2026!`).
3. Al completar el registro, inicia sesión en `/login`.

---

## 2. Guía para Clientes

### 2.1 Buscar y elegir un proveedor (`/buscar`)
1. Desde la pantalla de inicio (`/`) o **Buscar**, ingresa un **código postal** (5 dígitos) o selecciona una **zona** y una **categoría**.
2. Filtra por texto libre y ordena resultados por calificación o relevancia.
3. Haz clic en un proveedor para abrir su perfil público (`/proveedores/:id`), donde verás su descripción, zona de cobertura, catálogo de servicios, galería de trabajos y desglose de reseñas.

### 2.2 Solicitar un servicio y dar seguimiento (`/panel` y `/historial`)
1. En el perfil público del proveedor, pulsa **Solicitar servicio**.
2. Selecciona opcionalmente un servicio del catálogo, indica la fecha, dirección y descripción del trabajo.
3. La solicitud inicia en estado **Pendiente**. Desde `/panel` puedes:
   - **Cancelar** la solicitud mientras siga en estado *Pendiente*.
   - Seguir sus cambios de estado (*Aceptada*, *En proceso*, *Finalizada* o *Rechazada*).
   - Recibir alertas en la **campana de notificaciones** de la barra superior.
4. En `/historial` puedes consultar el detalle completo de cada solicitud, línea de tiempo de eventos y pagos asociados.

### 2.3 Mensajería con el proveedor (`/mensajes`)
- Una vez que el proveedor acepta la solicitud, se habilita una conversación privada en `/mensajes`.
- Los mensajes se actualizan automáticamente y el contador indica los mensajes no leídos.

### 2.4 Métodos de pago simulados y pago de servicio (`/pagos`)
1. Entra a **Métodos de pago** (`/pagos`) para registrar una tarjeta, elegir una predeterminada o eliminarla.
2. El sistema simula la tokenización en el navegador; nunca cobra dinero real ni guarda el número completo ni el CVV.
3. **Tarjetas de prueba:**
   - **Aprobada:** `4242 4242 4242 4242`
   - **Rechazada:** `4000 0000 0000 0002`
4. Cuando la solicitud tenga costo acordado y esté lista para liquidarse, realiza el pago desde el detalle en `/panel`.

### 2.5 Calificar un servicio finalizado
- Cuando una solicitud pase a **Finalizada**, aparecerá la opción **Calificar** en `/panel`.
- Selecciona de **1 a 5 estrellas** y escribe un comentario opcional. La calificación actualiza de inmediato el promedio del proveedor.

---

## 3. Guía para Proveedores

### 3.1 Configurar perfil y catálogo de servicios (`/perfil`)
1. En **Mi perfil**, completa nombre del negocio, tipo de servicio, descripción, formación, categorías, cobertura (código postal / zona) y costo aproximado o modalidad solo cotización.
2. Sube tu **foto de perfil** y **fotos de trabajos realizados**.
3. En la sección **Catálogo de servicios**, agrega, edita o elimina servicios con precio fijo o marcándolos como *Cotizable*.
4. Los cambios se reflejan de inmediato en las búsquedas de los clientes (es necesario completar `tipo_servicio` y `zona` para aparecer como proveedor activo).

### 3.2 Gestionar solicitudes y chat (`/panel` y `/mensajes`)
1. Revisa nuevas solicitudes en `/panel` y en la campana de notificaciones.
2. Para una solicitud **Pendiente**, puedes **Aceptar** (indicando el costo acordado) o **Rechazar**.
3. Una vez aceptada, coordina detalles por `/mensajes` y actualiza el avance paso a paso:
   - **Aceptada** → **En proceso** → **Finalizada**.
4. Consulta tu historial de servicios y reputación en `/historial` y en el resumen de tu panel.

---

## 4. Guía para Administradores (`/admin`)

El panel administrativo está restringido exclusivamente al rol `administrador` y se divide en tres pestañas:

### 4.1 Pestaña Métricas (HU 27)
Muestra la actividad global de la plataforma en tiempo real, con botón **Actualizar** para recargar los indicadores:
- **Indicadores principales:** total de usuarios (clientes y proveedores), proveedores activos con perfil completo, servicios gestionados (y finalizados) y monto/cantidad de pagos aprobados.
- **Indicadores operativos:** total de reseñas con promedio global y reseñas ocultas, nuevos usuarios en los últimos 30 días y total de cuentas suspendidas.
- **Gráficas y tablas:** distribución de solicitudes por estado, evolución mensual de los últimos 6 meses y tabla de **Top proveedores activos**.

### 4.2 Pestaña Usuarios (HU 28)
Permite supervisar clientes y proveedores (las cuentas de administración están protegidas contra bajas):
1. Busca por nombre, correo, teléfono o negocio, y combina filtros por **Rol** (`Clientes` / `Proveedores`) y **Estatus** (`Activos` / `Suspendidos`).
2. **Dar de baja:** pulsa **Dar de baja** e ingresa opcionalmente el motivo. El usuario queda en estatus `suspendido`, su sesión activa se revoca inmediatamente y deja de aparecer en las búsquedas públicas.
3. **Reactivar:** pulsa **Reactivar** en una cuenta suspendida para restaurar su acceso; el usuario recibe una notificación automática.

### 4.3 Pestaña Reseñas (HU 28)
Permite moderar el contenido publicado por los clientes:
1. Busca reseñas por comentario, cliente o proveedor, y filtra por visibilidad (**Todas**, **Visibles**, **Ocultas**).
2. **Ocultar / Mostrar:** al ocultar una reseña puedes especificar un motivo de moderación; la reseña deja de mostrarse en el perfil público y el promedio del proveedor se recalcula automáticamente.
3. **Eliminar:** elimina la reseña de manera definitiva (previa confirmación) y recalcula la calificación del proveedor.

---

## 5. Recuperación de contraseña (HU 29)

1. En `/login`, haz clic en **¿La olvidaste?** para abrir `/recuperar-password`.
2. Ingresa tu correo electrónico registrado y pulsa **Enviar enlace**.
   - Por seguridad, la plataforma muestra siempre el mismo mensaje de confirmación sin revelar si el correo existe.
   - Si el servidor tiene SMTP configurado, recibirás el enlace en tu correo electrónico.
   - En entorno de pruebas sin SMTP configurado, el enlace aparece en un recuadro informativo en pantalla y en la consola del backend.
3. Abre el enlace recibido (`/restablecer-password?token=...`):
   - El enlace es válido durante **30 minutos** y funciona **una sola vez**.
   - Si solicitas un nuevo enlace, el anterior queda invalidado automáticamente.
4. Escribe y confirma tu nueva contraseña (puedes usar el icono del ojo para verificarla) y pulsa **Guardar contraseña**.
5. Vuelve a `/login` e inicia sesión con tu nueva contraseña.

---

## 6. Solución rápida de problemas

| Situación | Causa habitual y solución |
| --- | --- |
| *"Tu cuenta no está activa"* al navegar | Un administrador suspendió tu cuenta; solicita la reactivación desde `/admin`. |
| Un proveedor no aparece en `/buscar` | Su perfil aún no tiene `tipo_servicio` y `zona` asignados, o su cuenta está suspendida. |
| El enlace de recuperación marca error | Ya pasaron 30 minutos, ya fue utilizado o se generó un enlace más reciente. Solicita uno nuevo en `/recuperar-password`. |
| El pago simulado es rechazado | Se utilizó una tarjeta de rechazo (`4000 0000 0000 0002`); prueba con `4242 4242 4242 4242`. |
