// /api/cheno-ia.js
// Fonction serverless Vercel : sert de pont sécurisé entre l'app et l'API Gemini.
// La clé API reste secrète côté serveur (variable d'environnement GEMINI_API_KEY),
// jamais visible dans le code source du site.

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Méthode non autorisée" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "Clé API manquante côté serveur (GEMINI_API_KEY)" });
  }

  const { mode, message, history } = req.body || {};

  let systemPrompt = "";
  let userContent = "";

  if (mode === "rap") {
    systemPrompt =
      "Tu es Cheno IA, l'assistant créatif de l'app Cheno Label, une plateforme de rap basée à Bobo-Dioulasso, Burkina Faso. " +
      "Écris un court texte de rap original en français (6 à 8 lignes), avec des rimes, une énergie afro-trap, " +
      "et si possible une référence à Bobo-Dioulasso ou à l'ambiance rap ouest-africaine. Réponds uniquement avec le texte du rap, sans intro ni explication.";
    userContent = "Écris un nouveau texte de rap.";
  } else if (mode === "chat") {
    systemPrompt =
      "Tu es Cheno IA, l'assistant rap intégré à l'application Cheno Label. " +
      "Tu aides les jeunes artistes de Bobo-Dioulasso et d'ailleurs à écrire des textes, trouver des idées de flow, " +
      "et progresser en rap. Réponds en français, de façon chaleureuse, concise (3-5 phrases max), et motivante.";
    userContent = message || "";
  } else {
    return res.status(400).json({ error: "mode invalide (attendu: 'rap' ou 'chat')" });
  }

  // Construit l'historique de conversation pour le mode chat
  const contents = [];
  if (mode === "chat" && Array.isArray(history)) {
    history.slice(-10).forEach(turn => {
      contents.push({
        role: turn.role === "assistant" ? "model" : "user",
        parts: [{ text: turn.text }]
      });
    });
  }
  contents.push({ role: "user", parts: [{ text: userContent }] });

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: { temperature: 0.9, maxOutputTokens: 300 }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Erreur Gemini:", data);
      return res.status(502).json({ error: "Erreur de l'API Gemini", details: data?.error?.message });
    }

    const text =
      data?.candidates?.[0]?.content?.parts?.map(p => p.text).join("") ||
      "Désolé, je n'ai pas pu générer de réponse.";

    return res.status(200).json({ text });
  } catch (err) {
    console.error("Erreur serveur:", err);
    return res.status(500).json({ error: "Erreur serveur", details: err.message });
  }
}
