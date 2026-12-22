# AudioFlix TV

Versão leve do AudioFlix para TVs antigas (testada numa AOC LE32S5970s, 2019, Linux),
como projeto paralelo ao AudioFlix normal.

- HTML renderizado no servidor, sem framework e sem dependências
- JavaScript ES5 progressivo: buscar e tocar funcionam só com links/formulário
- Setas do controle navegam o foco, OK toca, sem cursor de mouse
- Sugestões suspensas ao digitar, capas, progresso, próximas e playlist automática
- Áudio em MP3 progressivo via backend do AudioFlix (`BACKEND_URL`)

## Rodar

```bash
npm start          # http://localhost:3000
```

Variável opcional: `BACKEND_URL` (padrão: backend público do AudioFlix).

## Deploy

Render (plano free) pelo `render.yaml` incluído: New → Blueprint → este repositório.
