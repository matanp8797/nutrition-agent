/* ================================================================
   NutriSage — AI Nutrition Agent
   Frontend JavaScript
   ================================================================ */

"use strict";

// ── State ─────────────────────────────────────────────────────────
const state = {
  familyProfiles: [],
  isLoading: false,
};

// ── DOM Helpers ───────────────────────────────────────────────────
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);

function showToast(message, type = "info") {
  const toast = $("#appToast");
  const body  = $("#toastBody");
  body.textContent = message;
  toast.className = `toast align-items-center border-0 text-bg-${type === "error" ? "danger" : type === "success" ? "success" : "primary"}`;
  const bsToast = new bootstrap.Toast(toast, { delay: 3500 });
  bsToast.show();
}

function setLoading(buttonEl, loading) {
  if (loading) {
    buttonEl.dataset.originalText = buttonEl.innerHTML;
    buttonEl.innerHTML = `<span class="loading-dots"><span></span><span></span><span></span></span> Processing…`;
    buttonEl.disabled = true;
  } else {
    buttonEl.innerHTML = buttonEl.dataset.originalText || buttonEl.innerHTML;
    buttonEl.disabled  = false;
  }
}

// ── Tab Navigation ────────────────────────────────────────────────
function initTabs() {
  const allTriggers = $$("[data-tab]");
  const allSections = $$(".tab-section");

  function switchTab(tabId) {
    allTriggers.forEach((el) => el.classList.toggle("active", el.dataset.tab === tabId));
    allSections.forEach((el) => {
      el.classList.toggle("active", el.id === `tab-${tabId}`);
    });
    // Close mobile menu on tab switch
    const mobileCollapse = document.getElementById("mobileMenu");
    if (mobileCollapse && mobileCollapse.classList.contains("show")) {
      const bsCollapse = bootstrap.Collapse.getInstance(mobileCollapse);
      if (bsCollapse) bsCollapse.hide();
    }
  }

  allTriggers.forEach((btn) =>
    btn.addEventListener("click", () => switchTab(btn.dataset.tab))
  );
}

// ── Dark Mode ─────────────────────────────────────────────────────
function initTheme() {
  const toggle = $("#themeToggle");
  const html   = document.documentElement;
  const stored = localStorage.getItem("nutriTheme") || "light";
  html.setAttribute("data-theme", stored);
  updateThemeIcon(stored);

  toggle.addEventListener("click", () => {
    const current = html.getAttribute("data-theme");
    const next    = current === "dark" ? "light" : "dark";
    html.setAttribute("data-theme", next);
    localStorage.setItem("nutriTheme", next);
    updateThemeIcon(next);
  });
}

function updateThemeIcon(theme) {
  const icon = $("#themeToggle i");
  icon.className = theme === "dark" ? "bi bi-sun-fill" : "bi bi-moon-stars-fill";
}

// ── Auto-resize textarea ──────────────────────────────────────────
function autoResize(el) {
  el.style.height = "auto";
  el.style.height = Math.min(el.scrollHeight, 140) + "px";
}

// ── Chat ──────────────────────────────────────────────────────────
function renderMarkdownish(text) {
  // Simple markdown-like formatting
  return text
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/g,     "<em>$1</em>")
    .replace(/^#{1,3} (.+)$/gm, "<strong>$1</strong>")
    .replace(/\n/g, "<br>")
    .replace(/- (.+)/g,        "• $1");
}

function appendMessage(role, content, timestamp) {
  const container = $("#chatMessages");
  const div = document.createElement("div");
  div.className = `message ${role === "user" ? "user-message" : "agent-message"}`;

  const avatarIcon = role === "user" ? "bi-person-fill" : "bi-robot";
  const timeStr    = timestamp || new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  div.innerHTML = `
    <div class="message-avatar"><i class="bi ${avatarIcon}"></i></div>
    <div>
      <div class="message-content">${renderMarkdownish(content)}</div>
      <div class="message-time">${timeStr}</div>
    </div>
  `;

  container.appendChild(div);
  container.scrollTop = container.scrollHeight;
  return div;
}

function appendTypingIndicator() {
  const container = $("#chatMessages");
  const div = document.createElement("div");
  div.className = "message agent-message";
  div.id = "typingIndicator";
  div.innerHTML = `
    <div class="message-avatar"><i class="bi bi-robot"></i></div>
    <div class="typing-indicator"><span></span><span></span><span></span></div>
  `;
  container.appendChild(div);
  container.scrollTop = container.scrollHeight;
  return div;
}

