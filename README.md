# DataLens AI — Data Quality & Anomaly Detection Studio

DataLens AI is a local-first full-stack data profiling application. Upload a CSV and get a quality score, column-level profiling, missing-value and duplicate detection, Isolation Forest anomaly flags, practical cleanup recommendations, and a downloadable cleaned CSV.

## Features
- CSV upload (up to 10 MB / 100,000 rows)
- Data quality score based on missingness, duplicates, and detected anomalies
- Column profiling: data type, unique values, missing values, numeric statistics
- Machine-learning anomaly detection with scikit-learn Isolation Forest
- AI-style actionable recommendations (generated from the analysis results)
- Cleaned CSV export (duplicate rows removed; missing numeric values filled with median; categorical values filled with mode)
- Sample dataset to test immediately
- Responsive dark dashboard

> Note: anomaly detection is unsupervised ML, not a generative-AI chatbot. The quality score is a heuristic indicator, not a formal certification.

## Requirements
- Python 3.10–3.12 recommended
- Node.js 20+ and npm

## Run on Windows (PowerShell)

### 1. Start the backend
Open PowerShell in the project folder:

```powershell
cd backend
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

If `py -3.11` is not installed, use `py -m venv .venv` with a compatible Python version.

Backend health check: http://127.0.0.1:8000/api/health  
API docs: http://127.0.0.1:8000/docs

### 2. Start the frontend
Open a second PowerShell window:

```powershell
cd path\to\DataLens-AI\frontend
npm install
npm run dev
```

Open the local URL printed by Vite (usually http://localhost:5173).

## Try it
Click **Try sample data** to run the included sample dataset, or upload your own `.csv` file. After analysis, inspect the field explorer and download `datalens_cleaned.csv`.

## Project structure

```text
DataLens-AI/
├── backend/
│   ├── main.py
│   └── requirements.txt
├── frontend/
│   ├── index.html
│   ├── package.json
│   └── src/
│       ├── App.jsx
│       ├── main.jsx
│       └── style.css
└── README.md
```

## API
- `GET /api/health` — backend status
- `GET /api/sample` — sample dataset
- `POST /api/analyze` — analyze uploaded CSV
- `GET /api/download-cleaned` — download cleaned dataset from the latest analysis

## Limitations
- Latest analysis is held in backend memory; restarting the backend clears it.
- This demo is intended for local use and does not include authentication or multi-user storage.
- Cleaning uses straightforward median/mode imputation. Review the output before using it in consequential workflows.
