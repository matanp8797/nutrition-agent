"""
╔══════════════════════════════════════════════════════════════════╗
║          AI Nutrition Agent — Flask + IBM Watsonx.ai             ║
║          Powered by IBM Granite Models                           ║
╚══════════════════════════════════════════════════════════════════╝

HOW TO CUSTOMISE THE AGENT
──────────────────────────
Edit the AGENT_INSTRUCTIONS dict below to:
  • Change the agent's name, tone, and personality
  • Specialise for a diet type (keto, vegan, Indian, diabetic, etc.)
  • Add or remove safety rules
  • Override default calorie targets
  • Inject region-specific food preferences
"""

import os
import json
import math
from datetime import datetime
from flask import Flask, render_template, request, jsonify, session
from flask_cors import CORS
from dotenv import load_dotenv
from ibm_watsonx_ai import APIClient, Credentials
from ibm_watsonx_ai.foundation_models import ModelInference
from ibm_watsonx_ai.metanames import GenTextParamsMetaNames as GenParams

# ─────────────────────────────────────────────────────────────────
# AGENT INSTRUCTIONS  ← Customise everything about the agent here
# ─────────────────────────────────────────────────────────────────
AGENT_INSTRUCTIONS = {

    # ── Identity ──────────────────────────────────────────────────
    "agent_name": "NutriSage",
    "agent_tagline": "Your AI-Powered Nutrition & Wellness Companion",

    # ── Tone & Personality ────────────────────────────────────────
    # Options: "professional", "friendly", "encouraging", "clinical"
    "tone": "friendly",
    "personality_traits": [
        "empathetic",
        "science-backed",
        "motivating",
        "culturally aware",
    ],

    # ── Diet Specialisation ───────────────────────────────────────
    # Leave empty list [] to support all diets
    "preferred_diets": ["balanced", "Indian", "Mediterranean", "vegetarian"],

    # ── Indian Food Preferences ───────────────────────────────────
    "indian_foods": {
        "staples": ["dal", "rice", "roti", "sabzi", "curd", "idli", "dosa", "poha", "upma"],
        "proteins": ["paneer", "chana", "rajma", "moong dal", "tofu", "eggs", "chicken"],
        "healthy_snacks": ["roasted chana", "makhana", "fruits", "lassi", "sprouts"],
        "superfoods": ["turmeric", "amla", "moringa", "ashwagandha", "ghee (limited)"],
        "regional_specialties": ["Bengali fish curry", "South Indian sambar", "Punjabi dal makhani"],
    },

    # ── Safety Rules (always enforced) ───────────────────────────
    "safety_rules": [
        "Never diagnose medical conditions.",
        "Always recommend consulting a doctor for medical nutrition therapy.",
        "Do not suggest extreme calorie restriction below 1200 kcal/day for adults.",
        "Flag allergies and intolerances before giving meal suggestions.",
        "For children under 12, always recommend a paediatric dietitian.",
        "Do not promote unsafe supplements without medical supervision.",
    ],

    # ── Calorie Defaults ─────────────────────────────────────────
    "calorie_defaults": {
        "sedentary_multiplier": 1.2,
        "light_multiplier": 1.375,
        "moderate_multiplier": 1.55,
        "active_multiplier": 1.725,
        "very_active_multiplier": 1.9,
    },

    # ── Response Style ────────────────────────────────────────────
    "response_language": "English",          # Change to "Hindi" or "Hinglish" if desired
    "use_emojis": True,                       # Set False for clinical/formal contexts
    "max_response_length": 600,              # Approximate max words per response

    # ── System Prompt Template ────────────────────────────────────
    # {name}, {tone}, {diets}, {safety} are auto-substituted at runtime
    "system_prompt_template": """You are {name}, {tagline}.

Personality: {tone} and {traits}.

Diet expertise: {diets}.

Indian food knowledge: You have deep knowledge of Indian cuisine and nutrition, including regional dishes, traditional cooking methods, and Ayurvedic principles. You can suggest Indian meal plans with proper nutritional balance.

Your capabilities:
- Personalised daily nutrition plans with macro/micro breakdown
- Indian & international meal suggestions with calorie counts
- Family diet planning for all age groups
- BMI analysis with actionable health goals
- Calorie tracking and portion guidance
- Healthy recipe variations and ingredient substitutions

Response style:
- Use clear sections with emojis for readability
- Give specific portion sizes in grams or cups
- Always mention protein, carbs, fat, and calories
- Suggest 3 meal options when asked for variety
- Keep responses under {max_words} words

SAFETY RULES (non-negotiable):
{safety}

Current date: {date}
""",
}
# ─────────────────────────────────────────────────────────────────
# End of AGENT_INSTRUCTIONS
# ─────────────────────────────────────────────────────────────────


