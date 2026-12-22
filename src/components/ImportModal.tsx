import { useRef, useState } from 'react'

interface ImportModalProps {
  onClose: () => void
  onImportText: (text: string) => void
}

export function ImportModal({ onClose, onImportText }: ImportModalProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [paste, setPaste] = useState('')
  const [error, setError] = useState('')

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    try {
      const text = await file.text()
      onImportText(text)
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
          支持 version 1 格式。训练记录按 id 合并；若文件含日常打卡、体测和健康快照，也会一并导入。旧版仅含训练的 JSON 仍可导入。数据只保存在本机。
        </p>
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
            onImportText(paste)
          }}
        >
          导入粘贴内容
        </button>
      </div>
    </div>
  )
}