async function sendChatMessage(message) {
  if (state.isLoading || !message.trim()) return;
  state.isLoading = true;

  const sendBtn = $("#sendBtn");
  sendBtn.disabled = true;
  appendMessage("user", message);

  const typingEl = appendTypingIndicator();

  try {
    const res  = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message }),
    });
    const data = await res.json();

    typingEl.remove();

    if (data.error) {
      appendMessage("agent", "⚠️ " + data.error);
    } else {
      appendMessage("agent", data.response, data.timestamp);
    }
  } catch (err) {
    typingEl.remove();
    appendMessage("agent", "⚠️ Network error. Please check your connection and try again.");
  } finally {
    state.isLoading = false;
    sendBtn.disabled = false;
  }
}

function initChat() {
  const input   = $("#chatInput");
  const sendBtn = $("#sendBtn");

  input.addEventListener("input", () => autoResize(input));

  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      const msg = input.value.trim();
      if (msg) {
        input.value = "";
        autoResize(input);
        sendChatMessage(msg);
      }
    }
  });

  sendBtn.addEventListener("click", () => {
    const msg = input.value.trim();
    if (msg) {
      input.value = "";
      autoResize(input);
      sendChatMessage(msg);
    }
  });

  // Quick prompts
  $$(".quick-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const prompt = btn.dataset.prompt;
      sendChatMessage(prompt);
      // Switch to chat tab if not there
      const chatSection = $("#tab-chat");
      if (!chatSection.classList.contains("active")) {
        $$("[data-tab]").forEach((el) => el.classList.toggle("active", el.dataset.tab === "chat"));
        $$(".tab-section").forEach((el) => el.classList.toggle("active", el.id === "tab-chat"));
      }
    });
  });

  // Clear chat
  $("#clearChat").addEventListener("click", async () => {
    await fetch("/api/clear-chat", { method: "POST" });
    const messages = $("#chatMessages");
    messages.innerHTML = `
      <div class="message agent-message">
        <div class="message-avatar"><i class="bi bi-robot"></i></div>
        <div class="message-content">
          <p>Chat cleared! How can I help you with your nutrition today? 🌿</p>
        </div>
      </div>
    `;
    showToast("Chat cleared", "success");
  });
}

// ── Dashboard / BMI ───────────────────────────────────────────────
function animateGaugeNeedle(bmi) {
  // Needle sweep from -90deg (BMI 10) to +90deg (BMI 40)
  const minBMI = 10, maxBMI = 40;
  const clamped = Math.min(Math.max(bmi, minBMI), maxBMI);
  const pct     = (clamped - minBMI) / (maxBMI - minBMI);
  const angle   = -90 + pct * 180;
  $("#gaugeNeedle").setAttribute("transform", `rotate(${angle}, 100, 100)`);
}

function animateMacroBars(protein, carbs, fat) {
  const maxGrams = Math.max(protein, carbs, fat);
  const pct = (v) => Math.round((v / maxGrams) * 100);

  setTimeout(() => {
    $("#barProtein").style.width = pct(protein) + "%";
    $("#barCarbs").style.width   = pct(carbs) + "%";
    $("#barFat").style.width     = pct(fat) + "%";
  }, 200);

  $("#valProtein").textContent = protein + "g";
  $("#valCarbs").textContent   = carbs + "g";
  $("#valFat").textContent     = fat + "g";
}

function getBmiClass(category) {
  const map = {
    "Underweight":   "bmi-underweight",
    "Normal weight": "bmi-normal",
    "Overweight":    "bmi-overweight",
    "Obese":         "bmi-obese",
  };
  return map[category] || "bmi-normal";
}

function initDashboard() {
  const btn = $("#calcBmiBtn");

  btn.addEventListener("click", async () => {
    const weight   = parseFloat($("#d_weight").value);
    const height   = parseFloat($("#d_height").value);
    const age      = parseInt($("#d_age").value);
    const gender   = $("#d_gender").value;
    const activity = $("#d_activity").value;

    if (!weight || !height || !age || weight < 20 || height < 100) {
      showToast("Please fill in all fields with valid values.", "error");
      return;
    }

    setLoading(btn, true);

    try {
      const res  = await fetch("/api/bmi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weight, height, age, gender, activity }),
      });
      const data = await res.json();

      if (data.error) {
        showToast(data.error, "error");
        return;
      }

      // Show results
      $("#dashboardPlaceholder").classList.add("d-none");
      const resultsEl = $("#dashboardResults");
      resultsEl.classList.remove("d-none");

      // BMI gauge
      $("#bmiValueBadge").textContent = data.bmi;
      $("#bmiValueBadge").style.color = data.color;
      $("#bmiCategory").textContent   = data.category;
      $("#idealWeight").textContent   = `${data.ideal_min}–${data.ideal_max} kg`;
      animateGaugeNeedle(data.bmi);

      // Calorie metrics
      $("#mBMR").textContent  = data.bmr?.toLocaleString();
      $("#mTDEE").textContent = data.tdee?.toLocaleString();
      $("#mLoss").textContent = data.weight_loss?.toLocaleString();
      $("#mGain").textContent = data.weight_gain?.toLocaleString();

      // Macro bars
      animateMacroBars(data.protein_g, data.carbs_g, data.fat_g);

      // AI advice (stream-style display)
      const adviceEl = $("#aiAdvice");
      adviceEl.innerHTML = `<div class="loading-dots"><span></span><span></span><span></span></div>`;

      setTimeout(() => {
        adviceEl.innerHTML = data.advice
          ? renderMarkdownish(data.advice)
          : "Unable to generate advice right now. Please try again.";
      }, 800);

    } catch (err) {
      showToast("Error calculating BMI. Please try again.", "error");
    } finally {
      setLoading(btn, false);
    }
  });
}