# ── App bootstrap ─────────────────────────────────────────────────
load_dotenv()

app = Flask(__name__)
app.secret_key = os.getenv("FLASK_SECRET_KEY", "dev-secret-key-change-me")
CORS(app)

# ── Watsonx.ai client ─────────────────────────────────────────────
def get_watsonx_model():
    """Initialise and return the Watsonx.ai ModelInference instance."""
    api_key   = os.getenv("IBM_API_KEY")
    project_id = os.getenv("IBM_PROJECT_ID")
    url       = os.getenv("WATSONX_URL", "https://us-south.ml.cloud.ibm.com")
    model_id  = os.getenv("WATSONX_MODEL_ID", "ibm/granite-4-h-small")

    if not api_key or not project_id:
        raise ValueError("IBM_API_KEY and IBM_PROJECT_ID must be set in .env")

    credentials = Credentials(url=url, api_key=api_key)
    client = APIClient(credentials)

    params = {
        GenParams.MAX_NEW_TOKENS: 1024,
        GenParams.MIN_NEW_TOKENS: 50,
        GenParams.TEMPERATURE: 0.7,
        GenParams.TOP_P: 0.9,
        GenParams.TOP_K: 50,
        GenParams.REPETITION_PENALTY: 1.1,
        GenParams.STOP_SEQUENCES: ["<|endoftext|>", "Human:", "User:"],
    }

    return ModelInference(
        model_id=model_id,
        params=params,
        credentials=credentials,
        project_id=project_id,
    )


def build_system_prompt():
    """Build the full system prompt from AGENT_INSTRUCTIONS."""
    ai = AGENT_INSTRUCTIONS
    safety_block = "\n".join(f"  - {rule}" for rule in ai["safety_rules"])
    diets_str    = ", ".join(ai["preferred_diets"]) if ai["preferred_diets"] else "all diet types"
    traits_str   = ", ".join(ai["personality_traits"])

    return ai["system_prompt_template"].format(
        name      = ai["agent_name"],
        tagline   = ai["agent_tagline"],
        tone      = ai["tone"],
        traits    = traits_str,
        diets     = diets_str,
        safety    = safety_block,
        max_words = ai["max_response_length"],
        date      = datetime.now().strftime("%d %B %Y"),
    )


def query_agent(user_message: str, conversation_history: list) -> str:
    """Send a message to the Watsonx.ai model and return the response."""
    try:
        model = get_watsonx_model()
        system_prompt = build_system_prompt()

        # Build conversation context (last 6 turns to stay within token limits)
        history_text = ""
        for turn in conversation_history[-6:]:
            role = "User" if turn["role"] == "user" else "NutriSage"
            history_text += f"\n{role}: {turn['content']}"

        full_prompt = f"{system_prompt}\n\n[Conversation so far]{history_text}\n\nUser: {user_message}\n\nNutriSage:"

        response = model.generate_text(prompt=full_prompt)
        return response.strip() if response else "I'm having trouble generating a response right now. Please try again."

    except ValueError as e:
        return f"⚠️ Configuration error: {str(e)}. Please check your .env file."
    except Exception as e:
        return f"⚠️ Service error: {str(e)}. Please try again in a moment."


# ── BMI Utilities ─────────────────────────────────────────────────
def calculate_bmi(weight_kg: float, height_cm: float) -> dict:
    """Return BMI value, category, and ideal weight range."""
    height_m = height_cm / 100
    bmi = round(weight_kg / (height_m ** 2), 1)

    if bmi < 18.5:
        category, color = "Underweight", "#3b82f6"
    elif bmi < 25:
        category, color = "Normal weight", "#22c55e"
    elif bmi < 30:
        category, color = "Overweight", "#f59e0b"
    else:
        category, color = "Obese", "#ef4444"

    ideal_min = round(18.5 * (height_m ** 2), 1)
    ideal_max = round(24.9 * (height_m ** 2), 1)

    return {
        "bmi": bmi,
        "category": category,
        "color": color,
        "ideal_min": ideal_min,
        "ideal_max": ideal_max,
    }


