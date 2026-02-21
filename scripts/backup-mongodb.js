#!/usr/bin/env node
/**
 * Script de sauvegarde MongoDB
 * Usage: node scripts/backup-mongodb.js
 * Ou via cron: 0 2 * * * cd /path/to/backend && node scripts/backup-mongodb.js
 * 
 * Variables d'environnement:
 * - MONGODB_URI: URI de connexion MongoDB
 * - BACKUP_DIR: Dossier de sortie (défaut: ./backups)
 * - BACKUP_RETENTION_DAYS: Nombre de jours de rétention (défaut: 7)
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/dyson_shop';
const BACKUP_DIR = process.env.BACKUP_DIR || path.join(process.cwd(), 'backups');
const RETENTION_DAYS = parseInt(process.env.BACKUP_RETENTION_DAYS, 10) || 7;

function parseMongoUri(uri) {
  try {
    const url = new URL(uri);
    const host = url.hostname || 'localhost';
    const port = url.port || '27017';
    const db = url.pathname?.replace(/^\//, '') || 'dyson_shop';
    const auth = url.username ? `-u "${url.username}" -p "${url.password || ''}"` : '';
    return { host, port, db, auth, fullUri: uri };
  } catch {
    return { host: 'localhost', port: '27017', db: 'dyson_shop', auth: '', fullUri: uri };
  }
}

function runBackup() {
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const outPath = path.join(BACKUP_DIR, `backup-${timestamp}`);

  const { host, port, db } = parseMongoUri(MONGODB_URI);
  const mongoHost = `${host}:${port}`;

  try {
    console.log(`[Backup] Démarrage ${timestamp}`);
    execSync(`mongodump --uri "${MONGODB_URI}" --out "${outPath}"`, {
      stdio: 'inherit',
      maxBuffer: 50 * 1024 * 1024,
    });
    console.log(`[Backup] OK: ${outPath}`);

    // Nettoyage anciennes sauvegardes
    const files = fs.readdirSync(BACKUP_DIR);
    const now = Date.now();
    const maxAge = RETENTION_DAYS * 24 * 60 * 60 * 1000;

    for (const f of files) {
      const fullPath = path.join(BACKUP_DIR, f);
      const stat = fs.statSync(fullPath);
      if (stat.isDirectory() && (now - stat.mtimeMs) > maxAge) {
        fs.rmSync(fullPath, { recursive: true });
        console.log(`[Backup] Supprimé ancien: ${f}`);
      }
    }
  } catch (err) {
    console.error('[Backup] Erreur:', err.message);
    process.exit(1);
  }
}

runBackup();
