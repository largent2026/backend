#!/usr/bin/env node
/**
 * Seed des mentions légales par défaut (une seule doc).
 * À personnaliser ensuite depuis l'admin (Mentions légales).
 * Usage: node scripts/seed-legal.js
 */

require('dotenv').config();
const path = require('path');
const mongoose = require('mongoose');

const backendRoot = path.resolve(__dirname, '..');
const LegalConfig = require(path.join(backendRoot, 'src', 'models', 'LegalConfig'));

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/dyson_shop';

const DEFAULT_LEGAL = {
  companyName: {
    fr: 'Dyson Reconditionnés',
    en: 'Refurbished Dyson',
    de: 'Dyson Generalüberholt',
  },
  legalForm: {
    fr: 'Société à responsabilité limitée (SARL) ou équivalent',
    en: 'Limited liability company (LLC) or equivalent',
    de: 'Gesellschaft mit beschränkter Haftung (GmbH) oder gleichwertig',
  },
  address: {
    fr: 'À compléter — Adresse du siège social',
    en: 'To be completed — Registered office address',
    de: 'Ausfüllen — Sitzadresse',
  },
  email: process.env.EMAIL_FROM || 'contact@example.com',
  publicationManager: {
    fr: 'À compléter — Nom du responsable',
    en: 'To be completed — Publication manager name',
    de: 'Ausfüllen — Verantwortlicher Name',
  },
  host: {
    fr: 'À compléter — Nom et adresse de l\'hébergeur',
    en: 'To be completed — Host name and address',
    de: 'Ausfüllen — Name und Adresse des Hosting-Anbieters',
  },
  vatNumber: '',
  intellectualProperty: {
    fr: 'L\'ensemble du contenu de ce site (textes, images, logos) est protégé par le droit de la propriété intellectuelle. Toute reproduction non autorisée est interdite.',
    en: 'All content on this site (texts, images, logos) is protected by intellectual property law. Unauthorised reproduction is prohibited.',
    de: 'Der gesamte Inhalt dieser Website (Texte, Bilder, Logos) ist urheberrechtlich geschützt. Jede unerlaubte Vervielfältigung ist untersagt.',
  },
  liability: {
    fr: 'Nous nous efforçons de maintenir les informations à jour. Nous déclinons toute responsabilité pour les dommages résultant de l\'utilisation du site ou des informations fournies.',
    en: 'We strive to keep information up to date. We disclaim any liability for damages arising from the use of the site or the information provided.',
    de: 'Wir bemühen uns, die Informationen aktuell zu halten. Wir übernehmen keine Haftung für Schäden aus der Nutzung der Website oder der bereitgestellten Informationen.',
  },
};

async function main() {
  await mongoose.connect(MONGODB_URI);
  console.log('MongoDB connecté.');

  const existing = await LegalConfig.findOne();
  if (existing) {
    console.log('Mentions légales déjà présentes. Pour les réinitialiser, supprimez la doc dans MongoDB puis relancez ce script.');
    await mongoose.disconnect();
    process.exit(0);
    return;
  }

  await LegalConfig.create(DEFAULT_LEGAL);
  console.log('Mentions légales par défaut créées. Personnalisez-les depuis l\'admin (Mentions légales).');
  await mongoose.disconnect();
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