// ── Meal Planner ──────────────────────────────────────────────────
function initMealPlanner() {
  const btn = $("#generatePlanBtn");

  btn.addEventListener("click", async () => {
    const calories = parseInt($("#mp_calories").value) || 2000;
    const diet     = $("#mp_diet").value;
    const days     = parseInt($("#mp_days").value);
    const goal     = $("#mp_goal").value;
    const prefs    = $("#mp_prefs").value.trim();

    setLoading(btn, true);
    const contentEl = $("#mealPlanContent");
    contentEl.innerHTML = `<div class="loading-dots" style="justify-content:center; padding:40px 0"><span></span><span></span><span></span></div>`;

    try {
      const res  = await fetch("/api/meal-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ calories, diet_type: diet, days, goal, preferences: prefs }),
      });
      const data = await res.json();

      if (data.error) {
        contentEl.innerHTML = `<div class="placeholder-state"><i class="bi bi-exclamation-triangle"></i><p>${data.error}</p></div>`;
      } else {
        contentEl.innerHTML = `<div style="white-space:pre-wrap;font-size:14px;line-height:1.75">${renderMarkdownish(data.meal_plan)}</div>`;
        showToast(`${days}-day meal plan generated!`, "success");
      }
    } catch (err) {
      contentEl.innerHTML = `<div class="placeholder-state"><i class="bi bi-wifi-off"></i><p>Network error. Please try again.</p></div>`;
    } finally {
      setLoading(btn, false);
    }
  });
}

// ── Family Profiles ───────────────────────────────────────────────
function renderFamilyList() {
  const listEl = $("#familyList");

  if (state.familyProfiles.length === 0) {
    listEl.innerHTML = `<div class="placeholder-state"><i class="bi bi-person-plus"></i><p>No family members added yet.</p></div>`;
    return;
  }

  listEl.innerHTML = state.familyProfiles
    .map((member) => {
      const initial  = (member.name || "?")[0].toUpperCase();
      const bmiClass = getBmiClass(member.bmi_category);
      return `
        <div class="family-card">
          <div class="family-avatar">${initial}</div>
          <div class="family-info">
            <div class="family-name">${member.name}</div>
            <div class="family-meta">
              ${member.age}y · ${member.gender} · ${member.weight}kg · ${member.height}cm ·
              TDEE: ${member.tdee} kcal · ${member.diet}
              ${member.allergies ? ` · ⚠️ ${member.allergies}` : ""}
            </div>
          </div>
          <span class="bmi-badge ${bmiClass}">BMI ${member.bmi}</span>
          <button class="remove-member" data-id="${member.id}" title="Remove">
            <i class="bi bi-x-circle"></i>
          </button>
        </div>
      `;
    })
    .join("");

  // Remove handlers
  $$(".remove-member").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      state.familyProfiles = state.familyProfiles.filter((p) => p.id !== id);
      renderFamilyList();
      showToast("Member removed", "success");
    });
  });
}

