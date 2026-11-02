// Envío de correos transaccionales.
// Si SMTP_HOST está configurado se usa nodemailer; si no, el correo se escribe en la
// consola del servidor para poder probar el flujo de recuperación en desarrollo.
let transporter;

const correoConfigurado = () => Boolean(process.env.SMTP_HOST);

const getTransporter = () => {
  if (!transporter) {
    const nodemailer = require('nodemailer');
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true',
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
    });
  }
  return transporter;
};

const enviarCorreo = async ({ para, asunto, texto, html }) => {
  if (!correoConfigurado()) {
    console.info(`[correo simulado] Para: ${para}\nAsunto: ${asunto}\n${texto}`);
    return;
  }
  await getTransporter().sendMail({
    from: process.env.SMTP_FROM || 'Proveo <no-responder@proveo.mx>',
    to: para,
    subject: asunto,
    text: texto,
    html,
  });
};

module.exports = { enviarCorreo, correoConfigurado };
