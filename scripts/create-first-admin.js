#!/usr/bin/env node
/**
 * Crée le premier compte admin si aucun n'existe.
 * Usage: node scripts/create-first-admin.js
 *
 * Variables d'environnement (obligatoires pour créer un admin):
 *   ADMIN_EMAIL      — Email de connexion admin
 *   ADMIN_PASSWORD   — Mot de passe (min. 8 caractères recommandé)
 * Optionnel:
 *   ADMIN_FIRST_NAME — Prénom (défaut: Admin)
 *   ADMIN_LAST_NAME  — Nom (défaut: Principal)
 *   MONGODB_URI      — Connexion MongoDB
 *
 * Sécurité: n'utilisez ce script qu'une fois en mise en place, ou pour recréer un accès perdu.
 * Les clients du site (collection User) ne peuvent jamais accéder à l'admin.
 */

require('dotenv').config();
const mongoose = require('mongoose');
const path = require('path');

// Charger les modèles (depuis la racine backend)
const backendRoot = path.resolve(__dirname, '..');
const { Admin } = require(path.join(backendRoot, 'src', 'models'));

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/dyson_shop';
const EMAIL = process.env.ADMIN_EMAIL;
const PASSWORD = process.env.ADMIN_PASSWORD;
const FIRST_NAME = process.env.ADMIN_FIRST_NAME || 'Admin';
const LAST_NAME = process.env.ADMIN_LAST_NAME || 'Principal';

async function main() {
  if (!EMAIL || !PASSWORD) {
    console.error('Erreur: ADMIN_EMAIL et ADMIN_PASSWORD doivent être définis (voir .env ou variables d\'environnement).');
    process.exit(1);
  }
  if (String(PASSWORD).length < 8) {
    console.error('Erreur: ADMIN_PASSWORD doit faire au moins 8 caractères.');
    process.exit(1);
  }

  const uri = MONGODB_URI.includes('?') ? `${MONGODB_URI}&serverSelectionTimeoutMS=15000&connectTimeoutMS=15000` : `${MONGODB_URI}?serverSelectionTimeoutMS=15000&connectTimeoutMS=15000`;
  await mongoose.connect(uri);
  const count = await Admin.countDocuments();
  if (count > 0) {
    console.log('Un ou plusieurs admins existent déjà. Aucun compte créé. Pour ajouter un admin, utilisez la base de données ou un outil dédié.');
    await mongoose.disconnect();
    process.exit(0);
  }

  const passwordHash = await Admin.hashPassword(PASSWORD);
  await Admin.create({
    email: EMAIL.toLowerCase().trim(),
    passwordHash,
    firstName: FIRST_NAME.trim(),
    lastName: LAST_NAME.trim(),
    role: 'super_admin',
    permissions: ['products', 'orders', 'users', 'reviews', 'coupons'],
    isActive: true,
  });

  console.log('Premier admin créé avec succès:', EMAIL);
  console.log('Connectez-vous sur le site à /fr/admin/login (ou /en/admin/login, /de/admin/login).');
  await mongoose.disconnect();
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  if (err.name === 'MongooseServerSelectionError' && err.reason?.type === 'ReplicaSetNoPrimary') {
    console.error('\n--- Conseil ---');
    console.error('Sur MongoDB Atlas, vérifiez que le cluster n\'est pas en pause :');
    console.error('  Database → votre cluster → si vous voyez "Resume", cliquez pour le réveiller.');
    console.error('Les clusters M0 (gratuits) se mettent en pause après une période d\'inactivité.');
  }
  process.exit(1);
});
