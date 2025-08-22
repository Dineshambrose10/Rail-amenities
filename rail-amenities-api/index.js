import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { MongoClient } from 'mongodb';

dotenv.config();
const app = express();
app.use(express.json());

app.use(cors({
  origin: ['http://localhost:4200', 'http://127.0.0.1:4200']
}));

const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/rail_local';
const dbName = process.env.DB_NAME || 'rail_local';
const port = process.env.PORT || 4000;

const client = new MongoClient(uri);
let db, stationsCollection;

async function init() {
  await client.connect();
  db = client.db(dbName);
  stationsCollection = db.collection('stations');
  console.log(`Connected to MongoDB: ${uri} (db: ${dbName})`);
}
init().catch(err => {
  console.error('Mongo connection error:', err);
  process.exit(1);
});

app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.post('/api/stations', async (req, res) => {
  try {
    const { sectionId, stationId, entries } = req.body || {};
    if (!sectionId || !stationId || !Array.isArray(entries)) {
      return res.status(400).json({ ok: false, error: 'Invalid payload' });
    }

    const now = new Date();
    const result = await stationsCollection.updateOne(
      { stationId },
      {
        $set: { sectionId, stationId, entries, updatedAt: now },
        $setOnInsert: { createdAt: now }
      },
      { upsert: true }
    );

    return res.json({ ok: true, id: result?.upsertedId ?? undefined });
  } catch (e) {
    console.error('POST /api/stations error', e);
    return res.status(500).json({ ok: false, error: 'Server error' });
  }
});

app.listen(port, () => {
  console.log(`Local API listening on http://127.0.0.1:${port}`);
});
