# Diseño: Sistema de Reportes v2 (Multi-origen + Completo + OnePager + Trazabilidad)

## 1. Flujo Principal

### 1.1 Pantalla Lista de Reportes
- **Entrada**: Tab "Informes" desde sidebar
- **NO hay opciones** de "Completo" o "OnePager" en el dropdown
- **Un único botón**: "+ Crear informe" → lleva directo a **PASO 1**

### 1.2 Pantalla de Creación (PASO 1 de 4 — Tipo de Informe)
**Título**: "¿Qué tipo de informe deseas crear?"  
**Subtítulo**: "Elige cómo presentar tu análisis."

**2 opciones** (radio buttons):

#### Opción A: Informe Completo (RECOMENDADO)
- **Descripción**: Análisis profundo en 15-30 páginas con todas las métricas
- **Icono**: 📄 Documento
- **Incluye**: 
  - Tabla de contenidos
  - Análisis por sección (cuenta, contenido, audience, etc)
  - Apéndices con trazabilidad
  - Recomendaciones detalladas

#### Opción B: OnePager Ejecutivo
- **Descripción**: Resumen visual de una página para decisiones rápidas
- **Icono**: 📋 Página
- **Incluye**:
  - KPIs principales
  - Top 3 posts + worst 3
  - Recomendación principal
  - Footer con links

**Botón**: "Continuar →"

---

## 2. Tipos de Informe

### 2.1 Informe Completo (RECOMENDADO)
- **Propósito**: Análisis detallado profesional para presentaciones largas
- **Audiencia**: Directivos, tomadores de decisión, análisis profundo
- **Formato**: Multi-página (Word-like, 15-30 págs)
- **Contenido**:
  - Portada con branding + período
  - Resumen ejecutivo (3-5 bullets clave)
  - Tabla de contenidos
  - 1. Salud de la cuenta (trend, indicadores, comparativa)
  - 2. Análisis de contenido (por formato, tema, hook)
  - 3. Métricas detalladas (reach, engagement, saves, shares, comparativas vs benchmark)
  - 4. Rendimiento por período (gráficos temporales)
  - 5. Posts destacados (top 10 + bottom 3)
  - 6. Audiencia (demographics, ubicación, género, edad, horarios top)
  - 7. Recomendaciones actionables (prioridad 1-3)
  - 8. Apéndice A/B/C (fuentes de datos, trazabilidad de enlaces, changelog)

### 2.2 OnePager Ejecutivo (NUEVO)
- **Propósito**: Resumen visual para decisiones rápidas
- **Audiencia**: Clientes, marcas, decisiones en minutos
- **Formato**: Una página, muy visual, diseño ejecutivo
- **Contenido**:
  - KPIs principales en cards (4-6 números: seguidores, alcance, engagement, tasa crecimiento)
  - Gráfico sparkline de tendencia (último mes)
  - Top 3 posts + top 3 worst performers (thumbnails + métricas)
  - Insights principales (3-4 bullets de impacto)
  - Recomendación #1 (la más urgente, destacada)
  - Firma de crédito + link a informe completo
  - Footer: fecha, período, links verificados, trazabilidad de enlaces (link a apéndice)

---

## 3. Flujo de Pasos (4 pasos totales)

### Paso 1: Selecciona tipo de informe
**Título**: "¿Qué tipo de informe deseas crear?"  
**Descripción**: "Elige cómo presentar tu análisis: completo y detallado o resumen ejecutivo en una página."

**2 opciones** (radio buttons):
1. **Informe Completo** (RECOMENDADO)
   - Descripción: Análisis profundo en 15-30 páginas con todas las métricas
   - Icono: Documento
   - Features: Tabla de contenidos, apéndices, recomendaciones detalladas

2. **OnePager Ejecutivo**
   - Descripción: Resumen visual de una página para decisiones rápidas
   - Icono: Página
   - Features: KPIs, top 3 posts, recomendación principal

**Botón**: "Continuar"

---

### Paso 2: Selecciona y configura origen(es) de datos
**Título**: "Selecciona el contenido a analizar"  
**Subtítulo**: "Puedes combinar publicaciones propias, enlaces externos y campañas pagas."

