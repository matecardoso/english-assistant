export function wav(samples: Float32Array) {
  const buffer = new ArrayBuffer(44 + samples.length * 2)
  const view = new DataView(buffer)
  const write = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++)
      view.setUint8(offset + i, value.charCodeAt(i))
  }
  write(0, 'RIFF')
  view.setUint32(4, buffer.byteLength - 8, true)
  write(8, 'WAVEfmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, 16000, true)
  view.setUint32(28, 32000, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  write(36, 'data')
  view.setUint32(40, samples.length * 2, true)
  samples.forEach((v, i) =>
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true),
  )
  return new Uint8Array(buffer)
}

export async function record(video: HTMLVideoElement, signal: AbortSignal) {
  const stream = (
    video as HTMLVideoElement & { captureStream(): MediaStream }
  ).captureStream()
  try {
    if (!stream.getAudioTracks().length)
      throw Error(
        'O player não disponibilizou áudio. Inicie o vídeo e tente novamente.',
      )
    const recorder = new MediaRecorder(
      new MediaStream(stream.getAudioTracks()),
      { mimeType: 'audio/webm;codecs=opus' },
    )
    const blob = await new Promise<Blob>((resolve, reject) => {
      const chunks: Blob[] = []
      const stop = () => {
        if (recorder.state !== 'inactive') recorder.stop()
      }
      recorder.ondataavailable = (e) => chunks.push(e.data)
      recorder.onerror = () => reject(Error('Falha ao capturar áudio.'))
      recorder.start()
      const timer = setTimeout(stop, 10000)
      signal.addEventListener('abort', stop, { once: true })
      video.addEventListener('pause', stop, { once: true })
      video.addEventListener('seeking', stop, { once: true })
      recorder.onstop = () => {
        clearTimeout(timer)
        signal.removeEventListener('abort', stop)
        video.removeEventListener('pause', stop)
        video.removeEventListener('seeking', stop)
        resolve(new Blob(chunks))
      }
    })
    signal.throwIfAborted()
    const ctx = new OfflineAudioContext(1, 1, 16000)
    const audio = await ctx.decodeAudioData(await blob.arrayBuffer())
    const samples = new Float32Array(audio.length)
    for (let ch = 0; ch < audio.numberOfChannels; ch++) {
      audio.getChannelData(ch).forEach((v, i) => {
        samples[i] = samples[i]! + v / audio.numberOfChannels
      })
    }
    if (!samples.some((v) => Math.abs(v) > 0.001))
      throw Error('O trecho não contém áudio acessível.')
    let data = ''
    for (const byte of wav(samples)) data += String.fromCharCode(byte)
    return btoa(data)
  } finally {
    stream.getTracks().forEach((track) => track.stop())
  }
}

export async function transcribe(data: string) {
  const bytes = Uint8Array.from(atob(data), (v) => v.charCodeAt(0))
  const form = new FormData()
  form.append('file', new Blob([bytes], { type: 'audio/wav' }), 'clip.wav')
  form.append('language', 'en')
  form.append('response_format', 'json')
  const response = await fetch('http://127.0.0.1:8080/inference', {
    method: 'POST',
    body: form,
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(25000),
  }).catch(() => {
    throw Error('Verifique se o whisper-server está em execução na porta 8080.')
  })
  if (!response.ok) throw Error('Whisper retornou HTTP ' + response.status)
  const result = await response.json()
  if (!result.text?.trim()) throw Error('Nenhuma fala identificada.')
  return result.text.trim() as string
}
