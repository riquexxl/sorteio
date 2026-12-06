# Sorteio de Pratos

Sorteio com roleta, onde cada dupla digita os nomes, gira e todos veem a lista ao vivo em qualquer aparelho.

## 1. Criar o banco compartilhado (Firebase, gratuito)

1. Acesse https://console.firebase.google.com e crie um projeto (pode desativar o Google Analytics).
2. No menu, abra **Build > Realtime Database** e clique em **Criar banco de dados**. Escolha qualquer região e o modo **bloqueado**.
3. Na aba **Regras**, cole o texto abaixo e clique em **Publicar**:

```json
{
  "rules": {
    "picks": { ".read": true, ".write": true },
    "lock":  { ".read": true, ".write": true }
  }
}
```

4. Em **Configurações do projeto (engrenagem) > Geral > Seus aplicativos**, crie um app **Web** (ícone `</>`). Copie os valores `apiKey`, `authDomain`, `databaseURL` e `projectId`.
5. Abra o `script.js` e cole esses valores no bloco `FIREBASE_CONFIG`, no começo do arquivo.

## 2. Publicar no GitHub Pages

1. Crie um repositório no GitHub e envie os arquivos `index.html`, `style.css` e `script.js`.
2. Vá em **Settings > Pages**, escolha **Deploy from a branch**, branch `main`, pasta `/ (root)`, e salve.
3. Em alguns minutos o site fica em `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`. Envie esse link para os participantes.

## Observações

- Quem tiver o link pode girar a roleta. Para um evento de família isso costuma bastar.
- Para sortear de novo do zero, apague os nós `picks` e `lock` no Realtime Database (console do Firebase).
- Para trocar os pratos, edite a lista `DISHES` no começo do `script.js`.