**Layout**: 
- **Izquierda** (Panel de fuentes):
  - "Fuentes seleccionadas (N)"
  - Lista de fuentes ya agregadas con ✓ y contador
  - "+ Añadir otra fuente"
  - **Resumen de selección**:
    - Total publicaciones
    - Cuentas
    - Redes sociales (iconos)
    - Período estimado
    - Nota: "Podrás ajustar en el siguiente paso"

- **Centro/Derecha** (Selección por fuente - Tabs):
  - **TAB: Mis publicaciones** (@username)
    - Filtro: Rango de fechas (dropdown "Últimos 90 días")
    - Search: "Buscar publicaciones..."
    - Grid con checkboxes, thumbnails, fecha, métricas
    - "Cargar más publicaciones"
  
  - **TAB: Enlace externo (Instagram/TikTok/YouTube/etc)**
    - Mostrar URLs ya pegadas
    - Métricas públicas por red
    - Badge "Pública"
    - "+ Agregar otro enlace"
  
  - **TAB: Campaña digital** (si aplica)
    - Mostrar campañas importadas
    - Período y métricas
    - "+ Importar otra campaña"

**Footer**:
- Contador: "X elementos seleccionados"
- Botones: "Atrás" y "Continuar"

---

### Paso 3: Ajusta periodo y filtros
**Título**: "Ajusta los detalles de tu análisis"

- Rango de fechas principal (date picker)
- Filtros por formato (Reels, Carrusel, Post, etc) - checkboxes
- Número máximo de posts a incluir
- Incluir/excluir (posts sin interacción, videos cortos, etc)

---

### Paso 4: Confirmación + Metadatos
**Título**: "Genera tu informe"

- Nombre del informe (auto-filled o editable)
- Cliente/Marca (dropdown o text)
- Período a mostrar (confirmación visual)
- Checkboxes opcionales:
  - ☑ Incluir recomendaciones de IA
  - ☑ Incluir análisis de audiencia
  - ☑ Incluir apéndice de trazabilidad

**Botón**: "Generar informe" (con loading state)

---

## 4. Modelo de Datos Mejorado (Trazabilidad de Enlaces)

### 4.1 Post Snapshot con Trazabilidad

```javascript
{
  id: "...",
  
  // Datos del post
  format: "Reels",
  caption: "...",
  timestamp: "2026-07-05T15:00:00Z",
  
  // Métricas con trazabilidad
  metrics: {
    reach: 3200,
    likes: 150,
    comments: 12,
    saved: 8,
    shares: 5,
    views: 6800,
    engagementRate: 5.2
  },
  
  // ⭐ TRAZABILIDAD DE ENLACES
  links: {
    permalink: {
      url: "https://www.instagram.com/p/ABC123/",
      lastFetched: "2026-07-06T10:30:00Z",
      status: "activo" // "activo" | "borrado" | "privado"
    },
    thumbnail: {
      url: "https://...",
      lastFetched: "2026-07-06T10:30:00Z"
    },
    caption_urls: [ // URLs mencionadas en la caption
      {
        text: "Linktr.ee/cuenta",
        url: "https://linktr.ee/cuenta",
        type: "external" // "external" | "internal_mention"
      }
    ]
  },
  
  // Fuente de datos
  source: {
    method: "instagram_graph_api", // "instagram_graph_api" | "manual_import"
    fetchedAt: "2026-07-06T10:30:00Z",
    lastUpdatedAt: "2026-07-06T10:30:00Z",
    dataVersion: "v21.0",
    confidence: 1.0 // 1.0 = directo de IG, 0.5 = manual verificado
  }
}
```

### 2.2 Post Externo con Trazabilidad

```javascript
{
  id: "ext-...",
  
  // Datos del post externo
  format: "reel",
  accountName: "marca_xyz",
  
  // Métricas públicas (solo lo que IG expone)
  metrics: {
    likes: 900,
    comments: 45,
    views: 20000
    // NO reach, NO saved (privados del owner)
  },
  
  // ⭐ TRAZABILIDAD CRÍTICA PARA EXTERNOS
  links: {
    sourceUrl: {
      url: "https://www.instagram.com/reel/ABC123/",
      lastChecked: "2026-07-06T10:30:00Z",
      status: "activo",
      verified: true // ¿fue verificado por un humano?
    }
  },
  
  // Cómo se obtuvo
  source: {
    method: "manual", // "manual" | "apify_scrape" | "user_screenshot"
    submittedBy: "user_id_...",
    submittedAt: "2026-07-05T14:00:00Z",
    verification: {
      verified: true,
      verifiedBy: "user_id_...", // quién verificó
      verifiedAt: "2026-07-05T14:05:00Z",
      notes: "Verificado contra IG el 5 jul"
    }
  },
  
  // Metadata
  addedManually: true,
  dataConfidence: 0.8 // manual = menor confianza que API
}
```

