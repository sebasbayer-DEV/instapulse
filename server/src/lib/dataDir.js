// ============================================================
//  Raíz única de todo lo que la app persiste en disco.
//
//  En LOCAL: server/.cache (ignorado por git) — el comportamiento de
//  siempre, no hay que configurar nada.
//
//  En PRODUCCIÓN (Railway): el filesystem del contenedor es EFÍMERO —
//  cada redeploy lo borra. Por eso se apunta DATA_DIR a un Volume
//  montado (p.ej. DATA_DIR=/data) para que reportes, cobros, branding,
//  cache y la config de email sobrevivan los redeploys.
//
//  Todos los módulos que escriben a disco (accountStore, shareIndex,
//  emailConfig, cache vía jsonStore) cuelgan de acá.
// ============================================================

import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(__dirname, "../../.cache");
