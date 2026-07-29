# 🛡️ Aegis Twin
### AI-Powered Spatial Digital Twin & Autonomous SCADA Platform for Industrial Safety

<p align="center">

![React](https://img.shields.io/badge/React-19-blue?style=for-the-badge&logo=react)
![ThreeJS](https://img.shields.io/badge/Three.js-3D-black?style=for-the-badge&logo=three.js)
![Python](https://img.shields.io/badge/Python-FastAPI-blue?style=for-the-badge&logo=python)
![FastAPI](https://img.shields.io/badge/FastAPI-WebSockets-green?style=for-the-badge&logo=fastapi)
![AI](https://img.shields.io/badge/AI-Agentic-red?style=for-the-badge)
![Hackathon](https://img.shields.io/badge/ET_AI_Hackathon-2026-orange?style=for-the-badge)

</p>

---

## 📌 Overview

**Aegis Twin** is an AI-powered **3D Spatial Digital Twin** designed to modernize industrial SCADA systems by combining **real-time telemetry, intelligent risk analysis, autonomous AI decision-making, and immersive 3D visualization** into a unified platform.

Instead of relying on fragmented dashboards and static alarms, Aegis Twin creates an interactive digital representation of an industrial facility capable of:

- Monitoring live operational data
- Simulating hazardous events
- Dynamically calculating evacuation routes
- Providing AI-assisted decision support
- Automating emergency response workflows

The project was developed as part of **The Economic Times AI Hackathon**.

---


---

# 📸 Screenshots

## 🟢 Nominal Mode

> *<img width="1280" height="608" alt="image" src="https://github.com/user-attachments/assets/88603c3a-1ad7-468f-9762-98f75c61d6e7" />
*

---

## 🔴 Hazard Simulation

> *(<img width="1280" height="603" alt="image" src="https://github.com/user-attachments/assets/046ac486-4ceb-4809-ace2-a7b8f99fa149" />
)*

---

## 🧠 AI Agent Response

> *(<img width="1280" height="608" alt="image" src="https://github.com/user-attachments/assets/ad25ff2f-4fd8-4ab4-a8a9-5459141d6ba4" />
)*

---

## 🚨 Dynamic Evacuation Path

> *(<img width="1280" height="605" alt="image" src="https://github.com/user-attachments/assets/344d210a-60bd-4cea-8616-997121df5ed6" />
)*

---

## 📋 Automated Reporting

> *(<img width="1280" height="606" alt="image" src="https://github.com/user-attachments/assets/b7286d2a-89ff-4227-8d56-24313efea4fe" />
)*
<img width="1280" height="602" alt="image" src="https://github.com/user-attachments/assets/030173fa-1982-4b3f-a85c-363215cf0d36" />

---

# 🚨 Problem Statement

Traditional industrial monitoring systems suffer from several limitations:

- Fragmented SCADA dashboards
- Static alarm systems
- Lack of spatial awareness
- Delayed operator decision-making
- Inefficient emergency response
- High cognitive load during industrial accidents

Operators are forced to interpret multiple disconnected data streams under extreme pressure, increasing response time during critical incidents.

---

# 💡 Our Solution

Aegis Twin transforms conventional SCADA monitoring into an intelligent **Spatial Digital Twin** that combines:

- 3D facility visualization
- Real-time telemetry streaming
- Physics-based hazard simulation
- Dynamic evacuation planning
- Autonomous AI assistance
- Context-aware incident reporting

The platform allows operators to **see**, **understand**, and **respond** to industrial emergencies in real time.

---

# ✨ Key Features

## 🌍 3D Spatial Digital Twin

- Interactive industrial plant visualization
- Live telemetry overlays
- Zone health indicators
- Real-time hazard visualization

---

## ☁️ Dynamic Hazard Simulation

Simulates hazardous events including:

- Methane Gas Leak
- Hydrogen Sulfide (H₂S)
- Electrical Fire
- Explosion

Hazards expand dynamically inside the 3D environment, allowing realistic visualization of affected zones.

---

## 🚶 Intelligent A* Evacuation Routing

The platform continuously computes the safest evacuation route using the **A*** Pathfinding Algorithm.

Features:

- Dynamic obstacle avoidance
- Hazard-aware routing
- Real-time path recalculation
- Emergency exit optimization

---

## 🤖 Autonomous AI Agent

An integrated AI Agent continuously monitors telemetry and assists operators by:

- Detecting abnormal conditions
- Analyzing compound risks
- Suggesting corrective actions
- Triggering automated emergency workflows

---

## 📈 Deterministic Risk Engine

Backend services continuously evaluate:

- Pressure
- Temperature
- Gas concentration
- Air Quality Index
- Worker locations
- PPE violations

to generate real-time risk scores.

---

## 📄 Context-Aware Reporting

Automatically generates:

- System Health Reports
- Incident Reports
- Post-Incident Analysis
- Compliance Documentation

depending on the operational state.

---

# 🏗️ System Architecture

```
                    Industrial Sensors
                           │
                           ▼
                Real-Time Telemetry Stream
                           │
                           ▼
                  FastAPI + WebSockets
                           │
         ┌─────────────────┴────────────────┐
         │                                  │
         ▼                                  ▼
  Simulation Engine                  Risk Engine
         │                                  │
         └──────────────┬───────────────────┘
                        ▼
               Autonomous AI Agent
                        │
                        ▼
            React + Three.js Frontend
                        │
                        ▼
            3D Digital Twin Dashboard
```

---

# 🛠 Tech Stack

## Frontend

- React 19
- Three.js
- React Three Fiber
- React Drei
- Tailwind CSS
- Vite

---

## Backend

- Python
- FastAPI
- WebSockets
- AsyncIO

---

## AI

- Local LLM
- Agentic Tool Calling
- Autonomous Decision Support

---

## Algorithms

- A* Pathfinding
- Euclidean Distance Calculation
- Physics-Based Hazard Propagation
- Risk Evaluation Engine

---

# 📂 Project Structure

```
Aegis-Twin-SCADA
│
├── backend
│   ├── app
│   │   ├── core
│   │   ├── services
│   │   └── main.py
│   │
│   └── tests
│
├── frontend
│   ├── public
│   ├── src
│   │   ├── components
│   │   ├── utils
│   │   └── App.jsx
│
├── shared
│
└── project-os
```

---

# ⚙️ Installation

## Clone Repository

```bash
git clone https://github.com/mohitvish13-maker/aegis-twin-scada.git
```

```
cd aegis-twin-scada
```

---

## Frontend

```bash
cd frontend
npm install
npm run dev
```

---

## Backend

```bash
cd backend

pip install -r requirements.txt

python app/main.py
```

---

# 🚀 Workflow

```
Normal Monitoring
        │
        ▼
Hazard Detection
        │
        ▼
Risk Evaluation
        │
        ▼
AI Decision
        │
        ▼
Dynamic Evacuation
        │
        ▼
Incident Resolution
        │
        ▼
Automated Reporting
```

---

# 📊 Highlights

✅ Interactive 3D Digital Twin

✅ Live Telemetry Streaming

✅ Physics-Based Hazard Simulation

✅ Dynamic A* Evacuation

✅ Autonomous AI Agent

✅ Context-Aware Reporting

✅ Modular Backend Architecture

✅ Real-Time Risk Analysis

---

# 🔮 Future Improvements

- IoT Device Integration
- Predictive Maintenance
- Cloud Deployment
- Multi-Plant Monitoring
- Multi-Agent AI Coordination
- Reinforcement Learning Based Decision Making
- Mobile Dashboard
- Historical Analytics Dashboard

---

# 👨‍💻 My Contributions

As a member of the development team, my primary contributions included:

- 🎨 Frontend Development
- 🤖 AI Integration
- 🛣️ A* Pathfinding Implementation
- 📄 Technical Documentation
- 🧪 Testing & Validation
- 📊 Hackathon Presentation Design

---

# 👥 Team

**Mohit Vishwakarma**

Frontend Development • AI Integration • Documentation • Testing • Presentation • Pathfinding

**Aaryansh Dwivedi**

Backend Development • Simulation Engine • Risk Engine • System Integration

---

# 🏆 Hackathon

Developed for

**The Economic Times AI Hackathon 2.0**

---

# 📜 License

This project was developed for educational and hackathon purposes.

---

# ⭐ Support

If you found this project interesting, consider giving it a **⭐ Star** on GitHub!