---

## 5. Estructura del Informe

### 5.1 Metadata del Informe

```javascript
{
  id: "rpt-...",
  type: "completo", // "completo" | "onepager"
  name: "Campaña Zapatos XYZ - Junio 2026",
  clientName: "Zapatos XYZ SAS",
  
  // Período cubierto
  dateRange: {
    from: "2026-06-01T00:00:00Z",
    to: "2026-06-30T23:59:59Z"
  },
  
  // Posts incluidos
  posts: [ /* snapshots con trazabilidad */ ],
  externalPosts: [ /* externos con trazabilidad */ ],
  
  // Generado a partir de qué datos
  dataSource: {
    fetchDate: "2026-07-05T10:00:00Z",
    fetchMethod: "instagram_graph_api_v21.0",
    totalPostsAnalyzed: 47,
    postsIncluded: 12,
    externalPostsIncluded: 2,
    confidence: 1.0
  },
  
  // Trazabilidad de actualizaciones
  history: [
    {
      action: "created",
      timestamp: "2026-07-05T10:30:00Z",
      details: "Informe original generado"
    },
    {
      action: "updated",
      timestamp: "2026-07-06T10:00:00Z",
      details: "Métricas refrescadas desde IG",
      changedFields: ["metrics", "links.lastFetched"]
    }
  ],
  
  // Cuándo se actualizó por última vez
  lastRefreshed: "2026-07-06T10:00:00Z",
  refreshSchedule: "manual", // "manual" | "daily" | "weekly"
  
  // Conclusiones y recomendaciones
  narrative: {
    summary: [ /* bullets */ ],
    conclusions: [ /* bullets */ ],
    recommendations: [ /* con prioridad */ ]
  },
  
  // Links compartibles
  shareToken: "...",
  links: {
    webViewer: "/r/{id}/{shareToken}",
    pdf: "/api/reports/{id}/pdf?token={shareToken}",
    onepager: "/api/reports/{id}/onepager?token={shareToken}"
  }
}
```

---

## 6. Trazabilidad: Apéndice en Reportes

Toda trazabilidad visible en el APÉNDICE (última página del informe):

### 6.1 En Informe Completo

**Apéndice A — Fuentes de Datos**
- Fecha de generación del informe: 5 de julio de 2026, 10:30 AM
- Período analizado: 1 jun — 30 jun 2026
- Método de extracción: Instagram Graph API v21.0
- Posts propios analizados: 47
  - Posts incluidos en el análisis: 12 (filtrados por período)
  - Posts externos incluidos: 2 (verificados manualmente)
- Última actualización de métricas: 6 de julio de 2026, 10:00 AM
- Links verificados: 6/6 activos ✓
- Confiabilidad de datos: 100% (directamente de Instagram)

**Apéndice B — Enlaces Externos**
```
Publicación 1: "Reel colaborativo XYZ"
  URL: https://www.instagram.com/p/ABC123/
  Verificada: 5 jul 2026, 14:05 UTC
  Verificada por: tu_usuario
  Estado: Activa ✓
  Método: Manual (captura de pantalla + validación)

Publicación 2: "Post de marca_xyz"
  URL: https://www.instagram.com/p/DEF456/
  Verificada: 5 jul 2026, 14:10 UTC
  Verificada por: tu_usuario
  Estado: Activa ✓
  Método: Manual (captura de pantalla + validación)
```

**Apéndice C — Changelog**
- 5 jul 10:30 → Informe original generado
- 6 jul 10:00 → Métricas refrescadas (3 posts actualizaron valores)

### 6.2 En OnePager

Footer discreto pero claro:
```
Generado: 5 jul 2026 | Período: 1-30 jun | Métodos: IG API (posts propios) + manual (externos)
7 enlaces verificados | Trazabilidad completa en informe detallado
```

---

## 7. Flujo de Actualización de Informes

### 7.1 Cómo un informe se **actualiza sin perder trazabilidad**

