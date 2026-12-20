import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../..');
const port = Number(process.env.PORT ?? 3001);

const app = createApp({
  dataDir: path.join(rootDir, 'data'),
  staticDistDir: path.join(rootDir, 'dist'),
});

app.listen(port, () => {
  console.log(`MLBB Tactical Draft & MLBBDex Cache Server running on http://localhost:${port}`);
});
