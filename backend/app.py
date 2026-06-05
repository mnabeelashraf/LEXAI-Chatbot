"""
LexAI Backend - Flask API
Legal document Q&A using RAG (Retrieval Augmented Generation)
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
import os
import logging
from dotenv import load_dotenv

from langchain.prompts import PromptTemplate
from langchain.chains import RetrievalQA
from langchain_groq import ChatGroq
from langchain_chroma import Chroma
from langchain_community.embeddings import HuggingFaceEmbeddings

os.environ["ANONYMIZED_TELEMETRY"] = "False"

# ─────────────────────────────────────────────
# 🔧 Configuration & Setup
# ─────────────────────────────────────────────

load_dotenv()

# Setup logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ─────────────────────────────────────────────
# 🔑 API Key Validation
# ─────────────────────────────────────────────

groq_api_key = os.getenv("GROQ_API_KEY")
if not groq_api_key:
    raise ValueError("❌ GROQ_API_KEY not found in .env file!")

# ─────────────────────────────────────────────
# 🧠 Load LLM (Groq + LLaMA3)
# ─────────────────────────────────────────────

logger.info("🤖 Loading LLM...")
llm = ChatGroq(
    model="llama-3.3-70b-versatile",        # Best model for legal Q&A
    temperature=0.2,                 # Lower = more factual
    max_tokens=1024,                 # Limit response length
    api_key=groq_api_key
)
logger.info("✅ LLM loaded successfully")

# ─────────────────────────────────────────────
# 🔍 Load Embedding Model
# ─────────────────────────────────────────────

logger.info("📐 Loading embedding model...")
embedding_model = HuggingFaceEmbeddings(
    model_name="BAAI/bge-small-en-v1.5",
    model_kwargs={"device": "cpu"},
    encode_kwargs={"normalize_embeddings": True}
)
logger.info("✅ Embedding model loaded")

# ─────────────────────────────────────────────
# 📂 Load ChromaDB
# ─────────────────────────────────────────────

# Get path from .env or use default relative path
chroma_path = os.getenv("CHROMA_DB_PATH", "../legal_docs_chromadb_v4")

# Convert to absolute path
chroma_abs_path = os.path.abspath(
    os.path.join(os.path.dirname(__file__), chroma_path)
)

logger.info(f"📂 Loading ChromaDB from: {chroma_abs_path}")

if not os.path.exists(chroma_abs_path):
    raise FileNotFoundError(
        f"❌ ChromaDB not found at: {chroma_abs_path}\n"
        f"Please run the pipeline notebook first to create the vector database."
    )

vector_db = Chroma(
    persist_directory=chroma_abs_path,
    embedding_function=embedding_model
)

# Test the DB
doc_count = vector_db._collection.count()
logger.info(f"✅ ChromaDB loaded with {doc_count} document chunks")

retriever = vector_db.as_retriever(
    search_type="mmr",              # MMR for diverse results
    search_kwargs={
        "k": 5,                     # Return top 5 chunks
        "fetch_k": 10               # Fetch 10, then pick diverse 5
    }
)

# ─────────────────────────────────────────────
# 📜 Prompt Template
# ─────────────────────────────────────────────

prompt_template = """You are LexAI, a knowledgeable and helpful Pakistani legal assistant.

Your role is to:
1. Answer questions about Pakistani law accurately
2. Cite the relevant law/act when possible
3. Use clear, simple language that non-lawyers can understand
4. Be honest when information is not available in the documents

Use ONLY the following legal document excerpts to answer the question.
If the answer is not in the provided context, say:
"I'm sorry, this information is not available in the current legal documents. 
Please consult a qualified lawyer for this matter."

---
LEGAL CONTEXT:
{context}

---
USER QUESTION:
{question}

---
YOUR ANSWER (be clear, helpful, and cite the relevant law/section):"""

legal_prompt = PromptTemplate(
    template=prompt_template,
    input_variables=["context", "question"]
)

# ─────────────────────────────────────────────
# 🔗 Create QA Chain
# ─────────────────────────────────────────────

qa_chain = RetrievalQA.from_chain_type(
    llm=llm,
    chain_type="stuff",
    retriever=retriever,
    return_source_documents=True,
    chain_type_kwargs={"prompt": legal_prompt}
)

# ─────────────────────────────────────────────
# 🚀 Flask Application
# ─────────────────────────────────────────────

app = Flask(__name__)
CORS(app)  # Allow all origins (restrict in production)

# ─────────────────────────────────────────────
# 📡 API Routes
# ─────────────────────────────────────────────

@app.route("/", methods=["GET"])
def home():
    """Health check endpoint"""
    return jsonify({
        "status": "online",
        "app": "LexAI Legal Chatbot",
        "version": "1.0.0",
        "documents_loaded": doc_count
    })


@app.route("/chat", methods=["POST"])
def chat():
    """
    Main chat endpoint
    
    Request body:
    {
        "question": "Your legal question here"
    }
    
    Response:
    {
        "answer": "LexAI's response",
        "sources": [
            {
                "file_name": "document.pdf",
                "page_number": 5,
                "text_snippet": "relevant text..."
            }
        ]
    }
    """
    try:
        data = request.get_json()

        # Validate input
        if not data:
            return jsonify({"error": "Request body is required"}), 400

        question = data.get("question", "").strip()

        if not question:
            return jsonify({"error": "Question cannot be empty"}), 400

        if len(question) > 2000:
            return jsonify({"error": "Question too long (max 2000 characters)"}), 400

        logger.info(f"📨 Question received: {question[:100]}...")

        # Get response from QA chain
        response = qa_chain.invoke({"query": question})

        answer = response.get("result", "No answer generated")
        source_docs = response.get("source_documents", [])

        # Format sources
        sources = []
        seen_sources = set()  # Avoid duplicate sources

        for doc in source_docs:
            meta = doc.metadata
            file_name = meta.get("file_name", "Unknown Document")
            page_number = meta.get("page_number", "N/A")

            # Create unique key to avoid duplicates
            source_key = f"{file_name}-{page_number}"
            if source_key not in seen_sources:
                seen_sources.add(source_key)
                sources.append({
                    "file_name": file_name,
                    "page_number": page_number,
                    "text_snippet": (
                        doc.page_content[:300] + "..."
                        if len(doc.page_content) > 300
                        else doc.page_content
                    )
                })

        logger.info(f"✅ Answer generated from {len(sources)} unique sources")

        return jsonify({
            "answer": answer,
            "sources": sources
        })

    except Exception as e:
        logger.error(f"❌ Error processing request: {str(e)}")
        return jsonify({
            "error": "An error occurred while processing your question.",
            "details": str(e)
        }), 500


@app.route("/health", methods=["GET"])
def health():
    """Detailed health check"""
    return jsonify({
        "status": "healthy",
        "chroma_db": "connected",
        "document_chunks": doc_count,
        "llm": "groq-llama-3.3-70b-versatile",
        "embedding_model": "BAAI/bge-small-en-v1.5"
    })


# ─────────────────────────────────────────────
# 🏃 Run Server
# ─────────────────────────────────────────────

if __name__ == "__main__":
    logger.info("🚀 Starting LexAI Backend Server...")
    logger.info("📡 API available at: http://localhost:5000")
    logger.info("💡 Frontend: Open frontend/index.html in browser")
    app.run(
        debug=True,
        host="0.0.0.0",
        port=5000
    )