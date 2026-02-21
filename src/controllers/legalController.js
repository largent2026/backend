const LegalConfig = require('../models/LegalConfig');
const asyncHandler = require('../utils/asyncHandler');

const VALID_LOCALES = ['fr', 'en', 'de'];

function getLocalized(doc, field, locale) {
  if (!doc || !doc[field]) return '';
  const loc = VALID_LOCALES.includes(locale) ? locale : 'fr';
  return doc[field][loc] || doc[field].fr || doc[field].en || doc[field].de || '';
}

/**
 * GET /legal?locale=fr
 * Retourne la config légale pour la locale (une seule doc).
 */
const get = asyncHandler(async (req, res) => {
  const locale = req.query.locale || 'fr';
  let doc = await LegalConfig.findOne().lean();
  if (!doc) {
    return res.json({ success: true, legal: null });
  }
  const legal = {
    companyName: getLocalized(doc, 'companyName', locale),
    legalForm: getLocalized(doc, 'legalForm', locale),
    address: getLocalized(doc, 'address', locale),
    email: doc.email || '',
    publicationManager: getLocalized(doc, 'publicationManager', locale),
    host: getLocalized(doc, 'host', locale),
    vatNumber: doc.vatNumber || '',
    intellectualProperty: getLocalized(doc, 'intellectualProperty', locale),
    liability: getLocalized(doc, 'liability', locale),
  };
  res.json({ success: true, legal });
});

module.exports = { get };