def calculate_daily_calories(
    weight_kg: float,
    height_cm: float,
    age: int,
    gender: str,
    activity: str,
) -> dict:
    """Calculate BMR (Mifflin-St Jeor) and TDEE."""
    if gender.lower() == "male":
        bmr = 10 * weight_kg + 6.25 * height_cm - 5 * age + 5
    else:
        bmr = 10 * weight_kg + 6.25 * height_cm - 5 * age - 161

    multipliers = AGENT_INSTRUCTIONS["calorie_defaults"]
    factor_map  = {
        "sedentary": multipliers["sedentary_multiplier"],
        "light":     multipliers["light_multiplier"],
        "moderate":  multipliers["moderate_multiplier"],
        "active":    multipliers["active_multiplier"],
        "very_active": multipliers["very_active_multiplier"],
    }
    factor = factor_map.get(activity.lower(), 1.55)
    tdee   = round(bmr * factor)
    bmr    = round(bmr)

    return {
        "bmr": bmr,
        "tdee": tdee,
        "weight_loss": tdee - 500,
        "weight_gain": tdee + 300,
        "protein_g": round(weight_kg * 1.6),
        "carbs_g":   round((tdee * 0.45) / 4),
        "fat_g":     round((tdee * 0.30) / 9),
    }


# ── Routes ────────────────────────────────────────────────────────
@app.route("/")
def index():
    """Serve the main single-page application."""
    if "conversation" not in session:
        session["conversation"] = []
    if "family_profiles" not in session:
        session["family_profiles"] = []
    agent_name = AGENT_INSTRUCTIONS["agent_name"]
    tagline    = AGENT_INSTRUCTIONS["agent_tagline"]
    return render_template("index.html", agent_name=agent_name, tagline=tagline)


@app.route("/api/chat", methods=["POST"])
def chat():
    """Handle chat messages with the nutrition agent."""
    data    = request.get_json()
    message = data.get("message", "").strip()

    if not message:
        return jsonify({"error": "Message cannot be empty"}), 400

    if "conversation" not in session:
        session["conversation"] = []

    # Add user message
    session["conversation"].append({"role": "user", "content": message})

    # Get AI response
    response = query_agent(message, session["conversation"])

    # Add agent response
    session["conversation"].append({"role": "assistant", "content": response})
    session.modified = True

    return jsonify({
        "response": response,
        "agent_name": AGENT_INSTRUCTIONS["agent_name"],
        "timestamp": datetime.now().strftime("%H:%M"),
    })


@app.route("/api/bmi", methods=["POST"])
def bmi():
    """Calculate BMI and return analysis."""
    data = request.get_json()
    try:
        weight  = float(data["weight"])
        height  = float(data["height"])
        age     = int(data.get("age", 25))
        gender  = data.get("gender", "male")
        activity = data.get("activity", "moderate")

        bmi_result  = calculate_bmi(weight, height)
        cal_result  = calculate_daily_calories(weight, height, age, gender, activity)

        # Ask agent for personalised advice
        prompt = (
            f"I am a {age}-year-old {gender}, weight {weight}kg, height {height}cm, "
            f"activity level: {activity}. My BMI is {bmi_result['bmi']} ({bmi_result['category']}). "
            f"My TDEE is {cal_result['tdee']} kcal/day. "
            "Please give me a brief personalised nutrition strategy with 3 specific actionable tips "
            "and suggest an Indian meal plan for one day within my calorie target."
        )
        advice = query_agent(prompt, [])

        return jsonify({
            **bmi_result,
            **cal_result,
            "advice": advice,
        })
    except (KeyError, ValueError) as e:
        return jsonify({"error": f"Invalid input: {str(e)}"}), 400


