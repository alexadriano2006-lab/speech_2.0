
import { pipeline, env } from '@huggingface/transformers'

env.backends.onnx.wasm.proxy = false

const MODEL_ID = 'onnx-community/whisper-small'

let transcriber = null
let loadingPromise = null

async function carregarModelo() {
  if (transcriber) return transcriber

  if (loadingPromise) return loadingPromise

  loadingPromise = pipeline(
    'automatic-speech-recognition',
    MODEL_ID,
    {
      progress_callback: (progress) => {
        self.postMessage({
          type: 'progress',
          data: progress,
        })
      },
    },
  )

  try {
    transcriber = await loadingPromise
    return transcriber
  } catch (error) {
    transcriber = null
    throw error
  } finally {
    loadingPromise = null
  }
}

self.addEventListener('message', async (event) => {
  const { type, audio } = event.data

  if (type !== 'transcribe') return

  try {
    const modelo = await carregarModelo()

    self.postMessage({
      type: 'status',
      message: 'Transcrevendo áudio...',
    })

    const resultado = await modelo(audio, {
      language: 'portuguese',
      task: 'transcribe',
      chunk_length_s: 30,
      stride_length_s: 5,
    })

    self.postMessage({
      type: 'result',
      text: resultado.text?.trim() || '',
    })

  } catch (error) {
    self.postMessage({
      type: 'error',
      message: error.message || 'Erro durante a transcrição.',
    })
  }
})
