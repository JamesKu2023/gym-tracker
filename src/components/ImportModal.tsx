import { useRef, useState } from 'react'

export type ImportMode = 'merge' | 'overwrite'

interface ImportModalProps {
  onClose: () => void
  onImportText: (text: string, mode: ImportMode) => void
}

export function ImportModal({ onClose, onImportText }: ImportModalProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [paste, setPaste] = useState('')
  const [error, setError] = useState('')
  const [mode, setMode] = useState<ImportMode>('merge')

  const submit = (text: string) => {
    if (mode === 'overwrite') {
      const ok = window.confirm('全量覆盖会用导入文件替换当前训练记录。已有新记录可能被换掉。确定继续？')
      if (!ok) return
    }
    onImportText(text, mode)
  }

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    try {
      const text = await file.text()
      submit(text)
    } catch {
      setError('无法读取该文件')
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(event) => event.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold">导入 JSON</h2>
          <button className="btn btn-ghost" onClick={onClose}>
            关闭
          </button>
        </div>
        <p className="muted mb-3 text-sm">
          支持 version 1 格式。默认智能合并：按训练 ID，以及同一天同一部位去重，只补录缺失历史，绝不覆盖已有记录。数据只保存在本机。
        </p>
        <div className="import-mode mb-3">
          <label>
            <input
              type="radio"
              name="import-mode"
              checked={mode === 'merge'}
              onChange={() => setMode('merge')}
            />
            <span>
              <span className="block font-bold">智能合并（推荐）</span>
              <span className="muted text-xs">补录缺失历史，保留本机已有的新记录</span>
            </span>
          </label>
          <label>
            <input
              type="radio"
              name="import-mode"
              checked={mode === 'overwrite'}
              onChange={() => setMode('overwrite')}
            />
            <span>
              <span className="block font-bold">全量覆盖恢复</span>
              <span className="muted text-xs">用备份文件替换当前训练记录，适合整机还原</span>
            </span>
          </label>
        </div>
        <input
          ref={fileRef}
          className="sr-only"
          type="file"
          accept="application/json,.json"
          onChange={(event) => handleFile(event.target.files?.[0])}
        />
        <button className="btn btn-primary mb-3 w-full" onClick={() => fileRef.current?.click()}>
          选择 .json 文件
        </button>
        <label className="muted mb-1 block text-sm">或粘贴 JSON</label>
        <textarea
          rows={8}
          value={paste}
          onChange={(event) => setPaste(event.target.value)}
          placeholder='{"version":1,"exportedAt":"...","workouts":[]}'
        />
        {error ? <p className="mt-2 text-sm text-rose-300">{error}</p> : null}
        <button
          className="btn btn-primary mt-3 w-full"
          onClick={() => {
            if (!paste.trim()) {
              setError('请先粘贴 JSON')
              return
            }
            submit(paste)
          }}
        >
          {mode === 'merge' ? '智能合并导入' : '全量覆盖导入'}
        </button>
      </div>
    </div>
  )
}
