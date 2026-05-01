# AI Expense Tracker (React + Vite + Gemini)

This project recreates an AI-powered Expense Tracker with:

- Gemini AI extraction of expense details
- Voice input using the Web Speech API
- A UI that displays extracted expense data and a running expense list

## Tech Stack

- React + Vite
- Express server for Gemini API calls
- `@google/genai` SDK
- Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`)

## 1) Get Gemini API Key

1. Open Google AI Studio.
2. Generate an API key.
3. Create a `.env` file in the project root from `.env.example`:

```bash
copy .env.example .env
```

4. Set your key:

```env
GEMINI_API_KEY=your_real_key_here
GEMINI_MODEL=gemini-2.5-flash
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
4. Backend calls Gemini and returns structured JSON:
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

