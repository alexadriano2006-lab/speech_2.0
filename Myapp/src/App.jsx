
import { useRef, useState } from 'react'

import { carregarModelo } from './services/models/model.service'

import {
  iniciarGravacao,
  pararGravacao,
  prepararAudio,
} from './services/audio/audio.service'

function App() {
  const [arquivo, setArquivo] = useState(null)
  const [status, setStatus] = useState('Selecione um áudio ou grave pelo microfone.')
  const [progresso, setProgresso] = useState('')
  const [texto, setTexto] = useState('')
  const [processando, setProcessando] = useState(false)
  const [gravando, setGravando] = useState(false)

  const sessaoRef = useRef(null)

  async function iniciar() {
    try {
      setStatus('Solicitando acesso ao microfone...')

      const sessao = await iniciarGravacao()

      sessaoRef.current = sessao

      setArquivo(null)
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

      setArquivo(audio)
      setGravando(false)
      setStatus('Gravação concluída. Clique em Transcrever áudio.')
    } catch (error) {
      console.error(error)
      setStatus(`Erro ao finalizar gravação: ${error.message}`)
    } finally {
      sessaoRef.current = null
      setGravando(false)
    }
  }

  async function transcrever() {
    if (!arquivo || processando || gravando) return

    setProcessando(true)
    setTexto('')
    setProgresso('')

    try {
      setStatus('Preparando áudio...')

      const audio = await prepararAudio(arquivo)

      setStatus('Carregando modelo...')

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
    } catch (error) {
      console.error(error)
      setStatus(`Erro: ${error.message}`)
    } finally {
      setProcessando(false)
    }
  }

  return (
    <main>
      <h1>Speech 2.0</h1>

      <h2>Gravar áudio</h2>

      <button
        onClick={iniciar}
        disabled={gravando || processando}
      >
        Iniciar gravação
      </button>

      <button
        onClick={finalizar}
        disabled={!gravando}
      >
        Parar gravação
      </button>

      <h2>Enviar arquivo</h2>

      <input
        type="file"
        accept="audio/*"
        disabled={gravando || processando}
        onChange={(event) => {
          setArquivo(event.target.files?.[0] ?? null)
          setTexto('')
          setProgresso('')
          setStatus('Arquivo selecionado.')
        }}
      />

      <br />
      <br />

      <button
        onClick={transcrever}
        disabled={!arquivo || processando || gravando}
      >
        {processando ? 'Processando...' : 'Transcrever áudio'}
      </button>

      <p>{status}</p>
      <p>{progresso}</p>

      <h2>Texto transcrito</h2>

      <textarea
        value={texto}
        onChange={(event) => setTexto(event.target.value)}
        rows={10}
        placeholder="A transcrição aparecerá aqui..."
      />
    </main>
  )
}

export default App
