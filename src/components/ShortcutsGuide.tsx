import { useState } from 'react'
import { todayIsoDate } from '../lib/ids'
import { HEALTH_SYNC_LINK_TEMPLATE, buildHealthSyncDemoUrl } from '../lib/healthSync'

interface ShortcutsGuideProps {
  onToast: (message: string) => void
}

export function ShortcutsGuide({ onToast }: ShortcutsGuideProps) {
  const [open, setOpen] = useState(false)

  const copyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(HEALTH_SYNC_LINK_TEMPLATE)
      onToast('已复制快捷指令链接模板')
    } catch {
      onToast('复制失败，请手动长按选择链接')
    }
  }

  const runDemoSync = () => {
    const demoUrl = buildHealthSyncDemoUrl(`${window.location.origin}${import.meta.env.BASE_URL}`, todayIsoDate())
    window.location.assign(demoUrl)
  }

  return (
    <div className="mt-3 rounded-2xl bg-black/20 p-3">
      <button className="flex w-full items-start justify-between gap-2 text-left" onClick={() => setOpen((value) => !value)}>
        <span className="min-w-0 flex-1">
          <span className="block font-bold">苹果健康自动同步配置指南（iPhone 快捷指令）</span>
          <span className="muted mt-0.5 block text-xs">5 步配好后，可每天早上自动写入本机，无需手动导入。</span>
        </span>
        <span className="muted shrink-0 whitespace-nowrap text-sm">{open ? '收起' : '展开'}</span>
      </button>

      {open ? (
        <div className="mt-3 space-y-3">
          <ol className="list-decimal space-y-2 pl-5 text-sm">
            <li>打开 iPhone「快捷指令」App，点右上角「+」新建快捷指令，命名为「同步苹果健康」。</li>
            <li>
              依次添加「查找健康样本」，分别读取睡眠、静息心率、心率变异性 HRV、呼吸速率和步数。时间可选「今天」或「过去 24
              小时」，睡眠取合计时长，其余取最新一条。
            </li>
            <li>
              添加「文本」动作，按模板拼接同步链接：
              <span className="mt-1 block break-all rounded-xl bg-black/30 p-2 text-xs">{HEALTH_SYNC_LINK_TEMPLATE}</span>
              把省略号换成上一步得到的数值。睡眠可填小时或分钟，大于 24 会自动按分钟换算。也可附加
              {' '}
              <span className="break-all">&date=YYYY-MM-DD</span>、
              <span className="break-all">&deep=深睡分钟</span>、
              <span className="break-all">&weight=体重kg</span>。
            </li>
            <li>添加「打开 URL」，填入上一步拼好的链接。运行一次后，页面应提示「已同步 YYYY-MM-DD 苹果健康数据」。</li>
            <li>
              打开「快捷指令」里的「自动化」，新建「特定时间」：每天早上 9:30，运行「同步苹果健康」，并关闭「运行前询问」，之后即可自动同步。
            </li>
          </ol>
          <p className="muted text-xs">
            链接同时支持普通查询参数和 hash 参数。数据只写入本机浏览器，不会上传到服务器。iOS 网页版仍然无法直接读取 HealthKit，快捷指令负责把数字填进链接。
          </p>
          <div className="grid gap-2">
            <button className="btn btn-primary" onClick={() => void copyTemplate()}>
              复制链接模板
            </button>
            <button className="btn" onClick={runDemoSync}>
              模拟一键同步测试
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
