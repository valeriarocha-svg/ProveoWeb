const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });
dotenv.config({ path: path.resolve(__dirname, '.env.local') });

const { createApp } = require('./src/app');

if (!process.env.JWT_SECRET) {
  throw new Error('Configura JWT_SECRET en el archivo .env (puedes generarlo con: python scripts/proveo.py setup).');
}

const PORT = process.env.PORT || 3000;
createApp().listen(PORT, () => {
  console.log(`🚀 Servidor backend corriendo en el puerto ${PORT}`);
});
