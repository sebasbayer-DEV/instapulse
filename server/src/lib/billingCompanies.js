// ============================================================
//  Empresas en "Me cobran": clientes que envían sus cuentas
//  de cobro. Cada empresa tiene su nombre, NIT, logo y un
//  link único para que sus empleados/representantes creen
//  y envíen cuentas.
// ============================================================

import fs from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { loadJson, saveJson } from "./jsonStore.js";
import { accountCacheDir } from "./accountStore.js";
import { newShareToken, registerShare, resolveShare } from "./shareIndex.js";

const FILE = "billing-companies.json";
const DIR = "company-logos";

export function getCompanies(igUserId) {
  return loadJson(igUserId, FILE, []);
}

export function getCompany(igUserId, id) {
  return getCompanies(igUserId).find((c) => c.id === id) || null;
}

export function getCompanyByToken(igUserId, token) {
  return getCompanies(igUserId).find((c) => c.token === token) || null;
}

export function getCompanyById(igUserId, id) {
  return getCompanies(igUserId).find((c) => c.id === id) || null;
}

export function createCompany(igUserId, { name, nit, logoDataUrl }) {
  if (!name?.trim()) throw new Error("El nombre es requerido.");

  const id = randomUUID();
  const token = newShareToken();
  
  // Registrar el token compartido para acceso público al link
  registerShare(token, { type: "billing-send", igUserId, companyId: id });

  let logoPath = null;
  if (logoDataUrl) {
    const m = /^data:([^;,]+);base64,(.+)$/s.exec(String(logoDataUrl));
    if (!m) throw new Error("Logo inválido.");
    const [, mime, b64] = m;
    const buffer = Buffer.from(b64, "base64");
    if (buffer.length > 2 * 1024 * 1024) throw new Error("Logo debe ser menor a 2MB.");
    
    logoPath = path.join(accountCacheDir(igUserId, DIR), `${id}.${mime === "image/png" ? "png" : "jpg"}`);
    fs.writeFileSync(logoPath, buffer);
  }

  const company = {
    id,
    name: name.trim(),
    nit: (nit || "").trim(),
    logoDataUrl: logoDataUrl || null,
    token,
    createdAt: new Date().toISOString(),
  };

  const companies = getCompanies(igUserId);
  companies.push(company);
  saveJson(igUserId, FILE, companies);

  return company;
}

export function updateCompany(igUserId, id, patch) {
  const companies = getCompanies(igUserId);
  const idx = companies.findIndex((c) => c.id === id);
  if (idx === -1) throw new Error("Empresa no encontrada.");

  const c = companies[idx];
  if (patch.name !== undefined) c.name = patch.name.trim() || c.name;
  if (patch.nit !== undefined) c.nit = (patch.nit || "").trim();
  if (patch.logoDataUrl !== undefined) {
    if (patch.logoDataUrl) {
      const m = /^data:([^;,]+);base64,(.+)$/s.exec(String(patch.logoDataUrl));
      if (!m) throw new Error("Logo inválido.");
      const [, mime, b64] = m;
      const buffer = Buffer.from(b64, "base64");
      if (buffer.length > 2 * 1024 * 1024) throw new Error("Logo debe ser menor a 2MB.");
      
      const logoPath = path.join(accountCacheDir(igUserId, DIR), `${id}.${mime === "image/png" ? "png" : "jpg"}`);
      fs.writeFileSync(logoPath, buffer);
    }
    c.logoDataUrl = patch.logoDataUrl;
  }

  saveJson(igUserId, FILE, companies);
  return companies[idx];
}

export function deleteCompany(igUserId, id) {
  const companies = getCompanies(igUserId);
  const idx = companies.findIndex((c) => c.id === id);
  if (idx === -1) throw new Error("Empresa no encontrada.");

  const c = companies[idx];
  try {
    const logoPath = path.join(accountCacheDir(igUserId, DIR), `${id}.png`);
    if (fs.existsSync(logoPath)) fs.unlinkSync(logoPath);
  } catch {
    // Ignorar error si el logo no existe
  }

  companies.splice(idx, 1);
  saveJson(igUserId, FILE, companies);
  return companies;
}
