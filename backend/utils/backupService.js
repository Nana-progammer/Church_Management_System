const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');

const backupDatabase = () => {
  const backupDir = path.join(__dirname, '../backups');

  // Ensure the backups directory exists
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  // Generate a timestamped file name
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const fileName = `backup-${timestamp}.sql`;
  const filePath = path.join(backupDir, fileName);

  // Database configuration (change if your credentials differ)
  const dbUser = process.env.DB_USER || 'root';
  const dbPassword = process.env.DB_PASSWORD || ''; // Leave empty if your local root has no password
  const dbName = process.env.DB_NAME || 'church_db';
  const dbHost = process.env.DB_HOST || 'localhost';

  const passwordClause = dbPassword ? `-p"${dbPassword}"` : '';
  const command = `mysqldump -h ${dbHost} -u ${dbUser} ${passwordClause} ${dbName} > "${filePath}"`;

  exec(command, (error, stdout, stderr) => {
    if (error) {
      console.error('❌ Automated Database Backup Failed:', error.message);
      return;
    }
    console.log(`✅ Success! Backup saved to backups folder: ${fileName}`);
  });
};

module.exports = { backupDatabase };