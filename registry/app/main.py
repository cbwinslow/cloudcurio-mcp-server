from fastapi import FastAPI
app = FastAPI()
@app.get('/registry')
def reg(): return {"services": []}
