require("dotenv").config();
const apiKey = process.env.OPENAI_API_KEY;
const mongo = process.env.MONGO_URI;
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();
const axios = require("axios");

const app = express();
app.use(cors());
app.use(express.json());

// DB
mongoose.connect(process.env.MONGO_URI)
.then(() => console.log("MongoDB Connected"))
.catch(err => console.log(err));

// Schema
const chatSchema = new mongoose.Schema({
  userId: String,
  message: String,
  reply: String,
  emotion: String,
  timestamp: { type: Date, default: Date.now }
});

const Chat = mongoose.model("Chat", chatSchema);

// 🧠 Emotion Detection (simple logic)
function detectEmotion(text) {
  text = text.toLowerCase();
  if (text.includes("sad")) return "sad";
  if (text.includes("happy")) return "happy";
  if (text.includes("angry")) return "angry";
  return "neutral";
}

// 💬 Chat API
app.post("/chat", async (req, res) => {
  const { message, userId } = req.body;

  const emotion = detectEmotion(message);

  // 🧠 Fetch memory
  const history = await Chat.find({ userId }).sort({ timestamp: -1 }).limit(5);

  const context = history.map(c => `User: ${c.message} AI: ${c.reply}`).join("\n");

  try {
    const aiRes = await axios.post(
      "https://api.openai.com/v1/chat/completions",
      {
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: "You are a friendly emotional AI assistant." },
          { role: "user", content: context + "\nUser: " + message }
        ]
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`
        }
      }
    );

    const reply = aiRes.data.choices[0].message.content;

    // Save memory
    await Chat.create({ userId, message, reply, emotion });

    res.json({ reply, emotion });

  } catch (err) {
    console.log(err.message);
    res.status(500).send("Error");
  }
});

// 🔊 ElevenLabs Voice API
app.post("/voice", async (req, res) => {
  const { text } = req.body;

  try {
    const response = await axios.post(
      "https://api.elevenlabs.io/v1/text-to-speech/EXAVITQu4vr4xnSDxMaL",
      {
        text,
        voice_settings: { stability: 0.5, similarity_boost: 0.8 }
      },
      {
        headers: {
          "xi-api-key": process.env.ELEVENLABS_API_KEY,
          "Content-Type": "application/json"
        },
        responseType: "arraybuffer"
      }
    );

    res.set({ "Content-Type": "audio/mpeg" });
    res.send(response.data);

  } catch (err) {
    console.log(err.message);
    res.status(500).send("Voice error");
  }
});

// 📞 Basic WebRTC signaling
let clients = [];

app.post("/offer", (req, res) => {
  clients.push(req.body);
  res.send("Offer stored");
});

app.get("/get-offer", (req, res) => {
  res.json(clients.pop());
});

app.listen(process.env.PORT, () => console.log("Server running"));
app.get("/", (req, res) => {
  res.send("🔥 AI Companion Backend Live");
});
