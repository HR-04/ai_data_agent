# AI Data Agent Platform

## Project Overview
This project is a full-stack conversational data analytics platform for Excel files. It enables users to upload Excel sheets, analyze data quality, generate comprehensive reports, and visualize data using multiple chart types. The platform integrates AI-powered analysis and supports interactive exploration of uploaded datasets.

## Tech Stack
- **Frontend:** React 18, Material-UI, Chart.js
- **Backend:** Python Flask, SQLAlchemy, Ollama AI integration
- **Database:** SQLite (default, configurable)
- **AI Model:** Ollama gpt-oss:120b

## Features
- Upload Excel files and preview sheets
- Automated data quality analysis and reporting
- Visualization selector with 10+ chart types (Bar, Line, Pie, Scatter, Area, Donut, Horizontal Bar, Stacked Bar, Multi-Line, Bubble)
- Professional, modern UI with Material-UI components
- Conversational interface powered by Ollama AI

## Setup Instructions

### Backend Setup
1. Ensure Python 3.10+ is installed
2. Navigate to the backend directory:
   ```sh
   cd backend
   ```
3. Create and activate a virtual environment:
   ```sh
   python -m venv .venv
   .venv\Scripts\activate  # On Windows
   ```
4. Install dependencies:
   ```sh
   pip install -r requirements.txt
   ```
5. Start the backend server:
   ```sh
   python run.py
   ```
   The backend runs on `http://localhost:5000` by default

### Frontend Setup
1. Ensure Node.js (v16+) and npm are installed
2. Navigate to the frontend directory:
   ```sh
   cd frontend
   ```
3. Install dependencies:
   ```sh
   npm install
   ```
4. Start the frontend development server:
   ```sh
   npm start
   ```
   The frontend runs on `http://localhost:3000` by default

### Connecting Frontend and Backend
- The frontend is pre-configured to connect to the backend at `http://localhost:5000/api`
- Ensure both servers are running before accessing the application in your browser
- API endpoints are defined in `frontend/src/services/api.js`

## Configuration
- Ollama AI model and API key are configured in backend environment variables or `app/services/ai_service.py`
- Database settings can be adjusted in `backend/app/models.py` and `backend/app/config.py`

## Usage
1. Start both backend and frontend servers
2. Open the frontend in your browser at `http://localhost:3000`
3. Upload an Excel file and interact with the conversational analytics interface
4. Generate analysis reports and visualize data using the chart selector

## Project Structure
```
ai_data_agent/
├── backend/           # Flask API, AI integration, database models
├── frontend/          # React UI, Material-UI components, chart rendering
├── .github/           # Project instructions and workflow
├── uploads/           # Uploaded Excel files
└── README.md
```

