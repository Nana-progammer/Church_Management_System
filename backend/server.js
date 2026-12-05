const express = require('express');
const cors = require('cors');
const cron = require('node-cron');
const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const authRoutes = require('./routes/authRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');

const app = express();

// Increase payload limits to handle large Base64 image flyers without 413 errors
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(cors());

// Routes (Registered correctly AFTER app is initialized)
app.use('/api', authRoutes);
app.use('/api', dashboardRoutes);

// Automated Database Backup setup
const backupDir = path.join(__dirname, 'backups');
if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir);

const runBackup = () => {
  const dateStr = new Date().toISOString().replace(/[:.]/g, '-');
  const backupFile = path.join(backupDir, `backup-${dateStr}.sql`);
  
  // Safely handle password: only include -p flag if a password exists
  const passwordFlag = process.env.DB_PASSWORD ? `-p"${process.env.DB_PASSWORD}"` : '';
  
  // Point directly to mysqldump.exe on Windows to prevent 'not recognized' errors
  const mysqlDumpPath = "C:\\Program Files\\MySQL\\MySQL Server 8.0\\bin\\mysqldump.exe";
  const dumpCommand = `"${mysqlDumpPath}" -u ${process.env.DB_USER} ${passwordFlag} ${process.env.DB_NAME} > "${backupFile}"`;

  exec(dumpCommand, (error) => {
    if (error) {
      console.error('Automated Backup Failed:', error.message);
    } else {
      console.log(`Automated Database Backup Created Successfully: backup-${dateStr}.sql`);
    }
  });
};

// 1. Run an instant backup right now on server start
runBackup();

// 2. Schedule automatic backup to run every midnight (0 0 * * *)
cron.schedule('0 0 * * *', () => {
  console.log('⏰ Running scheduled midnight database backup...');
  runBackup();
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Backend server running on port ${PORT}`));