# AutoOT — Tecniprax

OCR inteligente de órdenes de trabajo. Subís la foto del formulario manuscrito y descargás el Excel completado.  
Usa **Gemini 2.0 Flash** de Google — gratis hasta 1500 requests/día.

## Conseguir la API key (gratis, 2 minutos)

1. Entrá a **aistudio.google.com** con tu cuenta de Google
2. Click en "Get API key" → "Create API key"
3. Copiá la key (empieza con `AIzaSy...`)

## Deploy en Vercel

### 1. Subir a GitHub
- Creá un repo nuevo en github.com (puede ser privado)
- Subí todos estos archivos

### 2. Importar en Vercel
- vercel.com → "Add New Project" → seleccioná el repo
- Vercel detecta Next.js automáticamente

### 3. Agregar la API key
En Vercel, antes de deployar:
- Settings → **Environment Variables**
- Name: `GEMINI_API_KEY`
- Value: tu key de Google AI Studio
- Click en Deploy

### 4. Listo
URL del tipo `autoot-tecniprax.vercel.app` para compartir con el equipo.

## Uso local

```bash
npm install
cp .env.local.example .env.local
# Editá .env.local y pegá tu GEMINI_API_KEY
npm run dev
# Abre http://localhost:3000
```

## Cómo usar

1. Subís la foto del formulario (JPG/PNG)
2. Subís el template Excel (opcional, para mantener formato)
3. Seleccionás Parado o Sentado
4. Procesás — Gemini lee la imagen y extrae los datos
5. Revisás y editás los valores
6. Descargás el Excel: `OT_001415_SCAVUZZO_JUAN_PABLO.xlsx`
