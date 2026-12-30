# ShopSmart AI

ShopSmart AI is a responsive, AI-powered e-commerce demo built with HTML, CSS, vanilla JavaScript, FastAPI, and Google's official `google-genai` Python SDK. Product data comes from `backend/products.json`.

## Features

- Responsive catalogue, search, and category filtering
- Product cards with images, prices, ratings, categories, and availability
- Persistent-in-session shopping cart with quantity controls and totals
- Floating catalogue-grounded AI shopping assistant
- Natural-language recommendations, comparisons, budget searches, and product information
- Backend input validation, 500-character message limit, 300-token Gemini response limit, and in-memory IP rate limiting
- Friendly frontend handling for loading, API, timeout, and rate-limit errors

## Technology stack

- Frontend: HTML5, CSS3, vanilla JavaScript
- Backend: Python, FastAPI, Uvicorn
- AI: Google Gemini through the official `google-genai` SDK
- Configuration: `python-dotenv`
- Data: JSON

## Folder structure

```text
ShopSmart AI/
|-- backend/
|   |-- .env
|   |-- .env.example
|   |-- ai_service.py
|   |-- config.py
|   |-- main.py
|   |-- product_service.py
|   |-- products.json
|   `-- requirements.txt
|-- frontend/
|   |-- index.html
|   |-- script.js
|   `-- style.css
|-- .gitignore
`-- README.md
```

## Windows PowerShell installation

Open the project in VS Code, then run:

```powershell
cd D:\ai-model
py -m venv .venv
.\.venv\Scripts\Activate.ps1
py -m pip install --upgrade pip
py -m pip install -r .\backend\requirements.txt
```

If PowerShell blocks activation, run `Set-ExecutionPolicy -Scope Process Bypass`, then activate again.

## Environment configuration

Copy the example and add a real Gemini API key:

```powershell
Copy-Item .\backend\.env.example .\backend\.env
notepad .\backend\.env
```

Configure:

```dotenv
GEMINI_API_KEY=your_actual_api_key
GEMINI_MODEL=gemini-3.5-flash
MAX_OUTPUT_TOKENS=300
RATE_LIMIT=10
RATE_WINDOW=60
```

Get a key from [Google AI Studio](https://aistudio.google.com/apikey). The key is loaded only in the backend and must never be placed in frontend JavaScript.

The project uses the configured identifier `gemini-3.5-flash`. This model can experience temporary high-demand responses; the backend retries once.

## Run the backend

From the backend directory:

```powershell
cd D:\ai-model\backend
uvicorn main:app --reload
```

If VS Code's terminal opens in `D:\ai-model`, use the package-style command instead:

```powershell
cd D:\ai-model
uvicorn backend.main:app --reload
```

API URL: `http://127.0.0.1:8000`

Interactive API documentation: `http://127.0.0.1:8000/docs`

## Open the frontend

Open `frontend/index.html` in VS Code and use **Live Server**, or run:

```powershell
cd D:\ai-model\frontend
py -m http.server 5500
```

Then visit `http://127.0.0.1:5500`. The frontend fetches the backend at `http://127.0.0.1:8000`.

## API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Backend health status |
| GET | `/api/products` | All catalogue products |
| GET | `/api/products/{product_id}` | One product |
| GET | `/api/categories` | Available categories |
| POST | `/api/chat` | Catalogue-grounded AI chat |

Example chat request:

```json
{"message":"Suggest a laptop under 50000"}
```

Example chat response:

```json
{"response":"Here are suitable options from the catalogue..."}
```

## Production limitation

The included IP rate limiter uses process memory. It is suitable for development and a single-worker deployment, but it is not shared across workers or server instances. Use a Redis-backed limiter or API gateway in production.

## Troubleshooting

- **Missing API key:** Add a real key to `backend/.env`.
- **Model unavailable:** Verify `gemini-3.1-flash` is available for your API account. The project never substitutes another model.
- **Products do not load:** Confirm Uvicorn is running and CORS is enabled.
- **Chat shows unavailable:** Confirm the backend and API key are valid, then check Gemini API access.
- **Port already in use:** Stop the existing process or run `uvicorn main:app --reload --port 8001` and update `API_URL` in `frontend/script.js`.
- **403/429 from Gemini:** Check account/API restrictions or wait for quota/rate limits.