1. **Usuario hace refresh** en la pantalla del informe
2. Backend re-fetch **solo posts propios** desde IG Graph API (sin cambiar externos)
3. Se comparan métricas nuevas vs métricas guardadas
4. Se añade una entrada al `history`:
   ```javascript
   { action: "updated", timestamp: "...", changedFields: ["metrics.reach", "metrics.likes"] }
   ```
5. Se actualiza `lastRefreshed`
6. **Los externos NO se refrescan** (siguen siendo "verificados manualmente al X date")
7. Si el usuario quiere re-verificar un externo, lo hace manualmente (checkeo visual en IG)

### 7.2 Botones en la UI

```
[🔄 Actualizar informe] ← Refresca posts propios desde IG
[✎ Editar externos] ← Re-verificar o agregar más posts externos
[📊 Ver apéndice] ← Muestra trazabilidad completa
[🔗 Copiar link] ← Link público del informe
[📥 Descargar PDF] ← Descarga con apéndice incluido
```

---

## 8. Endpoints Nuevos / Modificados

```
GET /api/reports/{id}
  → Incluye trazabilidad completa en metadata

GET /api/reports/{id}/pdf
  → PDF con apéndice de trazabilidad (Appendix A, B, C)

GET /api/reports/{id}/onepager
  → OnePager visual (1 página)

POST /api/reports/{id}/refresh
  → Refresca métricas de posts propios
  → Devuelve changelog

POST /api/reports/{id}/verify-external/{extPostId}
  → Re-verifica un post externo (status check en IG)
  → Actualiza link.lastChecked

GET /api/share/{token}
  → Ahora devuelve qué tipo de informe es (completo vs onepager)
```

---

## 9. Diseño Visual de OnePager

```
╔════════════════════════════════════════════╗
║ 🏢 ZAPATOS XYZ SAS                         ║
║ Reporte de Rendimiento | Junio 2026       ║
╠════════════════════════════════════════════╣
║                                            ║
║  📊 MÉTRICAS PRINCIPALES                  ║
║  ┌─────────────┬─────────────┐            ║
║  │ Seguidores  │   31.5K     │            ║
║  │ Alcance prom│ 2,100 posts │            ║
║  │ ER promedio │    5.2%     │            ║
║  │ Crecimiento │   +12% mes  │            ║
║  └─────────────┴─────────────┘            ║
║                                            ║
║  📈 TENDENCIA (Último mes)                 ║
║  ▂▄▆█▇▆▄▂▃▅▆▇█▇▆▅▄▂▃▅▆ →                ║
║                                            ║
║  ⭐ TOP 3 POSTS                            ║
║  1. Reel "Colaboración" - 4,200 alcance   ║
║  2. Carrusel "Tips" - 2,100 alcance       ║
║  3. Reel "Behind" - 1,900 alcance         ║
║                                            ║
║  💡 INSIGHT PRINCIPAL                     ║
║  "Los Reels superan al carrusel en        ║
║   alcance 2:1. Prioriza video corto."     ║
║                                            ║
║  ✅ ACCIÓN TOP                            ║
║  Duplica el formato Reel en próx. mes     ║
║                                            ║
║  By Sebastián Bayer | 5 jul 2026          ║
║  📎 Ver análisis completo • 🔗 Descargar  ║
╚════════════════════════════════════════════╝
```

---

## 10. Próximos Pasos

**Semana 1:**
- [ ] Actualizar modelo de Post en `reports.js` (trazabilidad)
- [ ] Crear template OnePager en React
- [ ] Agregar apéndice A/B/C a template Completo

**Semana 2:**
- [ ] Endpoint `/refresh` para actualizar reportes
- [ ] Botón "Re-verificar externos" en la UI
- [ ] PDF con apéndice

**Semana 3:**
- [ ] UI de "Crear OnePager" (opción al lado de "Crear Completo")
- [ ] Trazabilidad visual en apéndice

---

## Notas de Diseño

- **Confianza de datos**: Posts propios = 100% (IG API). Externos = 60-80% (manual).
- **Auditoría**: Cualquiera que vea el informe puede ver exactamente de dónde vinieron los datos.
- **Actualización**: Los reportes son "snapshots" pero se pueden refrescar. La historia queda guardada.
- **Privacidad**: Los posts externos solo muestran métricas públicas. Respetamos lo que IG no expone (reach, saves).
