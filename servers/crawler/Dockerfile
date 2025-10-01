FROM nvidia/cuda:12.4.1-runtime-ubuntu22.04
WORKDIR /app
COPY requirements.txt .
RUN pip3 install -r requirements.txt
COPY app ./app
EXPOSE 8002
CMD ["python3","-m","app.main"]
