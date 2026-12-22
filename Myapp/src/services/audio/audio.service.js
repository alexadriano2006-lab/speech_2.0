
const TEMPO_MAXIMO_MS = 10 * 60 * 1000

export async function iniciarGravacao({ onMaxDuration, onError } = {}) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error(
      'Acesso ao microfone indisponível. Verifique a conexão segura do navegador.',
    )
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

  const configuracoesAudio = stream.getAudioTracks()[0].getSettings()

  console.log('Configurações do microfone:', configuracoesAudio)

  try {
    const recorder = new MediaRecorder(stream)
    const chunks = []

    let timerId = null
    let recursosLiberados = false
    let resolverAudio
    let rejeitarAudio

    const audioPronto = new Promise((resolve, reject) => {
      resolverAudio = resolve
      rejeitarAudio = reject
    })

    // Evita rejeição não tratada.
    audioPronto.catch(() => {})

    function liberarRecursos() {
      if (recursosLiberados) return

      recursosLiberados = true

      if (timerId !== null) {
        clearTimeout(timerId)
        timerId = null
      }

      stream.getTracks().forEach((track) => track.stop())
    }

    recorder.addEventListener('dataavailable', (event) => {
      if (event.data.size > 0) {
        chunks.push(event.data)
      }
    })

    recorder.addEventListener(
      'stop',
      () => {
        liberarRecursos()

        const audio = new Blob(chunks, {
          type: recorder.mimeType || 'audio/webm',
        })

        if (audio.size === 0) {
          rejeitarAudio(new Error('A gravação ficou vazia.'))
          return
        }

        resolverAudio(audio)
      },
      { once: true },
    )

    recorder.addEventListener(
      'error',
      (event) => {
        const erro =
          event.error ||
          new Error('Erro inesperado durante a gravação.')

        liberarRecursos()
        rejeitarAudio(erro)

        try {
          onError?.(erro)
        } catch (callbackError) {
          console.error(callbackError)
        }
      },
      { once: true },
    )

    recorder.start(1000)

    timerId = setTimeout(() => {
      if (recorder.state !== 'inactive') {
        try {
          recorder.stop()
          onMaxDuration?.()
        } catch (error) {
          liberarRecursos()
          rejeitarAudio(error)
        }
      }
    }, TEMPO_MAXIMO_MS)

    return {
      recorder,
      stream,
      audioPronto,
      liberarRecursos,
    }
  } catch (error) {
    stream.getTracks().forEach((track) => track.stop())
    throw error
  }
}

export function pararGravacao(sessao) {
  if (!sessao?.recorder || !sessao.audioPronto) {
    return Promise.reject(
      new Error('Sessão de gravação inválida.'),
    )
  }

  if (sessao.recorder.state !== 'inactive') {
    try {
      sessao.recorder.stop()
    } catch (error) {
      sessao.liberarRecursos()
      return Promise.reject(error)
    }
  }

  return sessao.audioPronto
}

export function cancelarGravacao(sessao) {
  if (!sessao) return

  if (sessao.recorder?.state !== 'inactive') {
    try {
      sessao.recorder.stop()
    } catch (error) {
      console.error('Erro ao encerrar gravador:', error)
    }
  }

  sessao.liberarRecursos?.()
}

export async function prepararAudio(file) {
  if (!file || typeof file.arrayBuffer !== 'function') {
    throw new Error('Arquivo de áudio inválido.')
  }

  const decodingContext = new AudioContext()

  try {
    const buffer = await file.arrayBuffer()
    const decoded = await decodingContext.decodeAudioData(buffer)

    if (!Number.isFinite(decoded.duration) || decoded.duration <= 0) {
      throw new Error('O áudio não possui duração válida.')
    }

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
