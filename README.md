# VORTEX — versão para PC

Port do launcher Android (`launcherandroidbk-apk-16`, alpha0.0.15) para Windows, macOS e Linux, em Electron.
A interface (HTML/CSS/JS, pasta `assets/`) é a mesma do app; o que mudou foi a ponte `Native`, antes em Kotlin
(`MainActivity.kt` / `Db.kt`), agora em Node (`src/`).

## Rodar
```
npm install
npm start
```
Gerar instaladores: `npm run dist` (Windows: instalador + portátil · macOS: dmg · Linux: AppImage + deb).
O workflow `.github/workflows/build.yml` faz isso nos três sistemas e publica no GitHub Releases.

## Como cada função do Android virou no PC
| Android | PC |
|---|---|
| Lista de apps instalados (PackageManager) | Atalhos do Menu Iniciar/Área de Trabalho (Windows), `/Applications` (macOS), arquivos `.desktop` (Linux) + jogos instalados da Steam |
| "Pacote" do app | Caminho do programa ou link (`steam://rungameid/220`) |
| Abrir app / emulador por Intent | Abre o programa; emulador recebe o jogo por argumentos |
| Emuladores (Eden/Yuzu, PPSSPP, NetherSX2, DuckStation) | Presets para Eden/Yuzu/Ryujinx, PPSSPP, PCSX2, DuckStation (detecta o emulador pelo nome; argumentos editáveis, `{rom}` = caminho do jogo) |
| Pasta de ROMs (SAF) | Seletor de pasta; lista até 2 níveis de subpastas |
| SQLite (`vortex.db`) | Mesmo esquema, via `better-sqlite3` |
| Busca de capas/fundos (SteamGridDB + IGDB) e download | Igual (imagens salvas em `userData/img`) |
| Requisições HTTPS (RetroAchievements, Xbox etc.) | Feitas pelo processo principal (sem CORS), somente https |
| Backup/restauração (criar/abrir documento) | Diálogos nativos de salvar/abrir |
| Botão Voltar | Esc, botão "voltar" do mouse, Alt+← ou B do controle |
| Gestos de toque | Roda do mouse/setas/arrastar; botão direito = editar; controle (D-pad/A/B) |

Extras de desktop: F11 alterna tela cheia; a janela lembra tamanho e posição.

## Dados
Ficam em `%APPDATA%/VORTEX` (Windows), `~/Library/Application Support/VORTEX` (macOS) ou `~/.config/VORTEX` (Linux).
Para levar sua biblioteca do celular, use Backup/Restaurar nas configurações (os caminhos de programas do Android
não existem no PC; reaponte cada jogo no editor).

## Diferenças e limitações
- Pacotes Android (`com.…`) não funcionam no PC: cada jogo precisa de um caminho/link novo.
- Os argumentos dos presets seguem a linha de comando atual de cada emulador; se uma versão mudar, edite em
  "Usar argumentos personalizados".
- Testado em Linux (Electron 37, xvfb): banco, lançamento de emulador com argumentos, listagem de ROMs, download/redimensionamento de imagem, roda do mouse, botão direito, Esc e empacotamento. Windows e macOS não foram executados aqui; os instaladores saem do workflow.
