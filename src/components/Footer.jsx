import { Activity } from 'lucide-react'

export function Footer({ market }) {
  const year = new Date().getFullYear()
  return (
    <footer className="mt-4 border-t border-white/[0.06] bg-black/20">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-4 py-8 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-glow to-glow-2 text-void">
            <Activity size={15} strokeWidth={2.6} />
          </span>
          <div>
            <div className="font-display text-[13px] font-bold tracking-tight text-white">CryptoPulse Bisaya</div>
            <div className="text-[10.5px] text-slate-500">Overview · markets · crypto · highlights · AI & tech · security · news · calendar</div>
          </div>
        </div>
        <p className="max-w-2xl text-[11px] leading-relaxed text-slate-500 lg:text-right">
          Prices and market caps come from CoinGecko, with CoinLore as a backup feed, and live ticks streamed from
          Coinbase or Kraken. Sentiment comes from Alternative.me. Macro levels come from Yahoo Finance. Headlines come
          from public RSS feeds (Cointelegraph, Decrypt, TechCrunch, The Verge, The Hacker News, BleepingComputer,
          SecurityWeek) and Hacker News. Exploits come from DeFiLlama, the calendar from ForexFactory, and the halving
          block height from mempool.space. Each panel falls back to labelled sample data when its feed is offline.
          Nothing here is financial advice.
        </p>
      </div>
      <div className="border-t border-white/[0.05]">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-1 px-4 py-4 text-[10.5px] text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span>© {year} CryptoPulse Bisaya. All rights reserved.</span>
          <span>
            Data mode:{' '}
            <span className={market.source === 'live' ? 'text-glow' : 'text-amber-300'}>
              {market.source === 'live' ? 'Live' : 'Sample'}
            </span>{' '}
            · Macro: <span className={market.macroSource === 'live' ? 'text-glow' : 'text-amber-300'}>{market.macroSource === 'live' ? 'Live' : 'Sample'}</span>{' '}
            · News: <span className={market.newsSource === 'live' ? 'text-glow' : 'text-amber-300'}>{market.newsSource === 'live' ? 'Live' : 'Sample'}</span>
          </span>
        </div>
      </div>
    </footer>
  )
}
