
import express from 'express';
import { Groq } from 'groq-sdk';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = 5000;

// Initialiser Groq avec la clé API
const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY
});

// Stockage en mémoire des conversations par UID
const conversations = new Map();

// Fonction pour formater le texte avec des balises pour les mots importants
function formatResponse(text) {
  // Mots clés à mettre en évidence (personnalisable)
  const keywords = /\b(je suis|intelligence artificielle|AI|assistant|capable|peut|fonction|exemple|important|Groq|LLaMA|modèle|langage|conversation|réponse)\b/gi;
  
  return text.replace(keywords, (match) => `**${match}**`);
}

// Route GET /llama
app.get('/llama', async (req, res) => {
  try {
    const { groq: userMessage, uid } = req.query;

    // Validation des paramètres
    if (!userMessage) {
      return res.status(400).json({ 
        error: 'Le paramètre "groq" est requis' 
      });
    }

    if (!uid) {
      return res.status(400).json({ 
        error: 'Le paramètre "uid" est requis pour maintenir la conversation' 
      });
    }

    // Récupérer ou initialiser l'historique de conversation pour cet UID
    if (!conversations.has(uid)) {
      conversations.set(uid, []);
    }

    const conversationHistory = conversations.get(uid);

    // Ajouter le message de l'utilisateur à l'historique
    conversationHistory.push({
      role: 'user',
      content: userMessage
    });

    // Créer la complétion avec Groq
    const chatCompletion = await groq.chat.completions.create({
      messages: conversationHistory,
      model: 'llama-3.1-8b-instant',
      temperature: 1,
      max_completion_tokens: 1024,
      top_p: 1,
      stream: false,
      stop: null
    });

    // Récupérer la réponse
    const assistantMessage = chatCompletion.choices[0]?.message?.content || '';

    // Ajouter la réponse de l'assistant à l'historique
    conversationHistory.push({
      role: 'assistant',
      content: assistantMessage
    });

    // Limiter l'historique à 20 messages pour éviter la surcharge mémoire
    if (conversationHistory.length > 20) {
      conversationHistory.splice(0, conversationHistory.length - 20);
    }

    // Formater la réponse avec des mots en gras
    const formattedResponse = formatResponse(assistantMessage);

    // Retourner la réponse
    res.json({
      uid: uid,
      question: userMessage,
      response: assistantMessage,
      formatted_response: formattedResponse,
      conversation_length: conversationHistory.length / 2
    });

  } catch (error) {
    console.error('Erreur:', error);
    res.status(500).json({ 
      error: 'Erreur lors du traitement de la requête',
      details: error.message 
    });
  }
});

// Route pour réinitialiser une conversation
app.get('/reset', (req, res) => {
  const { uid } = req.query;
  
  if (!uid) {
    return res.status(400).json({ 
      error: 'Le paramètre "uid" est requis' 
    });
  }

  conversations.delete(uid);
  res.json({ 
    message: `Conversation pour l'UID ${uid} réinitialisée` 
  });
});

// Route d'accueil
app.get('/', (req, res) => {
  res.json({
    message: 'API Groq LLaMA',
    endpoints: {
      llama: '/llama?groq=votre_question&uid=votre_id',
      reset: '/reset?uid=votre_id'
    },
    example: '/llama?groq=qui+es-tu?&uid=123'
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Serveur démarré sur http://0.0.0.0:${PORT}`);
  console.log(`📝 Exemple: http://0.0.0.0:${PORT}/llama?groq=qui+es-tu?&uid=123`);
});
