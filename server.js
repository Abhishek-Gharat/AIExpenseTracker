import express from "express";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || "google/gemini-2.0-flash-001";
const OPENROUTER_API_URL =
  process.env.OPENROUTER_API_URL || "https://openrouter.ai/api/v1/chat/completions";
const AI_RETRY_COUNT = Math.max(1, Number(process.env.AI_RETRY_COUNT || 3));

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

  throw new Error("AI provider returned an invalid JSON response.");
};

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.get("/", (_req, res) => {
  res.status(200).send("Backend is running. Open http://localhost:5173 for the app UI.");
});

app.get("/api/extract-expense", (_req, res) => {
  res.status(405).json({
    error: "Use POST /api/extract-expense with JSON body: { \"text\": \"your expense sentence\" }"
  });
});

const wait = (ms) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const getErrorMessage = (payload, fallbackMessage) => {
  const message = payload?.error?.message || payload?.message;
  return typeof message === "string" && message.trim() ? message.trim() : fallbackMessage;
};

const getRetryableStatus = (status) => [408, 429, 500, 502, 503, 504].includes(status);

const extractAssistantContent = (payload) => {
  const content = payload?.choices?.[0]?.message?.content;

  if (typeof content === "string") {
    return content;
  }

  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (typeof part?.text === "string") return part.text;
        return "";
      })
      .join("")
      .trim();
  }

  throw new Error("OpenRouter returned an unexpected response format.");
};

const extractExpenseWithOpenRouter = async (text) => {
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

  let lastErrorMessage = "Unable to extract expense right now.";
  let lastStatusCode = 500;

  for (let attempt = 1; attempt <= AI_RETRY_COUNT; attempt += 1) {
    const response = await fetch(OPENROUTER_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: OPENROUTER_MODEL,
        temperature: 0.1,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: "You extract structured expense objects and respond with strict JSON only."
          },
          {
            role: "user",
            content: prompt
          }
        ]
      })
    });

    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      lastStatusCode = response.status;
      lastErrorMessage = getErrorMessage(
        payload,
        `OpenRouter request failed with status ${response.status}.`
      );

      if (getRetryableStatus(response.status) && attempt < AI_RETRY_COUNT) {
        await wait(600 * 2 ** (attempt - 1));
        continue;
      }

      break;
    }

    const rawContent = extractAssistantContent(payload);
    const parsed = parseJsonFromText(rawContent);
    return normalizeExpense(parsed);
  }

  if (lastStatusCode === 401 || lastStatusCode === 403) {
    const authError = new Error("Invalid OPENROUTER_API_KEY. Update .env and restart the server.");
    authError.statusCode = 401;
    throw authError;
  }

  if (lastStatusCode === 408 || lastStatusCode === 429 || lastStatusCode >= 500) {
    const busyError = new Error(
      "AI provider is temporarily busy. Please wait a few seconds and try again."
    );
    busyError.statusCode = 503;
    throw busyError;
  }

  const genericError = new Error(lastErrorMessage);
  genericError.statusCode = 500;
  throw genericError;
};

app.post("/api/extract-expense", async (req, res) => {
  const { text } = req.body ?? {};

  if (!text || typeof text !== "string" || !text.trim()) {
    return res.status(400).json({ error: "Please provide expense text to extract." });
  }

  if (!process.env.OPENROUTER_API_KEY) {
    return res.status(500).json({
      error: "Missing OPENROUTER_API_KEY. Add it in your .env file before using AI extraction."
    });
  }

  try {
    const expense = await extractExpenseWithOpenRouter(text);

    return res.json({ expense });
  } catch (error) {
    const statusCode = Number(error?.statusCode) || 500;
    const message = error instanceof Error ? error.message : "Unexpected extraction error.";
    return res.status(statusCode).json({ error: message });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
