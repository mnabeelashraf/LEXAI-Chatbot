"""
Run this script to rebuild the ChromaDB from your PDF documents.
Usage: python rebuild_db.py
"""

import os
import torch
from langchain_community.document_loaders import PyPDFLoader
from langchain_text_splitters import TokenTextSplitter
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_core.documents import Document
from langchain_chroma import Chroma

# ─── CONFIG ───────────────────────────────────────
PDF_DIR = r"D:\02 - Nabeel Laptop\00 - Internship\2025 Internship\lexai-chatbot\Docs"
CHROMA_DIR = r"D:\02 - Nabeel Laptop\00 - Internship\2025 Internship\lexai-chatbot\legal_docs_chromadb_v4"
CHUNK_SIZE = 512
CHUNK_OVERLAP = 50

# ─── FILTER FUNCTION ──────────────────────────────
def is_valid_chunk(text: str) -> bool:
    lowered = text.lower()
    return not any(keyword in lowered for keyword in [
        "table of contents", "contents", "index", "subject index"
    ]) and len(text.strip()) > 50

# ─── LOAD & SPLIT ─────────────────────────────────
print("📂 Loading PDFs...")
splitter = TokenTextSplitter(chunk_size=CHUNK_SIZE, chunk_overlap=CHUNK_OVERLAP)
all_splits = []

if not os.path.exists(PDF_DIR):
    print(f"❌ PDF directory not found: {PDF_DIR}")
    exit(1)

pdf_files = [f for f in os.listdir(PDF_DIR) if f.endswith(".pdf")]
print(f"📄 Found {len(pdf_files)} PDF files")

for filename in pdf_files:
    file_path = os.path.join(PDF_DIR, filename)
    try:
        print(f"  Processing: {filename}")
        loader = PyPDFLoader(file_path)
        docs = loader.load_and_split()

        for i, doc in enumerate(docs):
            doc.metadata = {
                "file_name": filename,
                "page_number": i + 1,
                "source": filename
            }
            splits = splitter.split_documents([doc])
            valid = [c for c in splits if is_valid_chunk(c.page_content)]
            all_splits.extend(valid)

        print(f"  ✅ Done: {filename}")

    except Exception as e:
        print(f"  ❌ Error: {filename} - {e}")

print(f"\n✅ Total valid chunks: {len(all_splits)}")

# ─── EMBEDDINGS ───────────────────────────────────
print("\n📐 Loading embedding model...")
embedding_model = HuggingFaceEmbeddings(
    model_name="BAAI/bge-small-en-v1.5",
    model_kwargs={"device": "cuda" if torch.cuda.is_available() else "cpu"},
    encode_kwargs={"normalize_embeddings": True}
)
print("✅ Embedding model loaded")

# ─── BUILD CHROMADB ───────────────────────────────
print(f"\n🧠 Building ChromaDB at: {CHROMA_DIR}")
print("⏳ This may take several minutes...")

documents = [
    Document(page_content=chunk.page_content, metadata=chunk.metadata)
    for chunk in all_splits
]

vector_db = Chroma.from_documents(
    documents=documents,
    embedding=embedding_model,
    persist_directory=CHROMA_DIR
)

count = vector_db._collection.count()
print(f"\n✅ ChromaDB built successfully!")
print(f"📊 Total chunks stored: {count}")
print(f"📂 Saved to: {CHROMA_DIR}")
print("\n🚀 You can now run: python app.py")