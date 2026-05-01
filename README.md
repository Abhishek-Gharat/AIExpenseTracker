# AI Expense Tracker (React + Vite + OpenRouter)

This project recreates an AI-powered Expense Tracker with:

- AI extraction of expense details using OpenRouter
- Voice input using the Web Speech API
- A UI that displays extracted expense data and a running expense list

## Tech Stack

- React + Vite
- Express server for OpenRouter API calls
- Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`)

## 1) Get OpenRouter API Key

1. Open OpenRouter dashboard.
2. Generate an API key.
3. Create a `.env` file in the project root from `.env.example`:

```bash
copy .env.example .env
```

4. Set your key:

```env
OPENROUTER_API_KEY=your_real_key_here
OPENROUTER_MODEL=google/gemini-2.0-flash-001
OPENROUTER_API_URL=https://openrouter.ai/api/v1/chat/completions
AI_RETRY_COUNT=3
PORT=5000
```

## 2) Install Dependencies

```bash
npm install
```

## 3) Run the Project

```bash
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000`

## 4) How It Works

1. Enter or speak expense text.
2. Click **Extract with Gemini**.
3. The frontend sends text to `/api/extract-expense`.
4. Backend calls OpenRouter and returns structured JSON:
   - `title`
   - `amount`
   - `category`
   - `date`
   - `paymentMethod`
   - `notes`
5. UI displays the extracted details and adds them to the list.

## Voice Input Notes

- Works in browsers that support Web Speech API (typically Chrome/Edge).
- If mic permission is denied, the app will show an error message.
