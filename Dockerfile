FROM python:3.12-slim
WORKDIR /app
RUN pip install --no-cache-dir pillow pypdfium2 pypdf fastapi uvicorn
COPY index.html ocr.js server.py .
USER 10001
CMD ["sh","-c","exec python -m uvicorn server:app --host 0.0.0.0 --port ${PORT:-8080} --limit-concurrency 20 --no-access-log"]
