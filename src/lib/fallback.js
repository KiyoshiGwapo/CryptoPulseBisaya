/**
 * Bundled sample data. The UI renders this instantly, then swaps in live
 * CoinGecko data when the network allows it. Everything here is deterministic.
 */
import { coinColor } from './colors'

const RAW = `
BTC|Bitcoin|68420|-0.12|-0.86|-3.42|1362|38.9|bitcoin
ETH|Ethereum|3285.4|0.21|1.24|-2.10|396.2|19.4|ethereum
USDT|Tether|1.0001|0.00|0.01|0.02|168.4|62.5|tether
XRP|XRP|2.183|-0.08|-1.12|-4.20|126.1|6.1|ripple
BNB|BNB|712.4|0.14|0.52|1.35|103.8|2.4|binancecoin
SOL|Solana|148.72|0.35|2.14|4.62|72.4|5.8|solana
USDC|USDC|0.9999|0.00|-0.01|0.00|68.2|14.2|usd-coin
DOGE|Dogecoin|0.1842|-0.22|-1.84|-6.10|27.4|2.2|dogecoin
TRX|TRON|0.3184|0.05|0.42|1.80|27.0|0.61|tron
ADA|Cardano|0.5620|0.31|2.85|3.10|19.8|1.3|cardano
LINK|Chainlink|16.42|0.44|3.05|5.20|10.5|1.1|chainlink
AVAX|Avalanche|28.64|-0.15|0.88|-1.70|12.1|0.62|avalanche-2
XLM|Stellar|0.3480|-0.04|-0.55|-2.35|11.2|0.31|stellar
TON|Toncoin|4.82|-0.18|-1.25|-4.40|11.9|0.33|the-open-network
SHIB|Shiba Inu|0.0000172|0.02|-0.95|-5.10|10.1|0.44|shiba-inu
SUI|Sui|2.64|-0.48|-2.42|-7.40|9.4|1.4|sui
LEO|LEO Token|8.94|-0.08|-1.37|-1.10|8.3|0.01|leo-token
HYPE|Hyperliquid|24.60|0.31|3.35|6.80|8.2|1.3|hyperliquid
BCH|Bitcoin Cash|412.5|0.08|0.36|1.10|8.2|0.45|bitcoin-cash
LTC|Litecoin|96.20|0.12|1.02|-0.80|7.3|0.54|litecoin
HBAR|Hedera|0.1912|-0.09|-0.64|-3.05|7.2|0.28|hedera-hashgraph
DOT|Polkadot|4.36|0.09|0.74|2.46|6.6|0.26|polkadot
UNI|Uniswap|9.84|0.27|2.70|4.90|5.9|0.41|uniswap
USDE|Ethena USDe|0.9993|-0.01|-0.03|0.01|5.8|0.21|ethena-usde
BGB|Bitget Token|4.62|0.03|0.36|0.80|5.5|0.15|bitget-token
DAI|Dai|0.9998|0.00|0.00|0.02|5.4|0.26|dai
NEAR|NEAR Protocol|3.92|0.38|2.44|6.30|4.7|0.39|near
ICP|Internet Computer|7.64|0.05|0.62|1.44|4.1|0.18|internet-computer
AAVE|Aave|268.4|0.15|1.18|2.70|4.0|0.36|aave
APT|Aptos|6.18|-0.20|-1.36|-4.80|3.8|0.31|aptos
PEPE|Pepe|0.0000084|-0.25|-1.70|-6.80|3.5|0.72|pepe
XMR|Monero|182.6|0.09|0.59|2.05|3.4|0.16|monero
ETC|Ethereum Classic|22.80|0.02|0.24|-0.90|3.4|0.22|ethereum-classic
TAO|Bittensor|342.0|0.42|3.10|7.20|3.2|0.29|bittensor
ARB|Arbitrum|0.6420|0.26|2.61|4.05|3.1|0.38|arbitrum
VET|VeChain|0.0344|0.06|0.52|1.20|2.8|0.11|vechain
OKB|OKB|46.80|-0.12|-1.39|-2.60|2.8|0.06|okb
RENDER|Render|5.16|0.22|1.95|3.60|2.7|0.33|render-token
ONDO|Ondo|0.8420|0.12|1.68|3.50|2.7|0.22|ondo-finance
FET|Artificial Superintelligence|1.08|-0.16|-1.40|-4.10|2.6|0.42|artificial-superintelligence-alliance
CRO|Cronos|0.0824|-0.34|-5.93|-8.40|2.2|0.07|crypto-com-chain
FIL|Filecoin|3.24|-0.15|-1.10|-3.70|2.2|0.28|filecoin
MNT|Mantle|0.6120|0.07|0.58|1.42|2.0|0.14|mantle
KAS|Kaspa|0.0724|-0.19|-1.55|-5.80|1.9|0.13|kaspa
ATOM|Cosmos|4.92|0.11|0.86|2.15|1.9|0.19|cosmos
ALGO|Algorand|0.2140|1.20|9.40|11.80|1.8|0.34|algorand
GT|GateToken|14.20|0.01|0.24|0.62|1.7|0.01|gatechain-token
TIA|Celestia|2.46|-0.14|-1.02|-3.30|1.7|0.21|celestia
IMX|Immutable|0.8620|-0.30|-2.15|-6.40|1.6|0.12|immutable-x
TRUMP|OFFICIAL TRUMP|8.24|-0.42|-3.15|-10.20|1.6|0.44|official-trump
FTM|Fantom|0.5840|0.12|0.95|2.40|1.6|0.18|fantom
WLD|Worldcoin|1.46|0.30|2.62|5.90|1.5|0.38|worldcoin-wld
INJ|Injective|14.30|0.18|2.30|5.60|1.4|0.16|injective-protocol
BONK|Bonk|0.0000186|-0.28|-1.95|-7.20|1.4|0.31|bonk
SEI|Sei|0.2680|-0.21|-1.65|-5.30|1.3|0.17|sei-network
ENA|Ethena|0.3840|-0.15|-1.24|-3.90|1.2|0.18|ethena
QNT|Quant|82.40|0.24|3.95|6.10|1.2|0.11|quant-network
JASMY|JasmyCoin|0.0248|-0.06|-0.48|-1.60|1.2|0.14|jasmycoin
VIRTUAL|Virtuals Protocol|1.84|0.26|2.40|5.10|1.2|0.22|virtuals-protocol
ZEC|Zcash|68.40|0.18|0.72|3.10|1.1|0.21|zcash
FARTCOIN|Fartcoin|1.12|-0.38|-2.80|-9.40|1.1|0.42|fartcoin
STX|Stacks|0.7120|0.10|0.72|1.85|1.1|0.09|blockstack
GRT|The Graph|0.1180|0.04|0.35|0.90|1.1|0.08|the-graph
THETA|Theta Network|1.12|0.03|0.40|-0.50|1.1|0.07|theta-token
FLOKI|Floki|0.0001060|-0.20|-1.40|-5.60|1.0|0.19|floki
KCS|KuCoin|10.24|0.02|0.20|0.52|1.0|0.01|kucoin-shares
EOS|EOS|0.5120|0.01|0.18|-0.40|1.0|0.12|eos
RUNE|THORChain|2.84|-0.10|-0.78|-1.90|0.98|0.14|thorchain
MOVE|Movement|0.4200|-0.22|-1.55|-4.60|0.98|0.12|movement
LDO|Lido DAO|1.03|-0.08|-0.70|-2.30|0.92|0.10|lido-dao
PYUSD|PayPal USD|1.00|0.00|0.01|0.02|0.92|0.08|paypal-usd
GALA|GALA|0.0214|0.05|0.45|0.90|0.90|0.16|gala
WIF|dogwifhat|0.8640|-0.32|-2.30|-8.10|0.86|0.24|dogwifhat
STRK|Starknet|0.4120|-0.24|-1.72|-5.00|0.86|0.14|starknet
JUP|Jupiter|0.5840|0.16|1.52|3.80|0.80|0.14|jupiter-exchange-solana
RAY|Raydium|2.94|0.22|2.05|4.40|0.78|0.12|raydium
PENDLE|Pendle|4.62|0.21|2.24|4.60|0.78|0.12|pendle
SAND|The Sandbox|0.3120|0.02|0.28|-0.80|0.76|0.09|the-sandbox
PYTH|Pyth Network|0.2010|-0.11|-0.88|-2.70|0.76|0.10|pyth-network
BERA|Berachain|4.12|-0.19|-1.34|-3.80|0.74|0.16|berachain-bera
CAKE|PancakeSwap|2.36|0.14|1.12|2.30|0.72|0.11|pancakeswap-token
KAIA|Kaia|0.1140|0.04|0.38|0.88|0.70|0.05|kaia
JTO|Jito|2.16|0.19|1.65|3.20|0.68|0.15|jito-governance-token
IOTA|IOTA|0.1840|0.03|0.28|0.60|0.66|0.05|iota
ZRO|LayerZero|2.34|-0.18|-1.25|-3.40|0.64|0.19|layerzero
AXS|Axie Infinity|3.86|0.08|0.66|1.30|0.60|0.08|axie-infinity
NEO|NEO|8.42|-0.05|-0.36|-1.25|0.59|0.06|neo
ENS|Ethereum Name Service|18.20|0.06|0.62|1.25|0.57|0.08|ethereum-name-service
MANA|Decentraland|0.2940|-0.03|-0.24|-1.10|0.56|0.07|decentraland
FLOW|Flow|0.4620|-0.07|-0.62|-1.40|0.52|0.05|flow
CHZ|Chiliz|0.0582|-0.11|-0.92|-2.20|0.52|0.08|chiliz
CRV|Curve DAO|0.3840|-0.09|-0.74|-2.05|0.50|0.09|curve-dao-token
AI16Z|ai16z|0.4200|-0.31|-2.20|-7.10|0.46|0.11|ai16z
SNX|Synthetix|1.32|0.04|0.44|0.95|0.45|0.05|havven
COMP|Compound|42.60|-0.06|-0.52|-1.35|0.42|0.05|compound-governance-token
FDUSD|First Digital USD|0.9982|0.01|-0.02|-0.05|0.41|0.32|first-digital-usd
1INCH|1inch|0.2640|0.03|0.30|0.70|0.37|0.04|1inch
ROSE|Oasis|0.0420|0.01|0.14|0.30|0.30|0.02|oasis-network
ZIL|Zilliqa|0.0214|0.02|0.22|0.46|0.28|0.03|zilliqa
BAT|Basic Attention Token|0.2840|-0.04|-0.38|-0.90|0.26|0.05|basic-attention-token
`.trim()

