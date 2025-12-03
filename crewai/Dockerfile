FROM python:3.11-slim

WORKDIR /app

RUN pip install --no-cache-dir crewai crewai-tools langchain-community

COPY . .

CMD ["python", "main.py"]