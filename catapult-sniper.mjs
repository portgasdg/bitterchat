// catapult-sniper.mjs
// Token dipilih lewat CLI/env, leverage dibatasi sesuai speed mode token.
//   export API_KEY=...  TOKEN_ID=...  COLLATERAL=25  LEVERAGE=40
//   node catapult-sniper.mjs
//   node catapult-sniper.mjs --tokens
//   node catapult-sniper.mjs --introspect
import WebSocket from 'ws';

const GQL = 'https://public-api.catapult.trade/graphql';
const WSS = 'wss://public-api.catapult.trade/graphql';
const KEY = process.env.CATAPULT_API_KEY || process.env.API_KEY;
const TOKEN = process.env.CATAPULT_TOKEN_ID || process.env.TOKEN_ID;
const COLLAT = Number(process.env.COLLATERAL || 25);
const TP = 0.04;
const SL = 0.70;
const COOLDOWN = 1500;
const MAX_NOTIONAL = 20000;
const MAX_MUTATIONS_PER_MIN = 60;
const CAPS = { NORMAL: 125, FAST: 40, FLASH: 15, CRACK: 5, MAYHEM: 5 };

const LEV = Number(process.env.LEVERAGE || 0);
let lev = LEV;
let rec = 1;
let pos = null;
let ticks = [];
let lastDir = 0;
let base = 0;
let cool = 0;
let opening = false;
let closing = false;
const mutationTimestamps = [];

const now = () => Date.now();
const drops = (u) => String(Math.round(u * 1e6));

function canMutate() {
  const cutoff = now() - 60_000;
  while (mutationTimestamps.length > 0 && mutationTimestamps[0] < cutoff) {
    mutationTimestamps.shift();
  }
  return mutationTimestamps.length < MAX_MUTATIONS_PER_MIN;
}

function recordMutation() {
  mutationTimestamps.push(now());
}

async function gql(query, variables = {}) {
  const r = await fetch(GQL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(KEY ? { authorization: 'Bearer ' + KEY } : {}),
    },
    body: JSON.stringify({ query, variables }),
  });
  const j = await r.json();
  if (j.errors) throw new Error(JSON.stringify(j.errors));
  return j.data;
}

// baca speed mode token lalu kunci leverage di batasnya
async function initToken() {
  const d = await gql(
    'query ($id: ID!) { turboToken(tokenId: $id) { symbol speedMode isExpired } }',
    { id: TOKEN }
  );
  const t = d.turboToken;
  if (t.isExpired) throw new Error('token sudah kedaluwarsa');
  const cap = CAPS[t.speedMode] || 5;
  if (!lev || lev > cap) lev = cap;
  console.log('token', t.symbol, t.speedMode, 'leverage', lev + 'x', '(maks ' + cap + 'x)');
}

async function balance() {
  const d = await gql('query { userBalance { balanceUsdtDrops } }', {});
  return Number(d.userBalance.balanceUsdtDrops) / 1e6;
}

async function open(side) {
  if (opening || pos || !canMutate()) return;
  opening = true;
  try {
    let col = COLLAT * rec;
    if (col * lev > MAX_NOTIONAL) col = MAX_NOTIONAL / lev;
    if ((await balance()) < col * 1.02) {
      console.log('saldo kurang');
      cool = now() + COOLDOWN;
      return;
    }
    recordMutation();
    const d = await gql(
      'mutation ($i: PublicTradeOpenInput!) { tradeOpen(input: $i) { id } }',
      {
        i: {
          tokenId: TOKEN,
          side,
          type: 'FUTURES',
          leverageX10: Math.round(lev * 10),
          usdtDrops: drops(col),
        },
      }
    );
    pos = { id: d.tradeOpen.id, side, entry: ticks[ticks.length - 1], col };
    console.log('OPEN', side, pos.entry, col.toFixed(2));
  } finally {
    opening = false;
  }
}

