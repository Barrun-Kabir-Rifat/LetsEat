import { useState } from 'react'
import { getToken } from '../services/api'

// Shows nothing if there is no picture yet
export function Photo({ path }: { path: string }) {
  const [missing, setMissing] = useState(false)
  if (missing) return null
  return <img src={`/api/v1${path}`} alt="" loading="lazy" onError={() => setMissing(true)}
    className="mb-4 h-44 w-full rounded-xl object-cover" />
}

export function PhotoUpload({ path }: { path: string }) {
  const [message, setMessage] = useState('Add photo')

  async function upload(file?: File) {
    if (!file) return
    setMessage('Uploading…')
    try {
      // shrink to 1000px before sending
      const image = await createImageBitmap(file)
      const scale = Math.min(1, 1000 / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = image.width * scale
      canvas.height = image.height * scale
      canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85))

      const form = new FormData()
      form.append('image', blob!, 'photo.jpg')
      const res = await fetch(`/api/v1${path}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${getToken()}` },
        body: form,
      })
      const json = await res.json().catch(() => ({}))
      setMessage(res.ok ? 'Photo saved' : json.message ?? 'Upload failed')
    } catch {
      setMessage('Could not read that picture')
    }
  }

  return (
    <label className="cursor-pointer text-orange-600">
      {message}
      <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only"
        onChange={(e) => { upload(e.target.files?.[0]); e.target.value = '' }} />
    </label>
  )
}