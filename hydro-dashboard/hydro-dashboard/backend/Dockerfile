FROM python:3.13-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN useradd -r -u 10001 app && chown -R app /srv
USER app
EXPOSE 8000
# apply migrations, make sure an administrator exists, start the API
CMD ["sh", "-c", "alembic upgrade head && python seed.py admin && uvicorn app.main:app --host 0.0.0.0 --port 8000"]