async function close(why) {
  if (closing || !pos || !canMutate()) return;
  closing = true;
  const p = pos;
  pos = null;
  try {
    recordMutation();
    await gql(
      'mutation ($i: PublicTradeCloseInput!) { tradeClose(input: $i) { __typename } }',
      { i: { positionId: p.id, tokenId: TOKEN } }
    );
    const dir = p.side === 'LONG' ? 1 : -1;
    const net =
      p.col * ((ticks[ticks.length - 1] - p.entry) / p.entry) * dir * lev -
      p.col * 0.02;
    if (net > 0) {
      rec = 1;
      console.log('WIN', why, net.toFixed(2));
    } else {
      rec = Math.min(rec * 1.8, 8);
      console.log('LOSS', why, net.toFixed(2));
    }
    cool = now() + COOLDOWN;
  } catch (err) {
    pos = p;
    throw err;
  } finally {
    closing = false;
  }
}

function onTick(price) {
  if (!Number.isFinite(price) || price <= 0) return;
  ticks.push(price);
  if (ticks.length > 240) ticks.shift();
  if (ticks.length < 30) return;
  base =
    ticks.slice(-120).reduce((a, b) => a + b, 0) /
    Math.min(120, ticks.length);
  const ref = ticks[ticks.length - 4];
  const chg = (price - ref) / ref;
  if (chg < -0.0025) lastDir = -1;
  else if (chg > 0.0025) lastDir = 1;
  if (pos) {
    const dir = pos.side === 'LONG' ? 1 : -1;
    const pnl = ((price - pos.entry) / pos.entry) * dir * lev;
    if (pnl >= TP) return void close('tp').catch(console.error);
    if (pnl <= -SL) return void close('sl').catch(console.error);
    return;
  }
  if (now() < cool || opening) return;
  if (lastDir === -1 && price < base * 0.9985) open('LONG').catch(console.error);
  else if (lastDir === 1 && price > base * 1.0015) open('SHORT').catch(console.error);
}

if (process.argv.includes('--introspect')) {
  const data = await gql(`query {
    __schema { queryType { fields { name } } mutationType { fields { name } } subscriptionType { fields { name } } }
    priceTickType: __type(name: "PublicPriceTick") { fields { name type { name kind ofType { name } } } }
    balanceType: __type(name: "PublicBalanceOutput") { fields { name type { name kind ofType { name } } } }
  }`);
  console.log(JSON.stringify(data, null, 2));
} else if (process.argv.includes('--tokens')) {
  if (!KEY) throw new Error('API_KEY diperlukan untuk query tokens.');
  const data = await gql(
    `query ($i: PublicTokenListInput!) {
      tokens(input: $i) { items { id symbol name price speedMode volumeUsdtDrops } }
    }`,
    { i: { pagination: { limit: 25 }, sort: { field: 'Volume', direction: 'Desc' } } }
  );
  console.table(
    data.tokens.items.map((t) => ({
      id: t.id,
      symbol: t.symbol,
      mode: t.speedMode,
      maxLev: (CAPS[t.speedMode] || 5) + 'x',
      price: t.price,
      volUsdt: (Number(t.volumeUsdtDrops) / 1e6).toFixed(2),
    }))
  );
} else {
  if (!KEY || !TOKEN) {
    console.error('Error: API_KEY dan TOKEN_ID wajib diisi di environment.');
    console.error('Contoh: API_KEY=... TOKEN_ID=... COLLATERAL=25 LEVERAGE=40 node catapult-sniper.mjs');
    process.exit(1);
  }
  await initToken();
  const ws = new WebSocket(WSS, 'graphql-transport-ws');
  ws.on('open', () =>
    ws.send(
      JSON.stringify({
        type: 'connection_init',
        payload: { Authorization: 'Bearer ' + KEY },
      })
    )
  );
  ws.on('message', (raw) => {
    const m = JSON.parse(raw.toString());
    if (m.type === 'connection_ack') {
      ws.send(
        JSON.stringify({
          id: '1',
          type: 'subscribe',
          payload: {
            query: 'subscription ($t: ID!) { priceTicks(tokenId: $t) { price } }',
            variables: { t: TOKEN },
          },
        })
      );
      console.log('subscribe ok');
    }
    if (m.type === 'next') onTick(Number(m.payload.data.priceTicks.price));
    if (m.type === 'error') console.log('ws error', JSON.stringify(m.payload));
  });
  ws.on('close', (c) => console.log('ws closed', c));
  ws.on('error', (err) => console.error('ws transport error', err.message));
}