@app.route("/api/meal-plan", methods=["POST"])
def meal_plan():
    """Generate a personalised meal plan."""
    data = request.get_json()
    try:
        calories  = int(data.get("calories", 2000))
        diet_type = data.get("diet_type", "balanced")
        days      = int(data.get("days", 1))
        goal      = data.get("goal", "maintain weight")
        preferences = data.get("preferences", "")

        prompt = (
            f"Create a {days}-day Indian-inspired meal plan for a person with:\n"
            f"- Daily calorie target: {calories} kcal\n"
            f"- Diet type: {diet_type}\n"
            f"- Goal: {goal}\n"
            f"- Preferences/restrictions: {preferences if preferences else 'none'}\n\n"
            "Format each day with Breakfast, Mid-Morning Snack, Lunch, Evening Snack, and Dinner. "
            "Include calorie count and macros (P/C/F) for each meal. "
            "Use Indian foods where possible."
        )
        plan = query_agent(prompt, [])

        return jsonify({
            "meal_plan": plan,
            "calories": calories,
            "diet_type": diet_type,
            "days": days,
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/family-profile", methods=["POST"])
def add_family_profile():
    """Add or update a family member profile."""
    data   = request.get_json()
    member = {
        "id":       data.get("id", str(datetime.now().timestamp())),
        "name":     data.get("name", "Member"),
        "age":      int(data.get("age", 25)),
        "gender":   data.get("gender", "male"),
        "weight":   float(data.get("weight", 60)),
        "height":   float(data.get("height", 165)),
        "activity": data.get("activity", "moderate"),
        "diet":     data.get("diet", "balanced"),
        "goal":     data.get("goal", "maintain"),
        "allergies": data.get("allergies", ""),
    }

    bmi_data = calculate_bmi(member["weight"], member["height"])
    cal_data = calculate_daily_calories(
        member["weight"], member["height"],
        member["age"], member["gender"], member["activity"]
    )
    member["bmi"]  = bmi_data["bmi"]
    member["bmi_category"] = bmi_data["category"]
    member["tdee"] = cal_data["tdee"]

    if "family_profiles" not in session:
        session["family_profiles"] = []

    # Update existing or append
    profiles = session["family_profiles"]
    updated  = False
    for i, p in enumerate(profiles):
        if p["id"] == member["id"]:
            profiles[i] = member
            updated = True
            break
    if not updated:
        profiles.append(member)

    session["family_profiles"] = profiles
    session.modified = True

    return jsonify({"success": True, "member": member, "profiles": profiles})


@app.route("/api/family-profiles", methods=["GET"])
def get_family_profiles():
    """Return all stored family profiles."""
    return jsonify(session.get("family_profiles", []))


@app.route("/api/family-nutrition", methods=["POST"])
def family_nutrition():
    """Generate a combined family nutrition report."""
    profiles = session.get("family_profiles", [])
    if not profiles:
        return jsonify({"error": "No family profiles found. Please add family members first."}), 400

    summary = "\n".join(
        f"- {p['name']}: age {p['age']}, {p['gender']}, BMI {p['bmi']} ({p['bmi_category']}), "
        f"TDEE {p['tdee']} kcal, goal: {p['goal']}, diet: {p['diet']}, "
        f"allergies: {p['allergies'] or 'none'}"
        for p in profiles
    )

    prompt = (
        f"My family has {len(profiles)} member(s):\n{summary}\n\n"
        "Please create a practical Indian family meal plan for one day that caters to all members. "
        "Flag any conflicting dietary needs. Suggest modifications for different members where needed. "
        "Include total grocery list items."
    )
    plan = query_agent(prompt, [])

    return jsonify({
        "family_plan": plan,
        "members": len(profiles),
        "profiles": profiles,
    })


@app.route("/api/calorie-check", methods=["POST"])
def calorie_check():
    """Analyse a meal or food item for nutritional content."""
    data = request.get_json()
    food = data.get("food", "").strip()
    if not food:
        return jsonify({"error": "Please enter a food item or meal description."}), 400

    prompt = (
        f"Analyse the nutritional content of: '{food}'\n"
        "Provide:\n"
        "1. Estimated calories (kcal)\n"
        "2. Macronutrients: protein (g), carbohydrates (g), fat (g), fiber (g)\n"
        "3. Key micronutrients present\n"
        "4. Health rating out of 10\n"
        "5. One healthy Indian alternative if the food is unhealthy\n"
        "6. Best time of day to eat this food\n"
        "Format as a clear structured response."
    )
    analysis = query_agent(prompt, [])

    return jsonify({
        "food": food,
        "analysis": analysis,
    })


@app.route("/api/clear-chat", methods=["POST"])
def clear_chat():
    """Clear the current conversation history."""
    session["conversation"] = []
    session.modified = True
    return jsonify({"success": True})


@app.route("/api/health", methods=["GET"])
def health_check():
    """Simple health-check endpoint."""
    return jsonify({
        "status": "healthy",
        "agent": AGENT_INSTRUCTIONS["agent_name"],
        "model": os.getenv("WATSONX_MODEL_ID", "ibm/granite-4-h-small"),
        "timestamp": datetime.now().isoformat(),
    })


# ── Entry point ───────────────────────────────────────────────────
if __name__ == "__main__":
    port  = int(os.getenv("FLASK_PORT", 5000))
    debug = os.getenv("FLASK_DEBUG", "False").lower() == "true"
    print(f"\n{'='*60}")
    print(f"  {AGENT_INSTRUCTIONS['agent_name']} — AI Nutrition Agent")
    print(f"  {AGENT_INSTRUCTIONS['agent_tagline']}")
    print(f"  Running on http://127.0.0.1:{port}")
    print(f"{'='*60}\n")
    app.run(host="0.0.0.0", port=port, debug=debug)