function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hashStr(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619)
  return h >>> 0
}

/** Deterministic 7-day path (hourly-ish) ending at `price`. */
export function makeSparkline(price, change7d, seedStr, points = 56) {
  const rand = mulberry32(hashStr(seedStr))
  const start = price / (1 + (change7d || 0) / 100)
  const vol = Math.min(0.09, Math.max(0.008, Math.abs(change7d || 0) / 100 + 0.012))
  const raw = [0]
  for (let i = 1; i < points; i++) {
    raw.push(raw[i - 1] + (rand() - 0.48) * vol)
  }
  const drift = (price - start) / price
  const last = raw[raw.length - 1]
  const out = raw.map((v, i) => {
    const t = i / (points - 1)
    const eased = v + (drift - last) * t
    return start * (1 + eased)
  })
  out[points - 1] = price
  out[0] = start
  return out
}

export function buildFallbackCoins() {
  return RAW.split('\n').map((line, i) => {
    const [symbol, name, price, h1, h24, d7, mcapB, volB, id] = line.split('|')
    const p = Number(price)
    return {
      id,
      symbol,
      name,
      price: p,
      change1h: Number(h1),
      change24h: Number(h24),
      change7d: Number(d7),
      marketCap: Number(mcapB) * 1e9,
      volume24h: Number(volB) * 1e9,
      rank: i + 1,
      color: coinColor(symbol),
      sparkline: makeSparkline(p, Number(d7), symbol),
    }
  })
}

