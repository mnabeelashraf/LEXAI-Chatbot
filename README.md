# ⚖️ LexAI — Pakistani Legal Assistant Chatbot

![LexAI Banner](screenshots/banner.png)

LexAI is an AI-powered chatbot that answers questions about Pakistani law
using **Retrieval Augmented Generation (RAG)**. It searches through 50+
Pakistani legal documents to provide accurate, cited answers in plain English.

> ⚠️ **Disclaimer:** LexAI provides general legal information only.
> Always consult a qualified lawyer for legal advice.

---

## 📸 Screenshots

### Light Mode
![Light Mode](screenshots/light_mode.png)

### Dark Mode
![Dark Mode](screenshots/dark_mode.png)

### Answer with Sources
![Sources](screenshots/sources.png)

---

## ✨ Features

- 📚 **50+ Pakistani Legal Documents** indexed and searchable
- 🔍 **Semantic Search** using BAAI/bge-small-en-v1.5 embeddings
- 🤖 **LLaMA 3.3 70B** via Groq API (free & fast)
- 💬 **Multi-session Chat** with history saved locally
- 🌙 **Dark / Light Mode** toggle
- 📄 **Source Citations** — every answer shows which document it came from
- 🖥️ **Clean Web Interface** — no frameworks, pure HTML/CSS/JS
- ⚡ **Fast Responses** powered by Groq's inference API

---

## 🛠️ Tech Stack

| Component      | Technology                     |
|----------------|--------------------------------|
| LLM            | LLaMA 3.3 70B (via Groq)      |
| Embeddings     | BAAI/bge-small-en-v1.5        |
| Vector Store   | ChromaDB                       |
| RAG Framework  | LangChain                      |
| Backend        | Flask (Python)                 |
| Frontend       | HTML + CSS + Vanilla JS        |

---

## 📚 Legal Documents Covered

| Category | Documents |
|----------|-----------|
| **Constitutional** | Constitution of Pakistan (with 26th Amendment) |
| **Criminal** | Pakistan Penal Code, Anti-Terrorism Act, PECA 2016 |
| **Civil** | Code of Civil Procedure, Specific Relief Act |
| **Family** | Muslim Family Laws, West Pakistan Family Courts Act |
| **Labor** | Factories Act, Minimum Wages Ordinance, Industrial Relations Act |
| **Corporate** | Companies Act 2017, Corporate Governance Regulations |
| **Property** | Transfer of Property Act, Punjab Land Revenue Act |
| **Women Rights** | Punjab Protection of Women Against Violence Act |
| **Children** | Child Marriage Restraint Act |
| **And more...** | 50+ total documents |

---

## ⚡ Quick Setup

### Prerequisites
- Python 3.10 or 3.11
- Free Groq API Key → [console.groq.com](https://console.groq.com)
- Your PDF legal documents

### 1. Clone the Repository

```bash
git clone https://github.com/mnabeelashraf/LEXAI-Chatbot.git
cd lexai-chatbot

2. Create Virtual Environment
python -m venv venv

# Windows
venv\Scripts\activate

# Mac/Linux
source venv/bin/activate

3. Install Dependencies
cd backend
pip install -r requirements.txt

4. Setup Environment Variables
# Copy the example file
cp .env.example .env

# Open .env and add your Groq API key
GROQ_API_KEY=your_key_here

5. Add Your PDF Documents
Place your PDF legal documents inside the Docs/ folder

6. Build the Vector Database
# Make sure you're in the backend folder
python rebuild_db.py
This will process all PDFs and create the ChromaDB vector store.
This only needs to be done once (or when you add new documents).

7. Start the Backend
python app.py
You should see:
INFO - LLM loaded successfully
INFO - Embedding model loaded
INFO - ChromaDB loaded with XXXX document chunks
INFO - Starting LexAI Backend Server...
INFO - API available at: http://localhost:5000

8. Open the Frontend
Open frontend/index.html in your browser
Or use VS Code Live Server extension → Right click index.html → Open with Live Server

