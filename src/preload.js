'use strict';
// Ponte "Native": mesma API que o app Android expunha via @JavascriptInterface.
// Métodos síncronos usam sendSync (o JS da interface espera retorno imediato);
// métodos assíncronos devolvem o resultado chamando window.onXxx(...) pelo processo principal.
const { contextBridge, ipcRenderer } = require('electron');

const sync = (name) => (...args) => ipcRenderer.sendSync('native:sync', name, args);
const send = (name) => (...args) => { ipcRenderer.send('native:async', name, args); };

const api = {};
['apps', 'launch', 'launchEmu', 'exists', 'dbQuery', 'dbExec', 'dbBatch', 'dbInfo',
 'openUrl', 'dirName', 'folderName', 'listRoms', 'storageInfo', 'clearImages',
 'installedPkgs', 'version', 'appCount', 'pcGet', 'pcSet', 'pcAct', 'browse', 'dirGet', 'dirSet', 'dirClear', 'gameDirs', 'gameDirAdd', 'gameDirDel'].forEach((n) => { api[n] = sync(n); });
['request', 'saveFile', 'openFile', 'pickDir', 'pickFolder', 'pickRom',
 'cover', 'search', 'pickImage', 'nativePick'].forEach((n) => { api[n] = send(n); });
api.platform = process.platform;

contextBridge.exposeInMainWorld('Native', api);
