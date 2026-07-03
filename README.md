# 🥗 NutriSage — AI Nutrition Agent
### Powered by IBM Watsonx.ai + Granite Models | Built with Python Flask

---

## ✨ Features

| Feature | Description |
|---------|-------------|
| 💬 AI Chat | Real-time nutrition conversations via IBM Granite |
| 📊 BMI Dashboard | BMI gauge, TDEE, macro breakdown with animated charts |
| 🍽️ Meal Planner | 1–7 day personalised Indian & international meal plans |
| 👨‍👩‍👧 Family Profiles | Multi-member profiles with unified family meal plan |
| 🔍 Calorie Checker | Instant nutritional analysis of any food or meal |
| 🌙 Dark Mode | Persistent dark/light theme with smooth transition |
| 📱 Mobile Ready | Fully responsive Bootstrap 5 UI |
| 🎛️ Agent Instructions | Single dict to customise agent behaviour, tone & diet |

---

## 🗂️ Project Structure

```
nutrition-agent/
├── app.py                  # Main Flask app + AGENT_INSTRUCTIONS
├── requirements.txt        # Python dependencies
├── .env.example            # Environment variable template
├── .env                    # Your secrets (DO NOT COMMIT)
├── templates/
│   └── index.html          # Single-page frontend
└── static/
    ├── css/
    │   └── style.css       # All styles + dark mode + animations
    └── js/
        └── app.js          # Frontend interactivity
```

---

## 🚀 Quick Start

### 1. Clone / Download

```bash
cd nutrition-agent
```

### 2. Create a virtual environment

```bash
# Windows
python -m venv venv
venv\Scripts\activate

# macOS / Linux
python3 -m venv venv
source venv/bin/activate
```

### 3. Install dependencies

```bash
pip install -r requirements.txt
```

### 4. Configure environment

```bash
# Copy the template
cp .env.example .env
```

Edit `.env` with your credentials:

```env
IBM_API_KEY=your_ibm_cloud_api_key_here
IBM_PROJECT_ID=your_watsonx_project_id_here
WATSONX_URL=https://us-south.ml.cloud.ibm.com
WATSONX_MODEL_ID=ibm/granite-3-8b-instruct
FLASK_SECRET_KEY=your_random_secret_key
FLASK_DEBUG=False
FLASK_PORT=5000
```

### 5. Run the application

```bash
python app.py
```

Open **http://127.0.0.1:5000** in your browser.

---

## 🔑 Getting IBM Credentials

### IBM Cloud API Key
1. Go to [https://cloud.ibm.com](https://cloud.ibm.com)
2. Navigate to **Manage → Access (IAM) → API Keys**
3. Click **Create an IBM Cloud API Key**
4. Copy the key into `.env` as `IBM_API_KEY`

### Watsonx.ai Project ID
1. Go to [https://dataplatform.cloud.ibm.com](https://dataplatform.cloud.ibm.com)
2. Open or create a **Watsonx.ai project**
3. Go to **Manage tab → General → Project ID**
4. Copy the ID into `.env` as `IBM_PROJECT_ID`

---

## 🎛️ Customising the Agent

Open `app.py` and find the `AGENT_INSTRUCTIONS` dictionary at the top:

```python
AGENT_INSTRUCTIONS = {
    "agent_name":   "NutriSage",         # Change the agent's name
    "tone":         "friendly",          # professional / clinical / encouraging
    "preferred_diets": ["Indian", ...],  # Focus diet types
    "use_emojis":   True,                # False for clinical contexts
    "response_language": "English",      # Hindi / Hinglish / English
    ...
}
```

### Common customisations

| What to change | Where |
|----------------|-------|
| Agent name & tagline | `agent_name`, `agent_tagline` |
| Personality tone | `tone`, `personality_traits` |
| Diet specialisation | `preferred_diets` |
| Indian food list | `indian_foods` dict |
| Safety rules | `safety_rules` list |
| Calorie multipliers | `calorie_defaults` |
| Response language | `response_language` |
| System prompt template | `system_prompt_template` |

---

## 🛠️ API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET`  | `/` | Main SPA |
| `POST` | `/api/chat` | Chat with nutrition agent |
| `POST` | `/api/bmi` | Calculate BMI + AI advice |
| `POST` | `/api/meal-plan` | Generate meal plan |
| `POST` | `/api/family-profile` | Add/update family member |
| `GET`  | `/api/family-profiles` | List family profiles |
| `POST` | `/api/family-nutrition` | Generate family meal plan |
| `POST` | `/api/calorie-check` | Analyse food nutrition |
| `POST` | `/api/clear-chat` | Clear conversation history |
| `GET`  | `/api/health` | Health check |

---

## 🌐 Deployment

### Option A — Gunicorn (Linux / macOS)

```bash
gunicorn -w 2 -b 0.0.0.0:5000 app:app
```

### Option B — IBM Code Engine (Serverless)

```bash
# Build and push Docker image
docker build -t nutrisage .
docker tag nutrisage us.icr.io/<namespace>/nutrisage:latest
docker push us.icr.io/<namespace>/nutrisage:latest

# Deploy via IBM Cloud CLI
ibmcloud ce application create \
  --name nutrisage \
  --image us.icr.io/<namespace>/nutrisage:latest \
  --env-from-secret nutrisage-secrets \
  --port 5000
```

### Option C — Docker locally

Create a `Dockerfile`:

```dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
EXPOSE 5000
CMD ["gunicorn", "-w", "2", "-b", "0.0.0.0:5000", "app:app"]
```

```bash
docker build -t nutrisage .
docker run -p 5000:5000 --env-file .env nutrisage
```

### Option D — Heroku / Railway / Render

1. Push the project to GitHub
2. Connect your GitHub repo to the platform
3. Set the environment variables in the platform's dashboard
4. The `gunicorn` command in `requirements.txt` handles production serving

---

## 🔒 Security Notes

- **Never commit** `.env` to version control — add it to `.gitignore`
- Use a strong random `FLASK_SECRET_KEY` in production
- Set `FLASK_DEBUG=False` in production
- Consider rate-limiting the `/api/chat` endpoint in production

---

## 📦 Dependencies

| Package | Version | Purpose |
|---------|---------|---------|
| Flask | 3.0.3 | Web framework |
| flask-cors | 4.0.1 | Cross-origin support |
| python-dotenv | 1.0.1 | .env file loading |
| ibm-watsonx-ai | 1.1.2 | IBM Granite model access |
| requests | 2.32.3 | HTTP client |
| gunicorn | 22.0.0 | Production WSGI server |

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Commit changes: `git commit -m "Add my feature"`
4. Push: `git push origin feature/my-feature`
5. Open a Pull Request

---

*Built with ❤️ using IBM Watsonx.ai + Granite | Python Flask | Bootstrap 5*
