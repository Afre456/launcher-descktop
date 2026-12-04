@echo off
chcp 65001 >nul
title VORTEX - Build
cd /d "%~dp0"

:menu
cls
echo ==========================================
echo    VORTEX PC - Menu
echo ==========================================
echo.
echo  1 - Instalar e abrir o app (testar)
echo  2 - Gerar o instalador .exe (pasta dist)
echo  3 - Enviar para o GitHub (gera tudo la)
echo  4 - Fazer tudo: instalar, gerar .exe e enviar
echo  0 - Sair
echo.
set /p op=Escolha uma opcao e aperte Enter: 
if "%op%"=="1" goto testar
if "%op%"=="2" goto gerar
if "%op%"=="3" goto github
if "%op%"=="4" goto tudo
if "%op%"=="0" exit /b
goto menu

:checknode
where npm >nul 2>nul
if errorlevel 1 (
  echo.
  echo [ERRO] Node.js nao encontrado. Instale em https://nodejs.org e reinicie o PC.
  pause
  goto menu
)
exit /b 0

:instalar
call npm install
if errorlevel 1 (
  echo.
  echo [ERRO] Falha no npm install. Copie o texto acima e me envie.
  pause
  exit /b 1
)
exit /b 0

:testar
call :checknode
call :instalar || goto menu
call npm start
pause
goto menu

:gerar
call :checknode
call :instalar || goto menu
call npm run dist
if errorlevel 1 (
  echo.
  echo [ERRO] Falha ao gerar o instalador. Copie o texto acima e me envie.
  pause
  goto menu
)
echo.
echo Pronto! O instalador esta na pasta dist.
start "" "%~dp0dist"
pause
goto menu

:github
where git >nul 2>nul
if errorlevel 1 (
  echo.
  echo [ERRO] Git nao encontrado. Instale em https://git-scm.com e reinicie o PC.
  pause
  goto menu
)
echo.
echo Antes: crie um repositorio VAZIO em https://github.com/new
echo Depois copie o endereco dele, ex.: https://github.com/seunome/vortex.git
echo.
set /p repo=Cole o endereco do repositorio e aperte Enter: 
if "%repo%"=="" goto menu
if not exist ".git" git init
git add .
git commit -m "VORTEX PC"
git branch -M main
git remote remove origin >nul 2>nul
git remote add origin %repo%
git push -u origin main
if errorlevel 1 (
  echo.
  echo [ERRO] O envio falhou. Confira o endereco e faca login no GitHub quando pedir.
  pause
  goto menu
)
echo.
echo Enviado! No GitHub abra a aba Actions: o build roda sozinho.
echo Quando terminar, os instaladores aparecem na aba Releases.
pause
goto menu

:tudo
call :checknode
call :instalar || goto menu
call npm run dist
if errorlevel 1 (
  echo.
  echo [ERRO] Falha ao gerar o instalador.
  pause
  goto menu
)
echo.
echo Instalador gerado na pasta dist. Agora o envio para o GitHub.
goto github
