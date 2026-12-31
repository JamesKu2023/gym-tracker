import { useState } from 'react'
import { todayIsoDate } from '../lib/ids'
import {
  HEALTH_SYNC_CHROME_LINK_TEMPLATE,
  HEALTH_SYNC_FULL_LINK_TEMPLATE,
  HEALTH_SYNC_LINK_TEMPLATE,
  HEALTH_SYNC_WORKOUT_LINK_TEMPLATE,
  buildHealthSyncDemoUrl,
} from '../lib/healthSync'

interface ShortcutsGuideProps {
  onToast: (message: string) => void
}

export function ShortcutsGuide({ onToast }: ShortcutsGuideProps) {
  const [open, setOpen] = useState(false)

  const copyText = async (text: string, okMessage: string) => {
    try {
      await navigator.clipboard.writeText(text)
      onToast(okMessage)
    } catch {
      onToast('复制失败，请手动长按选择链接')
    }
  }

  const runDemoSync = () => {
    const demoUrl = buildHealthSyncDemoUrl(
      `${window.location.origin}${import.meta.env.BASE_URL}`,
      todayIsoDate(),
      true,
    )
    window.location.assign(demoUrl)
  }

  return (
    <div className="mt-3 rounded-2xl bg-black/20 p-3">
      <button className="flex w-full items-start justify-between gap-2 text-left" onClick={() => setOpen((value) => !value)}>
        <span className="min-w-0 flex-1">
          <span className="block font-bold">苹果健康自动同步配置指南（iPhone 快捷指令）</span>
          <span className="muted mt-0.5 block text-xs">配好后可每天自动写入本机，无需手动导入。</span>
        </span>
        <span className="muted shrink-0 whitespace-nowrap text-sm">{open ? '收起' : '展开'}</span>
      </button>

      {open ? (
        <div className="mt-3 space-y-3">
          <ol className="list-decimal space-y-2 pl-5 text-sm">
            <li>打开 iPhone「快捷指令」，使用已有的健康同步快捷指令即可。</li>
            <li>用「查找健康样本」读取睡眠、心率、血氧、活动等指标；睡眠取合计，其余取最新一条。</li>
            <li>用「文本」按下方 https 模板拼接链接，把省略号换成查到的数值。睡眠大于 24 会按分钟换算，血氧 0.98 会自动转成 98%。</li>
            <li>添加「打开 URL」并运行一次。本页能读取链接里的健康数字；手机上是否已经跑通，需要在本机再确认。</li>
            <li>如需同步手表锻炼，在同一条链接末尾追加 wk_n 和 wk1_type、wk1_start、wk1_end、wk1_dur、wk1_kcal、wk1_dist、wk1_hr。</li>
          </ol>
          <div>
            <div className="muted mb-1 text-xs">继续使用 https 链接。若系统默认浏览器已是 Chrome，打开后会写入当前 Chrome 数据。</div>
            <div className="break-all rounded-xl bg-black/30 p-2 text-xs">{HEALTH_SYNC_FULL_LINK_TEMPLATE}</div>
            <div className="mt-2 break-all rounded-xl bg-black/30 p-2 text-xs">{HEALTH_SYNC_WORKOUT_LINK_TEMPLATE}</div>
            <div className="mt-2 break-all rounded-xl bg-black/30 p-2 text-xs">{HEALTH_SYNC_LINK_TEMPLATE}</div>
            <div className="muted mt-2 mb-1 text-xs">可选：如果以后要强制用 Chrome 打开，也可以把 https:// 换成 googlechromes://。</div>
            <div className="break-all rounded-xl bg-black/30 p-2 text-xs">{HEALTH_SYNC_CHROME_LINK_TEMPLATE}</div>
          </div>
          <p className="muted text-xs">
            链接同时支持普通查询参数和 hash 参数。日期可用 YYYY-MM-DD。手表锻炼也可写成 workouts=类型|开始|结束|分钟|千卡|公里|心率。iOS 网页无法直接读取 HealthKit。
          </p>
          <div className="grid gap-2">
            <button
              className="btn btn-primary"
              onClick={() => void copyText(HEALTH_SYNC_FULL_LINK_TEMPLATE, '已复制 https 全量链接模板')}
            >
              复制 https 全量模板
            </button>
            <button className="btn" onClick={() => void copyText(HEALTH_SYNC_WORKOUT_LINK_TEMPLATE, '已复制含手表锻炼的链接模板')}>
              复制含手表锻炼模板
            </button>
            <button className="btn" onClick={() => void copyText(HEALTH_SYNC_CHROME_LINK_TEMPLATE, '已复制可选 Chrome 链接模板')}>
              复制可选 Chrome 模板
            </button>
            <button className="btn" onClick={runDemoSync}>
              一键模拟全量同步测试
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