function clearFamilyForm() {
  ["fm_name", "fm_age", "fm_weight", "fm_height", "fm_allergies"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
}

function initFamily() {
  const addBtn      = $("#addMemberBtn");
  const familyPlanBtn = $("#familyNutritionBtn");

  addBtn.addEventListener("click", async () => {
    const name   = $("#fm_name").value.trim();
    const age    = parseInt($("#fm_age").value);
    const gender = $("#fm_gender").value;
    const weight = parseFloat($("#fm_weight").value);
    const height = parseFloat($("#fm_height").value);

    if (!name || !age || !weight || !height) {
      showToast("Please fill Name, Age, Weight, and Height.", "error");
      return;
    }

    setLoading(addBtn, true);

    const member = {
      id:        Date.now().toString(),
      name,
      age,
      gender,
      weight,
      height,
      activity:  $("#fm_activity").value,
      diet:      $("#fm_diet").value,
      goal:      $("#fm_goal").value,
      allergies: $("#fm_allergies").value.trim(),
    };

    try {
      const res  = await fetch("/api/family-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(member),
      });
      const data = await res.json();

      if (data.success) {
        state.familyProfiles = data.profiles;
        renderFamilyList();
        clearFamilyForm();
        showToast(`${name} added to family!`, "success");
      }
    } catch (err) {
      showToast("Error adding member. Please try again.", "error");
    } finally {
      setLoading(addBtn, false);
    }
  });

  familyPlanBtn.addEventListener("click", async () => {
    if (state.familyProfiles.length === 0) {
      showToast("Please add family members first.", "error");
      return;
    }

    setLoading(familyPlanBtn, true);
    const planCard    = $("#familyPlanCard");
    const planContent = $("#familyPlanContent");

    planCard.classList.remove("d-none");
    planContent.innerHTML = `<div class="loading-dots" style="justify-content:center; padding:40px 0"><span></span><span></span><span></span></div>`;

    try {
      const res  = await fetch("/api/family-nutrition", { method: "POST" });
      const data = await res.json();

      if (data.error) {
        planContent.innerHTML = `<div class="placeholder-state"><i class="bi bi-exclamation-triangle"></i><p>${data.error}</p></div>`;
      } else {
        planContent.innerHTML = `<div style="white-space:pre-wrap;font-size:14px;line-height:1.75">${renderMarkdownish(data.family_plan)}</div>`;
        showToast("Family nutrition plan ready!", "success");
      }
    } catch (err) {
      planContent.innerHTML = `<div class="placeholder-state"><i class="bi bi-wifi-off"></i><p>Network error.</p></div>`;
    } finally {
      setLoading(familyPlanBtn, false);
    }
  });
}

// ── Calorie Checker ───────────────────────────────────────────────
function initCalorieCheck() {
  const btn = $("#checkCalorieBtn");

  btn.addEventListener("click", async () => {
    const food = $("#cc_food").value.trim();
    if (!food) {
      showToast("Please enter a food item to analyse.", "error");
      return;
    }

    setLoading(btn, true);
    const resultEl = $("#calorieResult");
    resultEl.innerHTML = `<div class="loading-dots" style="justify-content:center; padding:40px 0"><span></span><span></span><span></span></div>`;

    try {
      const res  = await fetch("/api/calorie-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ food }),
      });
      const data = await res.json();

      if (data.error) {
        resultEl.innerHTML = `<div class="placeholder-state"><i class="bi bi-exclamation-triangle"></i><p>${data.error}</p></div>`;
      } else {
        resultEl.innerHTML = `
          <div class="mb-3 p-3 rounded" style="background:var(--surface2); border:1px solid var(--border)">
            <strong style="color:var(--accent)">📋 Analysing:</strong> ${data.food}
          </div>
          <div style="white-space:pre-wrap; font-size:14px; line-height:1.75">${renderMarkdownish(data.analysis)}</div>
        `;
        showToast("Nutritional analysis complete!", "success");
      }
    } catch (err) {
      resultEl.innerHTML = `<div class="placeholder-state"><i class="bi bi-wifi-off"></i><p>Network error.</p></div>`;
    } finally {
      setLoading(btn, false);
    }
  });

  // Food chips
  $$(".food-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      $("#cc_food").value = chip.dataset.food;
      chip.style.background = "var(--accent-glow)";
      chip.style.borderColor = "var(--accent)";
      chip.style.color = "var(--accent)";
      setTimeout(() => {
        chip.style.background = "";
        chip.style.borderColor = "";
        chip.style.color = "";
      }, 600);
    });
  });
}

// ── Keyboard shortcut hint ────────────────────────────────────────
function initKeyboardShortcuts() {
  document.addEventListener("keydown", (e) => {
    // Ctrl/Cmd + K → focus chat
    if ((e.ctrlKey || e.metaKey) && e.key === "k") {
      e.preventDefault();
      $$("[data-tab]").forEach((el) => el.classList.toggle("active", el.dataset.tab === "chat"));
      $$(".tab-section").forEach((el) => el.classList.toggle("active", el.id === "tab-chat"));
      setTimeout(() => $("#chatInput")?.focus(), 100);
    }
  });
}

// ── Load family profiles from server on startup ───────────────────
async function loadFamilyProfiles() {
  try {
    const res  = await fetch("/api/family-profiles");
    const data = await res.json();
    state.familyProfiles = data || [];
    renderFamilyList();
  } catch {}
}

// ── Init ──────────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  initTabs();
  initTheme();
  initChat();
  initDashboard();
  initMealPlanner();
  initFamily();
  initCalorieCheck();
  initKeyboardShortcuts();
  loadFamilyProfiles();

  // Focus chat input on load
  setTimeout(() => $("#chatInput")?.focus(), 300);
});
