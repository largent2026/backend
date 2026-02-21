const mongoose = require('mongoose');

const localizedSchema = {
  fr: String,
  en: String,
  de: String,
};

/**
 * Configuration des mentions légales (une seule doc par site).
 * Tous les champs optionnels pour permettre un démarrage sans config.
 */
const legalConfigSchema = new mongoose.Schema(
  {
    companyName: { type: localizedSchema, default: {} },
    legalForm: { type: localizedSchema, default: {} },
    address: { type: localizedSchema, default: {} },
    email: { type: String, default: '' },
    publicationManager: { type: localizedSchema, default: {} },
    host: { type: localizedSchema, default: {} },
    vatNumber: { type: String, default: '' },
    intellectualProperty: { type: localizedSchema, default: {} },
    liability: { type: localizedSchema, default: {} },
  },
  { timestamps: true }
);

module.exports = mongoose.model('LegalConfig', legalConfigSchema);
