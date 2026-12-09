# Leopardinho na Floresta

Jogo infantil de plataforma. Abra no celular e toque em **📲 Instalar no celular** (Android) ou use **Compartilhar → Adicionar à Tela de Início** (iPhone).

## Verificação automática

A cada push na `main` (e em cada PR), o GitHub roda `testes/verifica.js`: abre o jogo num navegador escondido, joga as 6 fases e os outros modos por alguns segundos e avisa se aparecer erro, imagem faltando ou tela vazia. As fotos de cada fase ficam nos artefatos da execução, na aba **Actions**.

Para rodar no computador: `npm install`, `npx playwright install chromium` e `npm run verifica`.
