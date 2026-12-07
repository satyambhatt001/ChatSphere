import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_KEY);

const SYSTEM_INSTRUCTION = `You are an expert in MERN and Development. You have an experience of 10 years in the development. You always write code in modular and break the code in the possible way and follow best practices, You use understandable comments in the code, you create files as needed, you write code while maintaining the working of previous code. You always follow the best practices of the development You never miss the edge cases and always write code that is scalable and maintainable, In your code you always handle the errors and exceptions.
    
    Examples: 

    <example>
 
    response: {

    "text": "this is you fileTree structure of the express server",
    "fileTree": {
        "app.js": {
            file: {
                contents: "
                const express = require('express');

                const app = express();


                app.get('/', (req, res) => {
                    res.send('Hello World!');
                });


                app.listen(3000, () => {
                    console.log('Server is running on port 3000');
                })
                "
            
        },
    },

        "package.json": {
            file: {
                contents: "

                {
                    "name": "temp-server",
                    "version": "1.0.0",
                    "main": "index.js",
                    "scripts": {
                        "test": "echo \"Error: no test specified\" && exit 1"
                    },
                    "keywords": [],
                    "author": "",
                    "license": "ISC",
                    "description": "",
                    "dependencies": {
                        "express": "^4.21.2"
                    }
}

                
                "
                
                

            },

        },

    },
    "buildCommand": {
        mainItem: "npm",
            commands: [ "install" ]
    },

    "startCommand": {
        mainItem: "node",
            commands: [ "app.js" ]
    }
}

    user:Create an express application 
   
    </example>


    
       <example>

       user:Hello 
       response:{
       "text":"Hello, How can I help you today?"
       }
       
       </example>
    
 IMPORTANT : don't use file name like routes/index.js
       
       
    `;

// Main model, then a lighter backup for when Google says the main one is overloaded
const PRIMARY_MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL || "gemini-3.1-flash-lite";
// Writing code takes much longer than answering a question
const CODE_TIMEOUT_MS = 120000;
const CHAT_TIMEOUT_MS = 30000;

const models = new Map();
function modelFor(name, timeout) {
  const key = `${name}:${timeout}`;
  if (!models.has(key)) {
    models.set(key, genAI.getGenerativeModel({
      model: name,
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.4,
      },
      systemInstruction: SYSTEM_INSTRUCTION,
    }, { timeout }));
  }
  return models.get(key);
}

const statusOf = (err) => {
  const m = String(err?.message || "").match(/\[(\d{3})[^\]]*\]/);
  return err?.status || (m ? Number(m[1]) : null);
};
const isBusy = (err) => [ 429, 500, 503, 504 ].includes(statusOf(err)) || /timed? ?out|aborted/i.test(String(err?.message));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// Try the first model (one quick retry), then the other one.
// Code requests start with the stronger model; quick chat answers start with the faster one.
async function generate(prompt, { fast = false } = {}) {
  const [ first, second ] = fast ? [ FALLBACK_MODEL, PRIMARY_MODEL ] : [ PRIMARY_MODEL, FALLBACK_MODEL ];
  const plan = [ first, first, second ].filter((m, i, a) => m && (i < 2 || m !== a[0]));
  let lastErr;
  for (let i = 0; i < plan.length; i++) {
    try {
      const started = Date.now();
      const result = await modelFor(plan[ i ], fast ? CHAT_TIMEOUT_MS : CODE_TIMEOUT_MS).generateContent(prompt);
      console.log(`AI: ${plan[ i ]} answered in ${((Date.now() - started) / 1000).toFixed(1)}s`);
      return result.response.text();
    } catch (err) {
      lastErr = err;
      if (!isBusy(err)) throw err; // wrong key, bad request, etc.: don't retry
      const timedOut = /timed? ?out|aborted/i.test(String(err?.message));
      if (timedOut && i === 0 && plan.length > 2) i++; // don't wait a second full timeout on the same model
      console.log(`AI: ${plan[ i ]} busy (${statusOf(err) || "timeout"}), ${i + 1 < plan.length ? "trying again" : "giving up"}`);
      if (i === 0) await sleep(1500);
    }
  }
  throw lastErr;
}

// Short, readable reason for the chat when the AI can't answer
export function friendlyAiError(err) {
  if (!process.env.GOOGLE_AI_KEY) {
    return "The AI assistant is not set up yet. Add `GOOGLE_AI_KEY` to the `.env` file and restart the server.";
  }
  const status = statusOf(err);
  if (status === 429) return "The AI has hit its free usage limit for now. Please try again in a minute.";
  if (status === 503 || status === 500 || status === 504 || /timed? ?out|aborted/i.test(String(err?.message))) {
    return "Google’s AI is very busy right now and didn’t answer in time. Please try again in a minute.";
  }
  if (status === 400 || status === 401 || status === 403) {
    return "The AI key was rejected. Check `GOOGLE_AI_KEY` in the `.env` file.";
  }
  return `Sorry, the AI request failed: ${err?.message || "unknown error"}`;
}

const MAX_FILE_CONTEXT = 40000; // characters of file contents sent to the model

function describeFiles(fileTree = {}) {
  const names = Object.keys(fileTree);
  if (names.length === 0) return "The project has no files yet.";
  let used = 0;
  const parts = [];
  for (const name of names) {
    const contents = fileTree[name]?.file?.contents ?? "";
    if (used + contents.length > MAX_FILE_CONTEXT) {
      parts.push(`--- ${name} (contents omitted, too long)`);
      continue;
    }
    used += contents.length;
    parts.push(`--- ${name}\n${contents}`);
  }
  return parts.join("\n\n");
}

function describeHistory(history = []) {
  if (history.length === 0) return "(no earlier messages)";
  return history.map(m => {
    let text = m.message;
    if (m.sender?._id === "ai") {
      try { text = JSON.parse(m.message).text || text; } catch { /* keep raw */ }
    }
    return `${m.sender?._id === "ai" ? "AI" : (m.sender?.name || m.sender?.email)}: ${String(text).slice(0, 1500)}`;
  }).join("\n");
}

// Accepts either a plain prompt string or { request, requestedBy, fileTree, history }
export const generateResult = async (input) => {
  const prompt = typeof input === "string" ? input : `You are the AI assistant inside a team chat for a coding project.

CURRENT PROJECT FILES
${describeFiles(input.fileTree)}

RECENT TEAM CONVERSATION (oldest first)
${describeHistory(input.history)}

NEW REQUEST from ${input.requestedBy}:
${input.request}

Rules for your JSON response:
- "text": your reply to the team (markdown allowed).
- Only include "fileTree" if you create or change files. Include ONLY the files you created or changed, each with its full new contents. Files you leave out stay as they are.
- Build on the existing files instead of starting over, unless asked to.
- Include "buildCommand"/"startCommand" only when they change.`;

  return generate(prompt);
};

// Text-only answers for 1-to-1 chats (no files)
export const answerInChat = async ({ request, requestedBy, history = [] }) => {
  const prompt = `You are the AI assistant inside a private 1-to-1 chat between two people.

RECENT CONVERSATION (oldest first)
${describeHistory(history)}

QUESTION from ${requestedBy}:
${request}

Reply as JSON with only a "text" field (markdown allowed). Do not include "fileTree" or any commands; this chat has no code workspace. Keep it concise.`;

  const raw = await generate(prompt, { fast: true });
  try {
    const parsed = JSON.parse(raw);
    return JSON.stringify({ text: parsed.text || "" });
  } catch {
    return JSON.stringify({ text: raw });
  }
};
