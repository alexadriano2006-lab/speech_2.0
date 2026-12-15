
import { useRef, useState } from 'react'
import './App.css'

import { carregarModelo } from './services/models/model.service'

import {
  iniciarGravacao,
  pararGravacao,
  prepararAudio,
} from './services/audio/audio.service'

function App() {
  const [status, setStatus] = useState('Pronto para gravar.')
  const [progresso, setProgresso] = useState('')
  const [texto, setTexto] = useState('')
  const [gravando, setGravando] = useState(false)
  const [processando, setProcessando] = useState(false)

  const sessaoRef = useRef(null)

  async function iniciar() {
    try {
      setStatus('Solicitando acesso ao microfone...')

      const sessao = await iniciarGravacao()

      sessaoRef.current = sessao

      setTexto('')
      setProgresso('')
      setGravando(true)
      setStatus('Gravando áudio...')
    } catch (error) {
      console.error(error)
      setStatus(`Erro ao iniciar gravação: ${error.message}`)
    }
  }

  async function finalizar() {
    if (!sessaoRef.current) return

    try {
      setStatus('Finalizando gravação...')

      const audio = await pararGravacao(sessaoRef.current)

      sessaoRef.current = null
      setGravando(false)

      await transcreverAudio(audio)
    } catch (error) {
      console.error(error)
      setStatus(`Erro ao finalizar gravação: ${error.message}`)
    } finally {
      sessaoRef.current = null
      setGravando(false)
    }
  }

  async function transcreverAudio(arquivo) {
    setProcessando(true)
    setTexto('')
    setProgresso('')

    try {
      setStatus('Preparando áudio...')

      const audio = await prepararAudio(arquivo)

      setStatus('Carregando modelo Whisper...')

      const transcriber = await carregarModelo((progress) => {
        if (progress.status === 'progress' && progress.file) {
          setProgresso(
            `${progress.file}: ${Math.round(progress.progress)}%`,
          )
        }
      })

      setStatus('Transcrevendo áudio...')

      const resultado = await transcriber(audio, {
        language: 'portuguese',
        task: 'transcribe',
      })

      setTexto(resultado.text ?? '')
      setStatus('Transcrição concluída!')
      setProgresso('')
    } catch (error) {
      console.error(error)
      setStatus(`Erro na transcrição: ${error.message}`)
    } finally {
      setProcessando(false)
    }
  }

  function limpar() {
    if (processando || gravando) return

    setTexto('')
    setProgresso('')
    setStatus('Pronto para gravar.')
  }

  return (
    <main className="speech-page">
      <section className="speech-card">

        <header className="speech-header">
          <h1>Speech 2.0</h1>
          <p>Transcrição inteligente de áudio</p>
        </header>

        <div className="transcription-wrapper">
          <textarea
            className="transcription-input"
            value={texto}
            onChange={(event) => setTexto(event.target.value)}
            placeholder="Sua transcrição aparecerá aqui..."
            disabled={processando}
          />

          <button
            type="button"
            className={`microphone-button ${gravando ? 'recording' : ''}`}
            onClick={gravando ? finalizar : iniciar}
            disabled={processando}
            title={gravando ? 'Parar gravação' : 'Iniciar gravação'}
            aria-label={gravando ? 'Parar gravação' : 'Iniciar gravação'}
          >
            <svg
              viewBox="0 0 24 24"
              width="25"
              height="25"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="9" y="2" width="6" height="12" rx="3" />
              <path d="M5 10v2a7 7 0 0 0 14 0v-2" />
              <path d="M12 19v3" />
              <path d="M8 22h8" />
            </svg>
          </button>
        </div>

        <div className="speech-status" aria-live="polite">
          <span
            className={`status-indicator ${
              gravando ? 'active' : processando ? 'processing' : ''
            }`}
          />

          <span>{status}</span>
        </div>

        {progresso && (
          <p className="speech-progress">{progresso}</p>
        )}

        <div className="speech-actions">
          <button
            type="button"
            className="clear-button"
            onClick={limpar}
            disabled={processando || gravando || !texto}
          >
            Limpar texto
          </button>
        </div>

      </section>
    </main>
  )
}

export default App
