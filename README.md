# Speech 2.0

Aplicação web de gravação e transcrição de áudio utilizando inteligência artificial executada localmente no navegador.

O Speech 2.0 foi desenvolvido com o objetivo de oferecer uma alternativa prática para transformar áudios em texto, utilizando o modelo Whisper sem depender de uma API externa para realizar a inferência.

## Funcionalidades

- **Gravação de áudio:** captura de áudio diretamente pelo microfone do dispositivo.
- **Controle de gravação:** iniciar e interromper a captura de áudio.
- **Transcrição manual:** o usuário decide quando deseja iniciar o processamento.
- **Inteligência artificial local:** utilização do Whisper Small para reconhecimento de fala.
- **Processamento em segundo plano:** execução da inferência em Web Worker, evitando bloquear a interface.
- **Progresso do processamento:** acompanhamento das etapas de preparação e transcrição.
- **Privacidade:** o áudio é processado localmente no navegador, sem necessidade de enviá-lo a um servidor externo para transcrição.
- **Download de áudio:** possibilidade de baixar o áudio gravado.

## Tecnologias utilizadas

| React | Construção da interface |
| Vite | Ambiente de desenvolvimento e build |
| JavaScript | Lógica da aplicação |
| Transformers.js | Execução de modelos de IA no navegador |
| Whisper Small | Reconhecimento automático de fala |
| Web Workers | Processamento fora da thread principal |
| MediaRecorder API | Captura e gravação de áudio |
| Web Audio API | Preparação e processamento do áudio |

## Como funciona

O funcionamento da aplicação é dividido em três etapas principais:

### 1. Gravação

O navegador solicita acesso ao microfone e utiliza a API MediaRecorder para capturar e armazenar o áudio.

O usuário pode interromper a gravação quando desejar, respeitando o limite de duração configurado na aplicação.

### 2. Preparação do áudio

Antes da inferência, o áudio passa por um processo de preparação utilizando a Web Audio API.

Nessa etapa, o áudio é convertido para um formato compatível com o modelo, incluindo conversão para áudio mono e taxa de amostragem de 16 kHz.

### 3. Transcrição

Após a preparação, o áudio é encaminhado para um Web Worker, responsável por executar o modelo Whisper Small utilizando Transformers.js.

O processamento acontece fora da thread principal, permitindo que a interface continue responsiva durante a inferência.

Ao finalizar, o resultado da transcrição é enviado para a aplicação e apresentado ao usuário.

## Estrutura do projeto

```text
src/
├── services/
│   ├── audio/
│   │   └── audio.service.js
│   │
│   └── transcription/
│       ├── transcribe.service.js
│       └── transcribe.worker.js
│
├── App.jsx
└── ...
```

### Responsabilidades

- `audio.service.js`: responsável pela captura, gravação e interrupção do áudio, além da preparação necessária para a transcrição.
- `transcribe.service.js`: responsável pela comunicação entre a aplicação e o Web Worker.
- `transcribe.worker.js`: responsável pelo carregamento do modelo Whisper e pela execução da inferência.

