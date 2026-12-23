// Runs one server process on a free port for data-safety.test.mjs
import { app } from '../index.mjs';

if (process.env.FITMATE_BACKUP_DIR) (await import('../services/backup.mjs')).startBackups();
const server = app.listen(0, '127.0.0.1', () => process.send(server.address().port));
