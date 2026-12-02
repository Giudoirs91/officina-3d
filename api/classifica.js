import { Redis } from '@upstash/redis';

const redis = Redis.fromEnv();
const RESET_PIN = process.env.RESET_PIN || 'DOCENTE2026';
const KEY = 'officina3d:classifica';
const RANGHI_VALIDI = new Set(['S', 'A', 'B', 'C']);

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const ordineRango = { S: 1, A: 2, B: 3, C: 4 };

  try {
    if (req.method === 'GET') {
      const items = (await redis.lrange(KEY, 0, -1)) || [];
      const lista = items.map((item) => (typeof item === 'string' ? JSON.parse(item) : item));
      lista.sort(
        (a, b) =>
          (ordineRango[a.rango] || 9) - (ordineRango[b.rango] || 9) ||
          a.tempoSecondi - b.tempoSecondi ||
          a.errori - b.errori
      );
      return res.status(200).json(lista);
    }

    if (req.method === 'POST') {
      const { squadra, tempoSecondi, tempoTesto, errori, ispezioni, rango } = req.body || {};
      const nomePulito = String(squadra || '').trim().slice(0, 30);
      if (!nomePulito) return res.status(400).json({ error: 'Nome operatore mancante' });

      const entry = {
        squadra: nomePulito,
        tempoSecondi: Math.max(0, Math.floor(Number(tempoSecondi) || 0)),
        tempoTesto: String(tempoTesto || '00:00').slice(0, 12),
        errori: Math.max(0, Math.floor(Number(errori) || 0)),
        ispezioni: Math.max(0, Math.floor(Number(ispezioni) || 0)),
        rango: RANGHI_VALIDI.has(String(rango)) ? String(rango) : 'C',
        timestamp: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
      };

      await redis.rpush(KEY, entry);
      return res.status(200).json({ ok: true });
    }

    if (req.method === 'DELETE') {
      if (req.query.pin !== RESET_PIN) return res.status(403).json({ error: 'PIN errato' });
      await redis.del(KEY);
      return res.status(200).json({ ok: true, reset: true });
    }

    return res.status(405).json({ error: 'Metodo non consentito' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
