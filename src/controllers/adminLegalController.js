const LegalConfig = require('../models/LegalConfig');
const asyncHandler = require('../utils/asyncHandler');

/**
 * GET /admin/legal
 * Retourne la config légale brute (toutes langues).
 */
const get = asyncHandler(async (req, res) => {
  let doc = await LegalConfig.findOne().lean();
  if (!doc) {
    doc = await LegalConfig.create({});
    doc = doc.toObject();
  }
  res.json({ success: true, legal: doc });
});

/**
 * PATCH /admin/legal
 * Met à jour la config légale (upsert une seule doc).
 */
const update = asyncHandler(async (req, res) => {
  const body = req.body || {};
  let doc = await LegalConfig.findOne();
  if (!doc) {
    doc = await LegalConfig.create({});
  }
  const allowed = [
    'companyName', 'legalForm', 'address', 'email', 'publicationManager',
    'host', 'vatNumber', 'intellectualProperty', 'liability',
  ];
  allowed.forEach((key) => {
    if (body[key] !== undefined) doc[key] = body[key];
  });
  await doc.save();
  res.json({ success: true, legal: doc.toObject() });
});

module.exports = { get, update };
