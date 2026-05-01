import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

app.use(cors());
app.use(express.json());

const normalizeExpense = (rawExpense = {}) => {
  const amount = Number(rawExpense.amount);
  const safeAmount = Number.isFinite(amount) ? amount : 0;

  return {
    title: String(rawExpense.title || "Untitled expense").trim(),
    amount: safeAmount,
    category: String(rawExpense.category || "Other").trim(),
    date: String(rawExpense.date || new Date().toISOString().slice(0, 10)).trim(),
    paymentMethod: String(rawExpense.paymentMethod || "Not specified").trim(),
    notes: String(rawExpense.notes || "").trim()
  };
};

const parseJsonFromText = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (match) {
      return JSON.parse(match[0]);
    }
  }

  throw new Error("Gemini returned an invalid JSON response.");
};

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.post("/api/extract-expense", async (req, res) => {
  const { text } = req.body ?? {};

  if (!text || typeof text !== "string" || !text.trim()) {
    return res.status(400).json({ error: "Please provide expense text to extract." });
  }

  if (!process.env.GEMINI_API_KEY) {
    return res.status(500).json({
      error: "Missing GEMINI_API_KEY. Add it in your .env file before using AI extraction."
    });
  }

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

    const prompt = `
Extract a single expense object from this sentence:
"${text.trim()}"

Return ONLY valid JSON with this shape:
{
  "title": "string",
  "amount": number,
  "category": "string",
  "date": "YYYY-MM-DD",
  "paymentMethod": "string",
  "notes": "string"
}

Rules:
- Amount must be numeric without currency symbol.
- Use today's date if no date is mentioned.
- Keep notes short.
`;

    const response = await ai.models.generateContent({
      model: MODEL,
      contents: prompt,
      config: {
        temperature: 0.1,
        responseMimeType: "application/json"
      }
    });

    const responseText = response.text ?? "";
    const parsed = parseJsonFromText(responseText);
    const expense = normalizeExpense(parsed);

    return res.json({ expense });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected extraction error.";
    return res.status(500).json({ error: message });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

