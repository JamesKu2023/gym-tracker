import { useState } from 'react'
import { todayIsoDate } from '../lib/ids'
import {
  HEALTH_SYNC_FULL_LINK_TEMPLATE,
  HEALTH_SYNC_LINK_TEMPLATE,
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
          <span className="muted mt-0.5 block text-xs">配好后可每天早上自动写入本机，无需手动导入。</span>
        </span>
        <span className="muted shrink-0 whitespace-nowrap text-sm">{open ? '收起' : '展开'}</span>
      </button>

      {open ? (
        <div className="mt-3 space-y-3">
          <ol className="list-decimal space-y-2 pl-5 text-sm">
            <li>打开 iPhone「快捷指令」，新建「同步苹果健康」。</li>
            <li>用「查找健康样本」读取睡眠、心率、血氧、活动等指标；睡眠取合计，其余取最新一条。</li>
            <li>用「文本」按下方模板拼接链接，把省略号换成查到的数值。睡眠大于 24 会按分钟换算，血氧 0.98 会自动转成 98%。</li>
            <li>添加「打开 URL」并运行一次，页面应提示已同步当天苹果健康数据。</li>
            <li>在「自动化」里设为每天早上 9:30 运行，并关闭「运行前询问」。</li>
          </ol>
          <div>
            <div className="muted mb-1 text-xs">极简 3 项版可先用睡眠、静息心率、步数；全量 13 项版覆盖全部核心指标。</div>
            <div className="break-all rounded-xl bg-black/30 p-2 text-xs">{HEALTH_SYNC_LINK_TEMPLATE}</div>
            <div className="mt-2 break-all rounded-xl bg-black/30 p-2 text-xs">{HEALTH_SYNC_FULL_LINK_TEMPLATE}</div>
          </div>
          <p className="muted text-xs">
            链接同时支持普通查询参数和 hash 参数。数据只写入本机浏览器。iOS 网页版无法直接读取 HealthKit，快捷指令负责把数字填进链接。
          </p>
          <div className="grid gap-2">
            <button
              className="btn btn-primary"
              onClick={() => void copyText(HEALTH_SYNC_LINK_TEMPLATE, '已复制极简 3 项链接模板')}
            >
              复制极简 3 项模板
            </button>
            <button className="btn" onClick={() => void copyText(HEALTH_SYNC_FULL_LINK_TEMPLATE, '已复制全量 13 项链接模板')}>
              复制全量 13 项模板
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
