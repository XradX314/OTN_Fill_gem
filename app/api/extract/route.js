const FIELDS = {
  Parado: [
    "OT N°", "Tomada por", "Fecha ingreso", "Nombre", "Edad", "Altura",
    "Peso", "Obra Social", "Institución", "Prueba ortopedia", "Patología",
    "Hombros", "Axilas", "Contorno de pecho", "Contorno de cadera",
    "Modelo", "Color", "Material", "Refuerzo", "Observaciones",
  ],
  Sentado: [
    "OT N°", "Tomada por", "Fecha ingreso", "Nombre", "Edad", "Altura",
    "Peso", "Obra Social", "Institución", "Patología", "Contorno de cadera",
    "Modelo", "Color", "Material", "Observaciones",
  ],
};

function buildPrompt(sheet) {
  const fl = FIELDS[sheet].map((f) => `- "${f}"`).join("\n");
  return `Sos un asistente de digitalización de órdenes de trabajo médicas ortopédicas de la empresa Tecniprax Argentina.

Analizá esta imagen de un formulario de toma de medidas (tipo: ${sheet === "Parado" ? "Bipedestador/Parado/Prono-Supino" : "Silla de ruedas/Sentado"}) y extraé exactamente los siguientes campos. Si un campo no está visible o es ilegible, devolvé null.

Campos:
${fl}

REGLAS:
- Medidas numéricas (cm, kg, años): solo el número, sin unidad.
- Fechas: formato DD/MM/AAAA.
- Nombres: en mayúsculas tal como aparecen.
- Observaciones: transcribí el texto completo.
- Respondé ÚNICAMENTE con JSON válido, sin texto extra, sin markdown, sin backticks.`;
}

export async function POST(request) {
  try {
    const { imageBase64, mediaType, sheet } = await request.json();

    if (!imageBase64 || !sheet) {
      return Response.json({ error: "Faltan parámetros" }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return Response.json({ error: "GEMINI_API_KEY no configurada" }, { status: 500 });
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`;

    const body = {
      contents: [
        {
          parts: [
            {
              inline_data: {
                mime_type: mediaType || "image/jpeg",
                data: imageBase64,
              },
            },
            { text: buildPrompt(sheet) },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 1024,
      },
    };

    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!resp.ok) {
      const e = await resp.json().catch(() => ({}));
      throw new Error(e.error?.message || `Gemini HTTP ${resp.status}`);
    }

    const data = await resp.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const clean = text.replace(/```json|```/g, "").trim();

    let parsed;
    try {
      parsed = JSON.parse(clean);
    } catch {
      return Response.json(
        { error: `No se pudo parsear la respuesta: ${clean.slice(0, 200)}` },
        { status: 500 }
      );
    }

    return Response.json({ data: parsed });
  } catch (err) {
    console.error(err);
    return Response.json({ error: err.message }, { status: 500 });
  }
}
