import { HEALTH_SYNC_PAGE_URL } from '../lib/healthSync'

const SHORTCUT_NAME = '同步苹果健康v6'
const SHORTCUT_RUN_URL = `shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT_NAME)}`

interface HealthSyncPromptProps {
  onOpenDaily: () => void
  onToast: (message: string) => void
}

export function HealthSyncPrompt({ onOpenDaily, onToast }: HealthSyncPromptProps) {
  const runShortcut = () => {
    window.location.assign(SHORTCUT_RUN_URL)
  }

  const copySyncPage = async () => {
    try {
      await navigator.clipboard.writeText(HEALTH_SYNC_PAGE_URL)
      onToast('已复制训练记录地址。请运行已有的同步快捷指令。')
    } catch {
      onToast('请运行已有的同步快捷指令，把健康数据写回本页。')
    }
  }

  return (
    <section className="card mb-4 p-4">
      <div className="font-bold">今日苹果健康还没同步</div>
      <p className="muted mt-2 text-sm">
        打开本页后如果没有看到今天的健康数据，请先同步。点下面按钮会尝试运行已有的同步快捷指令。
      </p>
      <div className="mt-3 grid gap-2">
        <button className="btn btn-primary w-full py-3" onClick={runShortcut}>
          运行同步快捷指令
        </button>
        <button className="btn w-full" onClick={() => void copySyncPage()}>
          复制本页地址
        </button>
        <button className="btn btn-ghost w-full" onClick={onOpenDaily}>
          查看同步说明
        </button>
      </div>
    </section>
  )
}
