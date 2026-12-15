export async function iniciarGravacao() {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Acesso ao microfone não disponível neste navegador.')
  }

  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Este navegador não suporta gravação de áudio.')
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
    },
  })

  try {
    const recorder = new MediaRecorder(stream)
    const chunks = []

    recorder.addEventListener('dataavailable', (event) => {
      if (event.data.size > 0) {
        chunks.push(event.data)
      }
    })

    recorder.start()

    return { recorder, stream, chunks }
  } catch (error) {
    stream.getTracks().forEach((track) => track.stop())
    throw error
  }
}

export function pararGravacao(sessao) {
  return new Promise((resolve, reject) => {
    const { recorder, stream, chunks } = sessao

    function liberarMicrofone() {
      stream.getTracks().forEach((track) => track.stop())
    }

    recorder.addEventListener(
      'stop',
      () => {
        liberarMicrofone()

        const audio = new Blob(chunks, {
          type: recorder.mimeType || 'audio/webm',
        })

        if (audio.size === 0) {
          reject(new Error('A gravação ficou vazia.'))
          return
        }

        resolve(audio)
      },
      { once: true },
    )

    recorder.addEventListener(
      'error',
      (event) => {
        liberarMicrofone()
        reject(event.error || new Error('Erro durante a gravação.'))
      },
      { once: true },
    )

    recorder.stop()
  })
}

export async function prepararAudio(file) {
  const decodingContext = new AudioContext()

  try {
    const buffer = await file.arrayBuffer()
    const decoded = await decodingContext.decodeAudioData(buffer)

    const sampleRate = 16000
    const frameCount = Math.ceil(decoded.duration * sampleRate)

    const offlineContext = new OfflineAudioContext(
      1,
      frameCount,
      sampleRate,
    )

    const source = offlineContext.createBufferSource()
    source.buffer = decoded
    source.connect(offlineContext.destination)
    source.start(0)

    const converted = await offlineContext.startRendering()

    return converted.getChannelData(0)
  } finally {
    await decodingContext.close()
  }
}
