import React from 'react';
import { Link } from 'react-router-dom';

const Privacidad = () => (
  <div className="page max-w-3xl space-y-6">
    <div>
      <h1 className="page-title">Política de Privacidad</h1>
      <p className="mt-1 text-sm text-gray-500">Última actualización: noviembre de 2026</p>
    </div>

    <div className="card space-y-6 p-6 text-sm leading-relaxed text-gray-600 sm:p-8">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-gray-900">1. Datos que recopilamos</h2>
        <p>
          En <strong className="text-gray-800">Proveo</strong> recopilamos únicamente la información necesaria para
          conectar a clientes con proveedores de servicios locales: nombre, correo electrónico, teléfono de contacto
          (opcional al registrarse con Google) y, en el caso de proveedores, la descripción de su perfil profesional,
          zona de cobertura, catálogo de servicios e imágenes de trabajos cargadas por el usuario.
        </p>
        <p>
          Al iniciar sesión con <strong className="text-gray-800">Google</strong>, únicamente recibimos tu nombre,
          correo electrónico verificado y foto de perfil básica.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-gray-900">2. Uso de la información</h2>
        <p>
          Utilizamos tus datos para crear y administrar tu cuenta, facilitar el contacto entre clientes y proveedores
          mediante solicitudes y mensajería interna, mostrar reseñas verificadas y enviar enlaces de recuperación de
          contraseña. Proveo <strong className="text-gray-800">no procesa pagos en línea</strong> ni solicita o almacena
          datos bancarios o de tarjetas.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-gray-900">3. Seguridad y conservación</h2>
        <p>
          Las contraseñas se almacenan cifradas mediante bcrypt, las sesiones se validan con tokens JWT y el tráfico
          en producción se protege mediante HTTPS. Conservamos tu información únicamente mientras tu cuenta permanezca
          activa en la plataforma.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-gray-900">4. Derechos y contacto</h2>
        <p>
          Puedes consultar y actualizar tu información desde tu cuenta en cualquier momento. Si deseas solicitar la
          baja o eliminación de tus datos, escríbenos a{' '}
          <a href="mailto:soporte@proveo.mx" className="font-medium text-blue-700 hover:underline">
            soporte@proveo.mx
          </a>.
        </p>
      </section>

      <div className="border-t pt-4">
        <Link to="/" className="btn-secondary">Volver al inicio</Link>
      </div>
    </div>
  </div>
);

export default Privacidad;
