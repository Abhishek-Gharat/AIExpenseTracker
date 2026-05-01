import { useEffect, useMemo, useRef, useState } from "react";

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2
});

function App() {
  const [inputText, setInputText] = useState("");
  const [isExtracting, setIsExtracting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [latestExpense, setLatestExpense] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const recognitionRef = useRef(null);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setSpeechSupported(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
      setErrorMessage("");
    };

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim() ?? "";
      if (!transcript) return;

      setInputText((previous) => (previous ? `${previous} ${transcript}` : transcript));
    };

    recognition.onerror = (event) => {
      if (event.error === "not-allowed") {
        setErrorMessage("Microphone permission denied. Please allow mic access and retry.");
      } else {
        setErrorMessage(`Voice input error: ${event.error}`);
      }
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;

    return () => {
      recognition.stop();
      recognitionRef.current = null;
    };
  }, []);

  const totalAmount = useMemo(
    () => expenses.reduce((sum, item) => sum + Number(item.amount || 0), 0),
    [expenses]
  );

  const handleExtractExpense = async () => {
    if (!inputText.trim()) {
      setErrorMessage("Enter or speak expense text first.");
      return;
    }

    setIsExtracting(true);
    setErrorMessage("");

    try {
      const response = await fetch("/api/extract-expense", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ text: inputText })
      });

      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.error || "Unable to extract expense right now.");
      }

      const extracted = payload.expense;
      setLatestExpense(extracted);
      setExpenses((current) => [{ ...extracted, id: crypto.randomUUID() }, ...current]);
      setInputText("");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unexpected extraction failure.");
    } finally {
      setIsExtracting(false);
    }
  };

  const handleVoiceToggle = () => {
    if (!recognitionRef.current) {
      setErrorMessage("Speech recognition is not supported in this browser.");
      return;
    }

    setErrorMessage("");

    if (isListening) {
      recognitionRef.current.stop();
    } else {
      recognitionRef.current.start();
    }
  };

  return (
    <main className="app-shell">
      <section className="app-card">
        <h1>AI Expense Tracker</h1>
        <p className="subtitle">Write or speak your expense and let Gemini extract structured details.</p>

        <label htmlFor="expense-text" className="label">
          Expense Text
        </label>
        <textarea
          id="expense-text"
          value={inputText}
          onChange={(event) => setInputText(event.target.value)}
          placeholder='Example: "I spent 450 rupees on groceries at Big Bazaar today by UPI."'
          rows={4}
        />

        <div className="action-row">
          <button type="button" onClick={handleExtractExpense} disabled={isExtracting}>
            {isExtracting ? "Extracting..." : "Extract with Gemini"}
          </button>

          <button
            type="button"
            className={`secondary ${isListening ? "listening" : ""}`}
            onClick={handleVoiceToggle}
            disabled={!speechSupported}
          >
            {isListening ? "Stop Listening" : "Start Voice Input"}
          </button>
        </div>

        {!speechSupported && (
          <p className="hint">Speech input is unavailable in this browser. Try Chrome or Edge.</p>
        )}

        {errorMessage && <p className="error">{errorMessage}</p>}
      </section>

      <section className="result-grid">
        <article className="panel">
          <h2>Latest Extracted Expense</h2>
          {latestExpense ? (
            <div className="details">
              <p>
                <strong>Title:</strong> {latestExpense.title}
              </p>
              <p>
                <strong>Amount:</strong> {currencyFormatter.format(latestExpense.amount)}
              </p>
              <p>
                <strong>Category:</strong> {latestExpense.category}
              </p>
              <p>
                <strong>Date:</strong> {latestExpense.date}
              </p>
              <p>
                <strong>Payment:</strong> {latestExpense.paymentMethod}
              </p>
              <p>
                <strong>Notes:</strong> {latestExpense.notes || "None"}
              </p>
            </div>
          ) : (
            <p className="placeholder">Extracted expense details will appear here.</p>
          )}
        </article>

        <article className="panel">
          <div className="panel-heading">
            <h2>Expense Entries</h2>
            <p className="total">{currencyFormatter.format(totalAmount)}</p>
          </div>

          {expenses.length === 0 ? (
            <p className="placeholder">No expenses added yet.</p>
          ) : (
            <ul className="expense-list">
              {expenses.map((expense) => (
                <li key={expense.id}>
                  <div>
                    <p className="item-title">{expense.title}</p>
                    <p className="item-meta">
                      {expense.category} • {expense.date} • {expense.paymentMethod}
                    </p>
                  </div>
                  <p className="item-amount">{currencyFormatter.format(expense.amount)}</p>
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>
    </main>
  );
}

export default App;