/** 30 daily Fear & Greed points (oldest -> newest) ending at 38. */
export function buildFallbackFearGreed() {
  const rand = mulberry32(20261215)
  const path = [52, 48, 44, 41, 38, 35, 31, 27, 24, 22, 25, 29, 33, 36, 34, 30, 26, 23, 19, 16, 18, 22, 25, 28, 31, 34, 37, 36, 39, 38]
  const now = Date.now()
  return path.map((value, i) => ({
    value: Math.max(5, Math.min(95, Math.round(value + (rand() - 0.5) * 4))),
    timestamp: now - (path.length - 1 - i) * 86400000,
  }))
}

export const MACRO = [
  { label: 'S&P 500', value: '6,893', change: -1.3 },
  { label: 'Nasdaq', value: '23,106', change: -0.86 },
  { label: 'DXY', value: '105.80', change: -0.16 },
  { label: 'US 10Y', value: '4.84%', change: -0.41 },
  { label: 'Gold', value: '$3,723', change: -0.05 },
  { label: 'Oil (WTI)', value: '$76.17', change: -2.07 },
]

export const NEWS = [
  {
    id: 1,
    title: 'Bitcoin holds key support as traders watch the next macro print',
    source: 'Market Wire',
    minutesAgo: 24,
    tags: ['BTC'],
    sentiment: 'neutral',
  },
  {
    id: 2,
    title: 'Ethereum staking queue grows as validators rotate positions',
    source: 'Chain Desk',
    minutesAgo: 41,
    tags: ['ETH'],
    sentiment: 'short',
  },
  {
    id: 3,
    title: 'Solana ecosystem activity climbs for a third straight session',
    source: 'Market Wire',
    minutesAgo: 63,
    tags: ['SOL'],
    sentiment: 'long',
  },
  {
    id: 4,
    title: 'Altcoin breadth improves even as majors stay flat',
    source: 'Pulse Research',
    minutesAgo: 92,
    tags: ['ALGO', 'ADA', 'SUI'],
    sentiment: 'long',
  },
  {
    id: 5,
    title: 'Privacy coins draw fresh attention after a quiet month',
    source: 'Chain Desk',
    minutesAgo: 128,
    tags: ['ZEC', 'XMR'],
    sentiment: 'neutral',
  },
  {
    id: 6,
    title: 'Analysts flag thin liquidity into the weekend session',
    source: 'Pulse Research',
    minutesAgo: 164,
    tags: ['BTC', 'ETH'],
    sentiment: 'short',
  },
]
