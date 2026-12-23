
import { useEffect, useRef, useState } from 'react'
import './App.css'
import {
  iniciarGravacao,
  pararGravacao,
  prepararAudio,
  cancelarGravacao,
} from './services/audio/audio.service'

import {
  transcreverAudio,
  encerrarWorker,
} from './services/transcription/transcribe'

function App() {
  const [texto, setTexto] = useState('')
  const [status, setStatus] = useState('Pronto para começar')
  const [gravando, setGravando] = useState(false)
  const [audioDisponivel, setAudioDisponivel] = useState(false)
  const [processando, setProcessando] = useState(false)
  const [duracao, setDuracao] = useState(0)

  const [progresso, setProgresso] = useState(0)
  const [mensagemProgresso, setMensagemProgresso] = useState('')
  const [tipoProgresso, setTipoProgresso] = useState('idle')

  const sessaoRef = useRef(null)
  const audioRef = useRef(null)
  const gravandoRef = useRef(false)
  const processandoRef = useRef(false)

  useEffect(() => {
    if (!gravando) return

    const intervalo = setInterval(() => {
      setDuracao((tempo) => tempo + 1)
    }, 1000)

    return () => clearInterval(intervalo)
  }, [gravando])

  useEffect(() => {
  return () => {
    if (sessaoRef.current) {
      cancelarGravacao(sessaoRef.current)
    }

    encerrarWorker()
  }
}, [])

  function formatarTempo(segundos) {
    const minutos = Math.floor(segundos / 60)
    const restante = segundos % 60

    return `${String(minutos).padStart(2, '0')}:${String(restante).padStart(2, '0')}`
  }

  function atualizarProgresso(valor, mensagem, tipo = 'determinate') {
    setProgresso(Math.min(100, Math.max(0, valor)))
    setMensagemProgresso(mensagem)
    setTipoProgresso(tipo)
  }

  async function iniciar() {
    if (gravandoRef.current || processandoRef.current) return

    try {
      setStatus('Solicitando acesso ao microfone...')
      setDuracao(0)
      setAudioDisponivel(false)
      audioRef.current = null

      atualizarProgresso(0, '', 'idle')

      const sessao = await iniciarGravacao({
        onMaxDuration: () => finalizar(),
        onError: (error) => {
          console.error('Erro na gravação:', error)
          gravandoRef.current = false
          sessaoRef.current = null
          setGravando(false)
          setStatus('Não foi possível continuar a gravação.')
        },
      })

      sessaoRef.current = sessao
      gravandoRef.current = true

      setGravando(true)
      setStatus('Gravando áudio')
    } catch (error) {
      console.error('Erro ao iniciar gravação:', error)
      setStatus(error.message || 'Não foi possível acessar o microfone.')
      setGravando(false)
      gravandoRef.current = false
    }
  }

  async function finalizar() {
    if (!gravandoRef.current || !sessaoRef.current) return

    gravandoRef.current = false
    setGravando(false)
    setStatus('Finalizando gravação...')

    const sessao = sessaoRef.current

    try {
      const audio = await pararGravacao(sessao)

      audioRef.current = audio
      setAudioDisponivel(true)
      setStatus('Áudio pronto para transcrição')
    } catch (error) {
      console.error('Erro ao finalizar gravação:', error)
      setStatus(error.message || 'Erro ao finalizar gravação.')
      setAudioDisponivel(false)
    } finally {
      sessaoRef.current = null
    }
  }

  

async function transcrever() {
  if (
    !audioRef.current ||
    processandoRef.current ||
    gravandoRef.current
  ) {
    return
  }

  processandoRef.current = true
  setProcessando(true)

  const inicio = performance.now()

  try {
    setStatus('Preparando transcrição...')

    atualizarProgresso(
      5,
      'Preparando áudio...',
      'indeterminate'
    )

    console.time('Preparação do áudio')

    const audio = await prepararAudio(audioRef.current)

    console.timeEnd('Preparação do áudio')

    console.log('Duração do áudio:', audio.length / 16000, 'segundos')
    console.log('Memória do áudio:', (audio.byteLength / 1024 / 1024).toFixed(2), 'MB')

    console.timeEnd('Preparação do áudio')

    setStatus('Transcrevendo áudio...')

    atualizarProgresso(
      10,
      'Enviando áudio para o Worker...',
      'indeterminate'
    )

    console.time('Inferência Whisper')

    const novoTexto = await transcreverAudio(audio, {
      onProgress: (progress) => {
        if (progress.status === 'progress') {
          const percentual = Math.round(progress.progress || 0)

          setMensagemProgresso(
            `Carregando modelo · ${percentual}%`
          )
        }
      },

      onStatus: (mensagem) => {
        setStatus(mensagem)
        setMensagemProgresso(mensagem)
      },
    })

    console.timeEnd('Inferência Whisper')

    setTexto((textoAtual) =>
      textoAtual.trim()
        ? `${textoAtual}\n${novoTexto || 'Nenhum texto foi identificado.'}`
        : novoTexto || 'Nenhum texto foi identificado.'
    )

    setStatus('Transcrição concluída')

    atualizarProgresso(
      100,
      'Transcrição concluída',
      'complete'
    )

    console.log(
      `Tempo total: ${((performance.now() - inicio) / 1000).toFixed(2)} segundos`
    )

  } catch (error) {
    console.error('Erro na transcrição:', error)

    setStatus(error.message || 'Erro ao realizar transcrição.')

    atualizarProgresso(
      0,
      'Não foi possível concluir a transcrição',
      'error'
    )

  } finally {
    processandoRef.current = false
    setProcessando(false)
  }
}



  function limpar() {
    if (gravandoRef.current || processandoRef.current) return

    audioRef.current = null
    setTexto('')
    setStatus('Pronto para começar')
    setDuracao(0)
    setAudioDisponivel(false)
    atualizarProgresso(0, '', 'idle')
  }

  return (
    <main className="speech-page">
      <section className="speech-card">
        <header className="speech-header">
          <div className="brand">
            <div className="brand-icon">S</div>
            <div>
              <h1>Speech 2.0</h1>
              <p>Transcrição de áudio</p>
            </div>
          </div>

          <span className="version-label">LOCAL</span>
        </header>

        <section className="workspace">
          <div className="workspace-heading">
            <label htmlFor="transcription">Texto transcrito</label>
            <span>{texto.length} caracteres</span>
          </div>

          <textarea
            id="transcription"
            className="transcription-input"
            value={texto}
            onChange={(event) => setTexto(event.target.value)}
            placeholder="Sua transcrição aparecerá aqui..."
            disabled={processando}
          />

          <div className={`progress-area ${tipoProgresso}`}>
            <div className="progress-info">
              <span>{mensagemProgresso || status}</span>
              {tipoProgresso === 'determinate' ||
              tipoProgresso === 'complete' ? (
                <span>{progresso}%</span>
              ) : null}
            </div>

            <div
              className="progress-track"
              role="progressbar"
              aria-label="Progresso da transcrição"
              aria-valuemin="0"
              aria-valuemax="100"
              aria-valuenow={progresso}
            >
              <div
                className="progress-fill"
                style={{ width: `${progresso}%` }}
              />
            </div>
          </div>

          <div className="workspace-divider" />

          <div className="control-row">
            <div className="recorder-info">
              <span className={`record-dot ${gravando ? 'active' : ''}`} />

              <div className="recorder-labels">
                <strong>
                  {gravando ? 'Gravando áudio' : 'Gravador'}
                </strong>
                <span>
                  {gravando
                    ? 'Microfone em uso'
                    : audioDisponivel
                      ? 'Áudio pronto'
                      : 'Aguardando gravação'}
                </span>
              </div>

              <span className="recorder-timer">
                {formatarTempo(duracao)}
              </span>
            </div>

            <button
              className={`record-button ${gravando ? 'is-recording' : ''}`}
              onClick={gravando ? finalizar : iniciar}
              disabled={processando}
              title={gravando ? 'Parar gravação' : 'Iniciar gravação'}
            >
              <span className="record-button-icon">
                {gravando ? '■' : '●'}
              </span>
              {gravando ? 'Parar' : 'Gravar'}
            </button>
          </div>

          <div className="workspace-divider light" />

          <div className="action-row">
            <button
              className="clear-button"
              onClick={limpar}
              disabled={gravando || processando}
            >
              Limpar
            </button>

            <button
              className="transcribe-button"
              onClick={transcrever}
              disabled={!audioDisponivel || gravando || processando}
            >
              {processando ? (
                <>
                  <span className="button-spinner" />
                  Processando
                </>
              ) : (
                <>
                  <span className="transcribe-icon">↗</span>
                  Transcrever áudio
                </>
              )}
            </button>
          </div>
        </section>

        <footer className="speech-footer">
          <span className={`footer-indicator ${processando ? 'busy' : ''}`} />
          <span>{status}</span>
        </footer>
      </section>
    </main>
  )
}

export default App
