require('dotenv').config();

const { validateEnv } = require('./src/config/validateEnv');
validateEnv();

const mongoose = require('mongoose');
const app = require('./src/app');
const config = require('./src/config');
const logger = require('./src/utils/logger');

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/dyson_shop');
    logger.info('MongoDB connecté');
  } catch (err) {
    logger.error('Erreur MongoDB:', err.message);
    process.exit(1);
  }
};

const start = async () => {
  await connectDB();
  app.listen(config.port, () => {
    logger.info(`Serveur sur http://localhost:${config.port}`);
    logger.info(`API: http://localhost:${config.port}/api/${config.apiVersion}`);
  });
};

start().catch((err) => {
  logger.error(err);
  process.exit(1);
});
