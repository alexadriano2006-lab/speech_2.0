
let worker = null
let transcricaoPendente = null

function obterWorker() {
  if (worker) return worker

  worker = new Worker(
    new URL('./transcribe.worker.js', import.meta.url),
    { type: 'module' },
  )

  return worker
}

export function transcreverAudio(audio, { onProgress, onStatus } = {}) {
  if (!audio || audio.length === 0) {
    return Promise.reject(new Error('Áudio inválido ou vazio.'))
  }

  if (transcricaoPendente) {
    return Promise.reject(
      new Error('Já existe uma transcrição em andamento.')
    )
  }

  const instancia = obterWorker()

  return new Promise((resolve, reject) => {
    transcricaoPendente = { resolve, reject }

    const limparEventos = () => {
      instancia.removeEventListener('message', receberMensagem)
      instancia.removeEventListener('error', receberErro)
    }

    const receberMensagem = (event) => {
      const { type, text, message, data } = event.data

      if (type === 'progress') {
        onProgress?.(data)
        return
      }

      if (type === 'status') {
        onStatus?.(message)
        return
      }

      if (type === 'result') {
        limparEventos()
        transcricaoPendente = null
        resolve(text)
        return
      }

      if (type === 'error') {
        limparEventos()
        transcricaoPendente = null
        reject(new Error(message))
      }
    }

    const receberErro = (event) => {
      limparEventos()
      transcricaoPendente = null

      reject(
        new Error(event.message || 'Falha na execução do Worker.')
      )
    }

    instancia.addEventListener('message', receberMensagem)
    instancia.addEventListener('error', receberErro)

    try {
      instancia.postMessage(
        {
          type: 'transcribe',
          audio,
        },
        [audio.buffer],
      )
    } catch (error) {
      limparEventos()
      transcricaoPendente = null
      reject(error)
    }
  })
}

export function encerrarWorker() {
  if (worker) {
    worker.terminate()
    worker = null
  }

  if (transcricaoPendente) {
    transcricaoPendente.reject(
      new Error('Processamento interrompido.')
    )
    transcricaoPendente = null
  }
}
