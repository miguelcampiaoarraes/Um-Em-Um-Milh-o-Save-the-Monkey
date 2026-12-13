# Um em um Milhão — Mergulho até o Núcleo 🐒🌊

Jogo rápido de navegador em português (PT-BR): dada uma temática, envie as respostas válidas **mais raras possíveis sem repetir**. Quanto menos pessoas entre `1.000.000` pensariam na sua resposta, mais fundo o submarino mergulha — atravessando **12 camadas do planeta** até o **Núcleo da Terra** para resgatar o macaco na camada secreta `1 em 1.000.000`!

## Recursos
- **32 temáticas em PT-BR** com **3.340 respostas curadas** e ranqueadas por raridade.
- **12 camadas animadas em tela cheia** (Superfície, Corais, Crepuscular, Meia-Noite, Fossa Abissal, Zona Hadal, Crosta Terrestre, Cavernas de Cristal, Manto de Magma, Núcleo Externo, Núcleo da Terra e a Câmara Secreta do Macaco), cheias de animais e easter eggs.
- **Cutscenes de abertura, vitória e derrota** com efeitos sonoros sintetizados via Web Audio API (sem arquivos externos).
- **Reconhecimento tolerante a erros em PT-BR:** entende acentos, plural, sinônimos, erros fonéticos (`abacachi`, `ipopotamo`, `beringela`) e erros leves de digitação, mantendo o bloqueio rigoroso de repetições.
- **Modos Desafio (5 respostas) e Sobrevivência (3 vidas)**, além de **Modo Zen (sem tempo)** e recordes salvos no `localStorage`.

## Como jogar
1. Abra `index.html` diretamente no navegador **ou** suba um servidor local:
   ```bash
   python3 -m http.server 8765
   ```
   e acesse `http://localhost:8765`.
2. Funciona direto no **GitHub Pages** sem build step.

## Testes
```bash
node --test tests/*.test.js
```
