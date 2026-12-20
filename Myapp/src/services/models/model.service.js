
import { pipeline } from '@huggingface/transformers'

const MODEL_ID = 'onnx-community/whisper-small'

let transcriber = null
let loadingPromise = null

export async function carregarModelo(onProgress) {
  if (transcriber) {
    return transcriber
  }

  if (loadingPromise) {
    return loadingPromise
  }

  loadingPromise = pipeline(
    'automatic-speech-recognition',
    MODEL_ID,
    {
      progress_callback: (progress) => {
        onProgress?.(progress)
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
